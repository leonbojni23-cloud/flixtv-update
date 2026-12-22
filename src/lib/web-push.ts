import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  sign,
} from "node:crypto";
import type { PartyPushSubscriptionRecord } from "@/lib/party-store";

type PushSubscription = PartyPushSubscriptionRecord["subscription"];

const PUSH_TTL_SECONDS = 60;
const PUSH_TIMEOUT_MS = 8_000;
const RECORD_SIZE = 4096;

let cachedPrivateKey: ReturnType<typeof createPrivateKey> | null = null;

function toArrayBuffer(value: Buffer): ArrayBuffer {
  const result = new Uint8Array(new ArrayBuffer(value.byteLength));
  result.set(value);
  return result.buffer;
}

function toBase64Url(value: Buffer | Uint8Array): string {
  return Buffer.from(value).toString("base64url");
}

function fromBase64Url(value: string): Buffer {
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function getVapidPublicKey(): string | null {
  const value = process.env.WEB_PUSH_VAPID_PUBLIC_KEY?.trim();
  return value || null;
}

function getVapidPrivateKey(): ReturnType<typeof createPrivateKey> {
  if (cachedPrivateKey) return cachedPrivateKey;
  const encoded = process.env.WEB_PUSH_VAPID_PRIVATE_KEY?.trim();
  if (!encoded) throw new Error("Web Push VAPID private key is not configured.");
  cachedPrivateKey = createPrivateKey({
    key: Buffer.from(encoded, "base64"),
    format: "der",
    type: "pkcs8",
  });
  return cachedPrivateKey;
}

function makeVapidToken(audience: string): string {
  const publicKey = getVapidPublicKey();
  if (!publicKey) throw new Error("Web Push VAPID public key is not configured.");

  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = toBase64Url(Buffer.from(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: process.env.WEB_PUSH_VAPID_SUBJECT || "https://flixtv-update-production.up.railway.app",
  })));
  const unsignedToken = header + "." + claims;
  const signature = sign("sha256", Buffer.from(unsignedToken), {
    key: getVapidPrivateKey(),
    dsaEncoding: "ieee-p1363",
  });
  return unsignedToken + "." + toBase64Url(signature);
}

function encryptPayload(subscription: PushSubscription, payload: string): Buffer {
  const userPublicKey = fromBase64Url(subscription.keys.p256dh);
  const authSecret = fromBase64Url(subscription.keys.auth);
  if (userPublicKey.length !== 65 || authSecret.length !== 16) {
    throw new Error("Push subscription encryption keys are invalid.");
  }

  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const serverPublicKey = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(userPublicKey);

  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    userPublicKey,
    serverPublicKey,
  ]);
  const inputKeyMaterial = Buffer.from(
    hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32)
  );

  const salt = randomBytes(16);
  const contentEncryptionKey = Buffer.from(
    hkdfSync(
      "sha256",
      inputKeyMaterial,
      salt,
      Buffer.from("Content-Encoding: aes128gcm\0", "utf8"),
      16
    )
  );
  const nonce = Buffer.from(
    hkdfSync(
      "sha256",
      inputKeyMaterial,
      salt,
      Buffer.from("Content-Encoding: nonce\0", "utf8"),
      12
    )
  );

  const plaintext = Buffer.concat([Buffer.from(payload, "utf8"), Buffer.from([2])]);
  const cipher = createCipheriv("aes-128-gcm", contentEncryptionKey, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(21);
  salt.copy(header, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(serverPublicKey.length, 20);
  return Buffer.concat([header, serverPublicKey, encrypted]);
}

function isSupportedPushEndpoint(endpoint: URL): boolean {
  const hostname = endpoint.hostname.toLowerCase();
  return endpoint.protocol === "https:" && (
    hostname.endsWith(".push.apple.com") ||
    hostname === "fcm.googleapis.com" ||
    hostname.endsWith(".push.services.mozilla.com") ||
    hostname.endsWith(".notify.windows.com")
  );
}

export function getWebPushPublicKey(): string | null {
  return getVapidPublicKey();
}

export async function sendWebPush(
  subscription: PushSubscription,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; expired: boolean; status: number }> {
  const endpoint = new URL(subscription.endpoint);
  if (!isSupportedPushEndpoint(endpoint)) {
    throw new Error("The push subscription endpoint is not supported.");
  }

  const publicKey = getVapidPublicKey();
  if (!publicKey) throw new Error("Web Push is not configured.");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "vapid t=" + makeVapidToken(endpoint.origin) + ", k=" + publicKey,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(PUSH_TTL_SECONDS),
      Urgency: "high",
    },
    body: toArrayBuffer(encryptPayload(subscription, JSON.stringify(payload))),
    signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
    cache: "no-store",
  });

  return {
    ok: response.ok,
    expired: response.status === 404 || response.status === 410,
    status: response.status,
  };
}

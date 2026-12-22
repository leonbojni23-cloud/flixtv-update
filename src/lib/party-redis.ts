import { createConnection, type Socket } from "node:net";
import { connect as createTlsConnection } from "node:tls";

type RedisValue = string | number | null | RedisValue[];
interface RedisErrorValue { __redisError: true; message: string; }
interface ParsedResp { value: RedisValue | RedisErrorValue; next: number; }

function lineEnd(buffer: Buffer, offset: number): number {
  return buffer.indexOf("\r\n", offset);
}

function parseResp(buffer: Buffer, offset = 0): ParsedResp | null {
  if (offset >= buffer.length) return null;
  const kind = String.fromCharCode(buffer[offset]);

  if (kind === "+" || kind === "-" || kind === ":") {
    const end = lineEnd(buffer, offset + 1);
    if (end < 0) return null;
    const raw = buffer.subarray(offset + 1, end).toString("utf8");
    if (kind === "-") return { value: { __redisError: true, message: raw }, next: end + 2 };
    return { value: kind === ":" ? Number(raw) : raw, next: end + 2 };
  }

  if (kind === "$") {
    const end = lineEnd(buffer, offset + 1);
    if (end < 0) return null;
    const length = Number(buffer.subarray(offset + 1, end).toString("utf8"));
    if (length === -1) return { value: null, next: end + 2 };
    const bodyStart = end + 2;
    const bodyEnd = bodyStart + length;
    if (!Number.isInteger(length) || length < 0 || buffer.length < bodyEnd + 2) return null;
    return { value: buffer.subarray(bodyStart, bodyEnd).toString("utf8"), next: bodyEnd + 2 };
  }

  if (kind === "*") {
    const end = lineEnd(buffer, offset + 1);
    if (end < 0) return null;
    const count = Number(buffer.subarray(offset + 1, end).toString("utf8"));
    if (count === -1) return { value: null, next: end + 2 };
    if (!Number.isInteger(count) || count < 0 || count > 10000) throw new Error("Invalid Redis array length.");
    let next = end + 2;
    const values: RedisValue[] = [];
    for (let index = 0; index < count; index++) {
      const item = parseResp(buffer, next);
      if (!item) return null;
      if (isRedisError(item.value)) throw new Error("Redis: " + item.value.message);
      values.push(item.value as RedisValue);
      next = item.next;
    }
    return { value: values, next };
  }

  throw new Error("Unsupported Redis response type.");
}

function isRedisError(value: RedisValue | RedisErrorValue): value is RedisErrorValue {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && "__redisError" in value);
}

function encodeCommand(parts: Array<string | number>): Buffer {
  const chunks: Buffer[] = [Buffer.from("*" + parts.length + "\r\n")];
  for (const part of parts) {
    const value = String(part);
    const bytes = Buffer.from(value, "utf8");
    chunks.push(Buffer.from("$" + bytes.length + "\r\n"), bytes, Buffer.from("\r\n"));
  }
  return Buffer.concat(chunks);
}

export async function redisCommand(
  parts: Array<string | number>,
  timeoutMs = 6000
): Promise<RedisValue> {
  const rawUrl = process.env.REDIS_URL;
  if (!rawUrl) throw new Error("REDIS_URL is not configured.");

  const url = new URL(rawUrl);
  const host = url.hostname;
  const port = Number(url.port || 6379);
  const username = decodeURIComponent(url.username || "");
  const password = decodeURIComponent(url.password || "");
  const useTls = url.protocol === "rediss:";

  return new Promise<RedisValue>((resolve, reject) => {
    let socket: Socket | null = null;
    let buffer = Buffer.alloc(0);
    let stage: "auth" | "command" = password ? "auth" : "command";
    let settled = false;

    const finish = (error?: Error, value?: RedisValue) => {
      if (settled) return;
      settled = true;
      socket?.destroy();
      if (error) reject(error);
      else resolve(value ?? null);
    };

    socket = useTls
      ? createTlsConnection({ host, port, servername: host })
      : createConnection({ host, port });

    socket.setTimeout(timeoutMs);
    socket.on("timeout", () => finish(new Error("Redis connection timed out.")));
    socket.on("error", (error) => finish(error));

    const sendCommand = () => socket?.write(encodeCommand(parts));
    const onReady = () => {
      if (!socket) return;
      if (password) {
        socket.write(encodeCommand(username ? ["AUTH", username, password] : ["AUTH", password]));
      } else {
        sendCommand();
      }
    };

    socket.on("data", (chunk: Buffer) => {
      if (settled) return;
      buffer = Buffer.concat([buffer, chunk]);
      try {
        const parsed = parseResp(buffer);
        if (!parsed) return;
        buffer = buffer.subarray(parsed.next);
        if (isRedisError(parsed.value)) {
          finish(new Error("Redis: " + parsed.value.message));
          return;
        }
        if (stage === "auth") {
          if (parsed.value !== "OK") {
            finish(new Error("Redis authentication failed."));
            return;
          }
          stage = "command";
          sendCommand();
          return;
        }
        finish(undefined, parsed.value as RedisValue);
      } catch (error) {
        finish(error instanceof Error ? error : new Error("Redis response could not be parsed."));
      }
    });

    if (useTls) socket.once("secureConnect", onReady);
    else socket.once("connect", onReady);
  });
}

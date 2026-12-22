import { NextResponse } from "next/server";
import {
  getPartyRoomRecord,
  isPartyParticipantActive,
  normalizeRoomCode,
  removePartyPushSubscription,
  savePartyPushSubscription,
} from "@/lib/party-store";
import { getWebPushPublicKey } from "@/lib/web-push";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validParticipantId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(value);
}

function validSubscription(value: unknown): value is {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
} {
  if (!value || typeof value !== "object") return false;
  const subscription = value as Record<string, unknown>;
  if (typeof subscription.endpoint !== "string" || subscription.endpoint.length > 2048) return false;
  let endpoint: URL;
  try { endpoint = new URL(subscription.endpoint); } catch { return false; }
  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host.endsWith(".push.apple.com") ||
    host === "fcm.googleapis.com" ||
    host.endsWith(".push.services.mozilla.com") ||
    host.endsWith(".notify.windows.com");
  if (endpoint.protocol !== "https:" || !allowedHost) return false;
  if (!subscription.keys || typeof subscription.keys !== "object") return false;
  const keys = subscription.keys as Record<string, unknown>;
  return typeof keys.p256dh === "string" &&
    /^[A-Za-z0-9_-]{80,100}$/.test(keys.p256dh) &&
    typeof keys.auth === "string" &&
    /^[A-Za-z0-9_-]{20,32}$/.test(keys.auth);
}

export async function GET(_request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) return NextResponse.json({ error: "Invalid room code." }, { status: 400 });
  if (!await getPartyRoomRecord(code)) {
    return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });
  }
  return NextResponse.json({
    enabled: Boolean(getWebPushPublicKey()),
    publicKey: getWebPushPublicKey(),
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) return NextResponse.json({ error: "Invalid room code." }, { status: 400 });

  try {
    if (!await getPartyRoomRecord(code)) {
      return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });
    }
    const body = await request.json() as {
      participantId?: unknown;
      name?: unknown;
      subscription?: unknown;
    };
    if (!validParticipantId(body.participantId) || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ error: "Participant data is invalid." }, { status: 400 });
    }
    if (!validSubscription(body.subscription)) {
      return NextResponse.json({ error: "Push subscription is invalid or unsupported." }, { status: 400 });
    }
    if (!await isPartyParticipantActive(code, body.participantId)) {
      return NextResponse.json({ error: "Join the room before enabling notifications." }, { status: 403 });
    }

    await savePartyPushSubscription(code, {
      participantId: body.participantId,
      name: body.name.trim().slice(0, 24),
      subscription: body.subscription,
    });
    return NextResponse.json({ subscribed: true }, {
      status: 201,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[Party] Push subscription failed:", error);
    return NextResponse.json({ error: "Chat notifications could not be enabled." }, { status: 503 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) return NextResponse.json({ error: "Invalid room code." }, { status: 400 });

  try {
    const body = await request.json() as { participantId?: unknown };
    if (!validParticipantId(body.participantId)) {
      return NextResponse.json({ error: "Participant data is invalid." }, { status: 400 });
    }
    await removePartyPushSubscription(code, body.participantId);
    return NextResponse.json({ subscribed: false }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[Party] Push unsubscribe failed:", error);
    return NextResponse.json({ error: "Chat notifications could not be disabled." }, { status: 503 });
  }
}

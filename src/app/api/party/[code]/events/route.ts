import { NextResponse } from "next/server";
import {
  appendPartyEvent,
  getPartyHostToken,
  getPartyPresenceCount,
  getPartyRoom,
  hostTokenMatches,
  makePartyChatMessage,
  normalizeRoomCode,
  readPartyEvents,
  updatePartyPresence,
  writePartyPlayback,
  type PartyPlaybackState,
} from "@/lib/party-store";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

export async function GET(request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) return NextResponse.json({ error: "Invalid room code." }, { status: 400 });

  try {
    const { room } = await getPartyRoom(code);
    if (!room) return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });

    const url = new URL(request.url);
    const after = url.searchParams.get("after") || "0-0";
    const participantsCount = await getPartyPresenceCount(code);
    const events = await readPartyEvents(code, after);
    return NextResponse.json({ events, participantsCount }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("[Party] Event polling failed:", error);
    return NextResponse.json({ error: "Room connection was interrupted." }, { status: 503 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) return NextResponse.json({ error: "Invalid room code." }, { status: 400 });

  try {
    const { room } = await getPartyRoom(code);
    if (!room) return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });

    const body = await request.json() as {
      kind?: unknown;
      name?: unknown;
      text?: unknown;
      paused?: unknown;
      time?: unknown;
      action?: unknown;
      participantId?: unknown;
    };

    if (body.kind === "presence") {
      if (
        typeof body.participantId !== "string" ||
        !/^[A-Za-z0-9_-]{16,80}$/.test(body.participantId) ||
        typeof body.name !== "string" ||
        !body.name.trim() ||
        (body.action !== "join" && body.action !== "heartbeat" && body.action !== "leave")
      ) {
        return NextResponse.json({ error: "Participant presence data is invalid." }, { status: 400 });
      }
      const presence = await updatePartyPresence(
        code,
        body.participantId,
        body.name,
        body.action
      );
      return NextResponse.json({ participantsCount: presence.count }, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    if (body.kind === "chat") {
      if (typeof body.text !== "string" || !body.text.trim()) {
        return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
      }
      const message = makePartyChatMessage(
        typeof body.name === "string" ? body.name : "Guest",
        body.text
      );
      if (!message.text) return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
      const eventId = await appendPartyEvent(code, { kind: "chat", message });
      return NextResponse.json({ eventId, message }, { status: 201 });
    }

    if (body.kind === "sync") {
      const suppliedToken = request.headers.get("x-party-host-token") || "";
      const expectedToken = await getPartyHostToken(code);
      if (!expectedToken || !hostTokenMatches(suppliedToken, expectedToken)) {
        return NextResponse.json({ error: "Only the room host can control playback." }, { status: 403 });
      }
      const time = Number(body.time);
      if (!Number.isFinite(time) || time < 0) {
        return NextResponse.json({ error: "Playback time is invalid." }, { status: 400 });
      }
      const state: PartyPlaybackState = {
        paused: Boolean(body.paused),
        time: Math.min(time, 24 * 60 * 60),
        ts: Date.now(),
        by: room.host,
      };
      const eventId = await writePartyPlayback(code, state);
      return NextResponse.json({ eventId, state }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown party event." }, { status: 400 });
  } catch (error) {
    console.error("[Party] Event publish failed:", error);
    return NextResponse.json({ error: "The room could not send this event." }, { status: 503 });
  }
}

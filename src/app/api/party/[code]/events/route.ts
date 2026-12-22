import { NextResponse } from "next/server";
import {
  appendPartyEvent,
  getPartyPushSubscriptions,
  getPartyHostToken,
  getPartyPresenceCount,
  getPartyRoomRecord,
  isPartyParticipantActive,
  hostTokenMatches,
  makePartyChatMessage,
  normalizeRoomCode,
  pausePartyForJoin,
  removePartyPushSubscription,
  readPartyEvents,
  setPartyGuestControl,
  updatePartyPresence,
  writePartyPlayback,
  type PartyPlaybackState,
} from "@/lib/party-store";
import { getWebPushPublicKey, sendWebPush } from "@/lib/web-push";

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
    const room = await getPartyRoomRecord(code);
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
    const room = await getPartyRoomRecord(code);
    if (!room) return NextResponse.json({ error: "Room not found or expired." }, { status: 404 });

    const body = await request.json() as {
      kind?: unknown;
      name?: unknown;
      text?: unknown;
      paused?: unknown;
      time?: unknown;
      action?: unknown;
      participantId?: unknown;
      controllerId?: unknown;
      allowGuestsControl?: unknown;
      clientTs?: unknown;
      scheduleStart?: unknown;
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
      const playbackPausedForJoin = body.action === "join" && presence.joined;
      if (playbackPausedForJoin) await pausePartyForJoin(code);
      return NextResponse.json({ participantsCount: presence.count, playbackPausedForJoin }, {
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

      // Push notifications are delivered independently from the page's long-poll.
      // This is important on iOS, where native video fullscreen hides page overlays.
      if (getWebPushPublicKey()) {
        const senderParticipantId = typeof body.participantId === "string" &&
          /^[A-Za-z0-9_-]{16,80}$/.test(body.participantId)
          ? body.participantId
          : "";
        try {
          const subscriptions = await getPartyPushSubscriptions(code);
          await Promise.allSettled(subscriptions
            .filter((record) => record.participantId !== senderParticipantId)
            .map(async (record) => {
              try {
                const result = await sendWebPush(record.subscription, {
                  title: room.title || "FLIXTV Watch Party",
                  body: message.name + ": " + message.text,
                  icon: "/brand/icon-192.png",
                  badge: "/brand/favicon-32.png",
                  tag: "flixtv-party-" + code,
                  data: { url: "/party/" + code },
                });
                if (result.expired) {
                  await removePartyPushSubscription(code, record.participantId);
                } else if (!result.ok) {
                  console.warn("[Party] Push provider rejected notification:", result.status);
                }
              } catch (error) {
                console.warn("[Party] Push notification failed:", error);
              }
            }));
        } catch (error) {
          // Never fail a chat message because a push provider is unavailable.
          console.warn("[Party] Could not load chat push subscriptions:", error);
        }
      }

      return NextResponse.json({ eventId, message }, { status: 201 });
    }

    if (body.kind === "permission") {
      const suppliedToken = request.headers.get("x-party-host-token") || "";
      const expectedToken = await getPartyHostToken(code);
      if (!expectedToken || !hostTokenMatches(suppliedToken, expectedToken)) {
        return NextResponse.json({ error: "Only the room host can change guest controls." }, { status: 403 });
      }
      if (typeof body.allowGuestsControl !== "boolean") {
        return NextResponse.json({ error: "Guest control permission must be true or false." }, { status: 400 });
      }
      await setPartyGuestControl(code, body.allowGuestsControl, room.host);
      return NextResponse.json({ guestControl: body.allowGuestsControl }, { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } });
    }

    if (body.kind === "sync") {
      const suppliedToken = request.headers.get("x-party-host-token") || "";
      const expectedToken = await getPartyHostToken(code);
      const hostAuthorized = Boolean(expectedToken && hostTokenMatches(suppliedToken, expectedToken));
      const controllerId = typeof body.controllerId === "string" ? body.controllerId : "";
      if (!hostAuthorized) {
        if (room.guestControl !== true) {
          return NextResponse.json({ error: "Hosti nuk ka lejuar ende kontrollin e player-it për mysafirët." }, { status: 403 });
        }
        if (!await isPartyParticipantActive(code, controllerId)) {
          return NextResponse.json({ error: "Only active room participants can control playback." }, { status: 403 });
        }
      }
      const time = Number(body.time);
      if (!Number.isFinite(time) || time < 0) {
        return NextResponse.json({ error: "Playback time is invalid." }, { status: 400 });
      }
      const paused = Boolean(body.paused);
      const serverNow = Date.now();
      const rawClientTs = Number(body.clientTs);
      // clientTs is stamped when the user action is sent, before network transit.
      // Keep it as the logical ordering key so an older request arriving late
      // cannot overwrite a newer Pause/Play action.
      const clientTs = Number.isFinite(rawClientTs) && rawClientTs > 0
        ? Math.min(rawClientTs, serverNow + 1000)
        : serverNow;
      const startAt = !paused && body.scheduleStart === true ? serverNow + 1500 : undefined;
      const state: PartyPlaybackState = {
        paused,
        // Project the initiating player's current position to the common start instant.
        time: Math.min(Math.min(time, 24 * 60 * 60) + (startAt ? (startAt - serverNow) / 1000 : 0), 24 * 60 * 60),
        ts: startAt ?? serverNow,
        updatedAt: clientTs,
        by: hostAuthorized ? room.host : (typeof body.name === "string" ? body.name.slice(0, 24) : "Guest"),
        controllerId: controllerId || "host",
        ...(startAt ? { startAt } : {}),
      };
      const eventId = await writePartyPlayback(code, state, clientTs, hostAuthorized ? undefined : controllerId);
      if (eventId === "FORBIDDEN") {
        return NextResponse.json({ error: "Hosti nuk ka lejuar kontrollin e player-it për mysafirët." }, { status: 403 });
      }
      if (!eventId) {
        return NextResponse.json({ error: "A newer playback command already changed the room. The latest state will be synchronized." }, { status: 409 });
      }
      return NextResponse.json({ eventId, state }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown party event." }, { status: 400 });
  } catch (error) {
    console.error("[Party] Event publish failed:", error);
    return NextResponse.json({ error: "The room could not send this event." }, { status: 503 });
  }
}

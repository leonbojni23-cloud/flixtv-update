import { randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { redisCommand } from "@/lib/party-redis";
import type { MediaType } from "@/lib/types";

export interface PartyRoomRecord {
  code: string;
  title: string;
  host: string;
  media_type: MediaType;
  id: number;
  poster_path: string | null;
  createdAt: string;
  guestControl?: boolean;
}

export interface PartyPlaybackState {
  paused: boolean;
  time: number;
  ts: number;
  by: string;
  controllerId?: string;
  syncId?: string;
  startAt?: number;
  /** Server-side ordering timestamp for rejecting late playback writes. */
  updatedAt?: number;
}

export interface PartyChatMessage {
  id: string;
  name: string;
  text: string;
  time: number;
  system?: boolean;
}

export interface PartyPresenceEvent {
  action: "join" | "leave";
  participantId: string;
  name: string;
  count: number;
  time: number;
}

export type PartyEvent =
  | { kind: "chat"; message: PartyChatMessage }
  | { kind: "presence" } & PartyPresenceEvent
  | { kind: "permission"; allowGuestsControl: boolean; by: string; time: number }
  | ({ kind: "sync" } & PartyPlaybackState);

export interface PartyStreamEvent {
  id: string;
  payload: PartyEvent;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_TTL = Math.max(3600, Math.min(604800, Number(process.env.PARTY_ROOM_TTL_SECONDS) || 86400));
const PRESENCE_TTL_MS = 90_000;

function roomKey(code: string) { return "flix:party:" + code; }
function hostKey(code: string) { return "flix:party:" + code + ":host"; }
function stateKey(code: string) { return "flix:party:" + code + ":state"; }
function eventsKey(code: string) { return "flix:party:" + code + ":events"; }
function presenceKey(code: string) { return "flix:party:" + code + ":presence"; }
function presenceNamesKey(code: string) { return "flix:party:" + code + ":presence:names"; }

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function parseJson<T>(value: unknown): T | null {
  if (typeof value !== "string") return null;
  try { return JSON.parse(value) as T; } catch { return null; }
}

function streamEntryToEvent(row: unknown): PartyStreamEvent | null {
  if (!Array.isArray(row) || row.length < 2 || typeof row[0] !== "string" || !Array.isArray(row[1])) return null;
  const fields = row[1] as unknown[];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    if (fields[index] === "payload") {
      const payload = parseJson<PartyEvent>(fields[index + 1]);
      if (payload && (payload.kind === "chat" || payload.kind === "sync" || payload.kind === "presence" || payload.kind === "permission")) {
        return { id: row[0], payload };
      }
    }
  }
  return null;
}

function safeParticipantName(value: string): string {
  return value.replace(/[\x00-\x1f\x7f]/g, "").trim().replace(/\s+/g, " ").slice(0, 24) || "Guest";
}

export function normalizeRoomCode(value: string): string {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export async function getPartyRoomRecord(code: string): Promise<PartyRoomRecord | null> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) return null;
  return parseJson<PartyRoomRecord>(await redisCommand(["GET", roomKey(normalized)]));
}

export async function createPartyRoom(input: {
  title: string;
  host: string;
  id: number;
  poster_path: string | null;
}): Promise<{ room: PartyRoomRecord; hostToken: string }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    let code = "";
    for (let index = 0; index < 6; index++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    const room: PartyRoomRecord = {
      code,
      title: input.title.slice(0, 160),
      host: input.host.trim().slice(0, 24) || "Host",
      media_type: "movie",
      id: input.id,
      poster_path: input.poster_path,
      createdAt: new Date().toISOString(),
      guestControl: false,
    };
    const hostToken = randomBytes(32).toString("base64url");
    const created = await redisCommand(["SET", roomKey(code), JSON.stringify(room), "EX", ROOM_TTL, "NX"]);
    if (created !== "OK") continue;
    const now = Date.now();
    const state: PartyPlaybackState = { paused: true, time: 0, ts: now, updatedAt: now, by: room.host, controllerId: "" };
    await redisCommand(["SET", hostKey(code), hostToken, "EX", ROOM_TTL]);
    await redisCommand(["SET", stateKey(code), JSON.stringify(state), "EX", ROOM_TTL]);
    await appendPartyEvent(code, { kind: "sync", ...state });
    return { room, hostToken };
  }
  throw new Error("Could not allocate a unique party code. Try again.");
}

async function pruneExpiredPartyPresence(code: string, now = Date.now()): Promise<number> {
  const key = presenceKey(code);
  const namesKey = presenceNamesKey(code);
  const expiredRaw = await redisCommand(["ZRANGEBYSCORE", key, "-inf", String(now - PRESENCE_TTL_MS)]);
  const expired = Array.isArray(expiredRaw)
    ? expiredRaw.filter((item): item is string => typeof item === "string")
    : [];

  if (expired.length) {
    const names = await Promise.all(expired.map(async (id) => stringValue(await redisCommand(["HGET", namesKey, id])) || "Guest"));
    await redisCommand(["ZREM", key, ...expired]);
    await redisCommand(["HDEL", namesKey, ...expired]);
    const remaining = Number(await redisCommand(["ZCARD", key])) || 0;
    for (let index = 0; index < expired.length; index++) {
      await appendPartyEvent(code, {
        kind: "presence",
        action: "leave",
        participantId: expired[index],
        name: names[index],
        count: remaining + expired.length - index - 1,
        time: now,
      });
    }
    return remaining;
  }

  return Number(await redisCommand(["ZCARD", key])) || 0;
}

export async function getPartyPresenceCount(code: string): Promise<number> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) return 0;
  return Number(await redisCommand(["ZCOUNT", presenceKey(normalized), "(" + String(Date.now() - PRESENCE_TTL_MS), "+inf"])) || 0;
}

export async function isPartyParticipantActive(code: string, participantId: string): Promise<boolean> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6 || !/^[A-Za-z0-9_-]{16,80}$/.test(participantId)) return false;
  const score = await redisCommand(["ZSCORE", presenceKey(normalized), participantId]);
  return typeof score === "string" && Number(score) >= Date.now() - PRESENCE_TTL_MS;
}

export async function setPartyGuestControl(code: string, allowed: boolean, by: string): Promise<void> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) throw new Error("Invalid room code.");

  const now = Date.now();
  const payload = {
    kind: "permission" as const,
    allowGuestsControl: allowed,
    by: by.trim().slice(0, 24) || "Host",
    time: now,
  };
  const script = `
    local roomRaw = redis.call("GET", KEYS[1])
    if not roomRaw then return "MISSING" end
    local room = cjson.decode(roomRaw)
    room.guestControl = ARGV[1] == "true"
    redis.call("SET", KEYS[1], cjson.encode(room), "EX", ARGV[3])
    local eventId = redis.call("XADD", KEYS[2], "*", "payload", ARGV[2])
    redis.call("XTRIM", KEYS[2], "MAXLEN", "~", ARGV[4])
    for index = 1, #KEYS do redis.call("EXPIRE", KEYS[index], ARGV[3]) end
    return eventId
  `;
  const result = stringValue(await redisCommand([
    "EVAL", script, 6,
    roomKey(normalized), eventsKey(normalized), hostKey(normalized), stateKey(normalized), presenceKey(normalized), presenceNamesKey(normalized),
    allowed ? "true" : "false", JSON.stringify(payload), ROOM_TTL, 500,
  ]));
  if (!result || result === "MISSING") throw new Error("Room not found or expired.");
}

export async function updatePartyPresence(
  code: string,
  participantId: string,
  name: string,
  action: "join" | "heartbeat" | "leave"
): Promise<{ count: number; joined: boolean }> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) throw new Error("Invalid room code.");

  const key = presenceKey(normalized);
  const namesKey = presenceNamesKey(normalized);
  const safeName = safeParticipantName(name);
  await pruneExpiredPartyPresence(normalized);

  const previous = await redisCommand(["ZSCORE", key, participantId]);
  if (action === "leave") {
    const removed = Number(await redisCommand(["ZREM", key, participantId])) || 0;
    if (removed > 0) {
      const storedName = stringValue(await redisCommand(["HGET", namesKey, participantId])) || safeName;
      await redisCommand(["HDEL", namesKey, participantId]);
      const count = Number(await redisCommand(["ZCARD", key])) || 0;
      await appendPartyEvent(normalized, {
        kind: "presence",
        action: "leave",
        participantId,
        name: storedName,
        count,
        time: Date.now(),
      });
      return { count, joined: false };
    }
    return { count: Number(await redisCommand(["ZCARD", key])) || 0, joined: false };
  }

  const now = Date.now();
  await redisCommand(["ZADD", key, String(now), participantId]);
  await redisCommand(["HSET", namesKey, participantId, safeName]);
  await Promise.all([
    redisCommand(["EXPIRE", key, ROOM_TTL]),
    redisCommand(["EXPIRE", namesKey, ROOM_TTL]),
  ]);

  const count = Number(await redisCommand(["ZCARD", key])) || 0;
  if (previous === null) {
    await appendPartyEvent(normalized, {
      kind: "presence",
      action: "join",
      participantId,
      name: safeName,
      count,
      time: now,
    });
  }
  return { count, joined: previous === null };
}

export async function getPartyRoom(code: string): Promise<{
  room: PartyRoomRecord | null;
  playback: PartyPlaybackState | null;
  latestEventId: string;
  messages: PartyChatMessage[];
  participantsCount: number;
}> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) {
    return { room: null, playback: null, latestEventId: "0-0", messages: [], participantsCount: 0 };
  }

  const participantsCount = await getPartyPresenceCount(normalized);
  const [roomRaw, playbackRaw, streamRaw] = await Promise.all([
    redisCommand(["GET", roomKey(normalized)]),
    redisCommand(["GET", stateKey(normalized)]),
    redisCommand(["XREVRANGE", eventsKey(normalized), "+", "-", "COUNT", 120]),
  ]);

  const room = parseJson<PartyRoomRecord>(roomRaw);
  const playback = parseJson<PartyPlaybackState>(playbackRaw);
  const rows = Array.isArray(streamRaw) ? streamRaw : [];
  const events = rows.map(streamEntryToEvent).filter((item): item is PartyStreamEvent => Boolean(item));
  const messages = events
    .flatMap((item): PartyChatMessage[] => {
      if (item.payload.kind === "chat") return [item.payload.message];
      if (item.payload.kind === "presence") {
        const actionText = item.payload.action === "join" ? "u bashkua në room." : "u largua nga room-i.";
        return [{
          id: item.id,
          name: "FLIXTV",
          text: item.payload.name + " " + actionText,
          time: item.payload.time,
          system: true,
        }];
      }
      return [];
    })
    .reverse()
    .slice(-100);
  const latestEventId = events[0]?.id || "0-0";
  return { room, playback, latestEventId, messages, participantsCount };
}

export async function getPartyHostToken(code: string): Promise<string | null> {
  return stringValue(await redisCommand(["GET", hostKey(normalizeRoomCode(code))]));
}

export async function appendPartyEvent(code: string, payload: PartyEvent): Promise<string> {
  const normalized = normalizeRoomCode(code);
  const script = `\n    local eventId = redis.call("XADD", KEYS[1], "*", "payload", ARGV[1])\n    redis.call("XTRIM", KEYS[1], "MAXLEN", "~", ARGV[2])\n    for index = 2, #KEYS do redis.call("EXPIRE", KEYS[index], ARGV[3]) end\n    return eventId\n  `;
  const eventId = stringValue(await redisCommand([
    "EVAL", script, 6,
    eventsKey(normalized), roomKey(normalized), hostKey(normalized), stateKey(normalized), presenceKey(normalized), presenceNamesKey(normalized),
    JSON.stringify(payload), 500, ROOM_TTL,
  ]));
  if (!eventId) throw new Error("Redis did not return a party event ID.");
  return eventId;
}

export async function pausePartyForJoin(code: string): Promise<string> {
  const normalized = normalizeRoomCode(code);
  const syncId = randomUUID();
  const script = `
    local raw = redis.call("GET", KEYS[1])
    if not raw then return redis.error_reply("PARTY_STATE_MISSING") end
    local state = cjson.decode(raw)
    local clock = redis.call("TIME")
    local nowMs = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
    local wasPlaying = not state.paused
    local currentTime = tonumber(state.time) or 0
    if wasPlaying then
      local timelineBase = tonumber(state.startAt) or tonumber(state.ts) or nowMs
      currentTime = math.max(0, currentTime + (nowMs - timelineBase) / 1000)
    end
    local startAt = nil
    if wasPlaying then
      startAt = nowMs + tonumber(ARGV[4])
      state.paused = false
      state.time = currentTime + (startAt - nowMs) / 1000
      state.ts = startAt
    else
      state.paused = true
      state.time = currentTime
      state.ts = nowMs
    end
    state.by = "FLIXTV"
    state.updatedAt = nowMs
    if not state.controllerId or state.controllerId == "" then state.controllerId = "system:join" end
    state.syncId = ARGV[3]
    state.startAt = startAt
    redis.call("SET", KEYS[1], cjson.encode(state), "EX", ARGV[1])
    local event = {
      kind = "sync",
      paused = state.paused,
      time = state.time,
      ts = state.ts,
      by = state.by,
      controllerId = state.controllerId,
      syncId = ARGV[3],
      updatedAt = nowMs
    }
    if startAt then event.startAt = startAt end
    local eventId = redis.call("XADD", KEYS[2], "*", "payload", cjson.encode(event))
    redis.call("XTRIM", KEYS[2], "MAXLEN", "~", ARGV[2])
    for index = 2, #KEYS do redis.call("EXPIRE", KEYS[index], ARGV[1]) end
    return eventId
  `;
  const eventId = stringValue(await redisCommand([
    "EVAL", script, 6,
    stateKey(normalized), eventsKey(normalized), roomKey(normalized), hostKey(normalized), presenceKey(normalized), presenceNamesKey(normalized),
    ROOM_TTL, 500, syncId, 2500,
  ]));
  if (!eventId) throw new Error("Redis did not return a room-join pause event ID.");
  return eventId;
}

export async function writePartyPlayback(
  code: string,
  state: PartyPlaybackState,
  clientTs = Date.now(),
  guestParticipantId?: string
): Promise<string | null | "FORBIDDEN"> {
  const normalized = normalizeRoomCode(code);
  const script = `
    -- Re-check guest permission and active presence atomically with the write.
    -- A command already in flight cannot slip through after the host revokes access.
    if ARGV[6] == "guest" then
      local roomRaw = redis.call("GET", KEYS[3])
      if not roomRaw then return "FORBIDDEN" end
      local room = cjson.decode(roomRaw)
      if room.guestControl ~= true then return "FORBIDDEN" end
      local presenceScore = redis.call("ZSCORE", KEYS[5], ARGV[7])
      if not presenceScore or tonumber(presenceScore) < tonumber(ARGV[8]) then
        return "FORBIDDEN"
      end
    end
    local currentRaw = redis.call("GET", KEYS[1])
    if currentRaw then
      local current = cjson.decode(currentRaw)
      local currentUpdatedAt = tonumber(current.updatedAt)
      if not currentUpdatedAt then
        currentUpdatedAt = tonumber(current.ts) or 0
        -- Compatibility with rooms created before updatedAt was introduced:
        -- old coordinated starts used +1500ms; join barriers used +2500ms.
        if current.startAt then
          local leadMs = current.syncId and 2500 or 1500
          currentUpdatedAt = math.max(0, currentUpdatedAt - leadMs)
        end
      end
      -- Reject late-arriving updates from an older controller timeline.
      -- Use updatedAt rather than ts because ts may intentionally be in the future (startAt).
      if tonumber(ARGV[5]) < currentUpdatedAt then
        return "STALE"
      end
    end
    redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[3])
    local eventId = redis.call("XADD", KEYS[2], "*", "payload", ARGV[2])
    redis.call("XTRIM", KEYS[2], "MAXLEN", "~", ARGV[4])
    for index = 2, #KEYS do redis.call("EXPIRE", KEYS[index], ARGV[3]) end
    return eventId
  `;
  const result = stringValue(await redisCommand([
    "EVAL", script, 6,
    stateKey(normalized), eventsKey(normalized), roomKey(normalized), hostKey(normalized), presenceKey(normalized), presenceNamesKey(normalized),
    JSON.stringify(state), JSON.stringify({ kind: "sync", ...state }), ROOM_TTL, 500, clientTs,
    guestParticipantId ? "guest" : "host",
    guestParticipantId || "",
    Date.now() - PRESENCE_TTL_MS,
  ]));
  if (result === "FORBIDDEN") return "FORBIDDEN";
  if (result === "STALE") return null;
  if (!result) throw new Error("Redis did not return a playback event ID.");
  return result;
}
export async function readPartyEvents(code: string, after: string): Promise<PartyStreamEvent[]> {
  const result = await redisCommand(
    ["XREAD", "BLOCK", "8000", "COUNT", "100", "STREAMS", eventsKey(normalizeRoomCode(code)), after],
    12000
  );
  if (!Array.isArray(result) || !Array.isArray(result[0]) || !Array.isArray(result[0][1])) return [];
  return (result[0][1] as unknown[])
    .map(streamEntryToEvent)
    .filter((item): item is PartyStreamEvent => Boolean(item));
}

export function hostTokenMatches(candidate: string, expected: string): boolean {
  const left = Buffer.from(candidate);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function makePartyChatMessage(name: string, text: string): PartyChatMessage {
  return {
    id: randomUUID(),
    name: name.trim().slice(0, 24) || "Guest",
    text: text.trim().slice(0, 400),
    time: Date.now(),
  };
}


export interface PartyPushSubscriptionRecord {
  participantId: string;
  name: string;
  subscription: {
    endpoint: string;
    expirationTime?: number | null;
    keys: { p256dh: string; auth: string };
  };
}

function pushSubscriptionsKey(code: string) {
  return "flix:party:" + code + ":push";
}

export async function savePartyPushSubscription(
  code: string,
  record: PartyPushSubscriptionRecord
): Promise<void> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) throw new Error("Invalid room code.");
  await redisCommand(["HSET", pushSubscriptionsKey(normalized), record.participantId, JSON.stringify(record)]);
  await redisCommand(["EXPIRE", pushSubscriptionsKey(normalized), ROOM_TTL]);
}

export async function removePartyPushSubscription(code: string, participantId: string): Promise<void> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6 || !/^[A-Za-z0-9_-]{16,80}$/.test(participantId)) return;
  await redisCommand(["HDEL", pushSubscriptionsKey(normalized), participantId]);
}

export async function getPartyPushSubscriptions(code: string): Promise<PartyPushSubscriptionRecord[]> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) return [];
  const raw = await redisCommand(["HVALS", pushSubscriptionsKey(normalized)]);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((value) => parseJson<PartyPushSubscriptionRecord>(value))
    .filter((value): value is PartyPushSubscriptionRecord => Boolean(
      value &&
      typeof value.participantId === "string" &&
      typeof value.subscription?.endpoint === "string" &&
      typeof value.subscription?.keys?.p256dh === "string" &&
      typeof value.subscription?.keys?.auth === "string"
    ));
}

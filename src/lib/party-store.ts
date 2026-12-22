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
}

export interface PartyPlaybackState {
  paused: boolean;
  time: number;
  ts: number;
  by: string;
}

export interface PartyChatMessage {
  id: string;
  name: string;
  text: string;
  time: number;
}

export type PartyEvent =
  | { kind: "chat"; message: PartyChatMessage }
  | ({ kind: "sync" } & PartyPlaybackState);

export interface PartyStreamEvent {
  id: string;
  payload: PartyEvent;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_TTL = Math.max(3600, Math.min(604800, Number(process.env.PARTY_ROOM_TTL_SECONDS) || 86400));

function roomKey(code: string) { return "flix:party:" + code; }
function hostKey(code: string) { return "flix:party:" + code + ":host"; }
function stateKey(code: string) { return "flix:party:" + code + ":state"; }
function eventsKey(code: string) { return "flix:party:" + code + ":events"; }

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
      if (payload && (payload.kind === "chat" || payload.kind === "sync")) return { id: row[0], payload };
    }
  }
  return null;
}

export function normalizeRoomCode(value: string): string {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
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
    };
    const hostToken = randomBytes(32).toString("base64url");
    const created = await redisCommand(["SET", roomKey(code), JSON.stringify(room), "EX", ROOM_TTL, "NX"]);
    if (created !== "OK") continue;
    const state: PartyPlaybackState = { paused: true, time: 0, ts: Date.now(), by: room.host };
    await redisCommand(["SET", hostKey(code), hostToken, "EX", ROOM_TTL]);
    await redisCommand(["SET", stateKey(code), JSON.stringify(state), "EX", ROOM_TTL]);
    await appendPartyEvent(code, { kind: "sync", ...state });
    return { room, hostToken };
  }
  throw new Error("Could not allocate a unique party code. Try again.");
}

export async function getPartyRoom(code: string): Promise<{
  room: PartyRoomRecord | null;
  playback: PartyPlaybackState | null;
  latestEventId: string;
  messages: PartyChatMessage[];
}> {
  const normalized = normalizeRoomCode(code);
  if (normalized.length !== 6) return { room: null, playback: null, latestEventId: "0-0", messages: [] };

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
    .filter((item) => item.payload.kind === "chat")
    .map((item) => (item.payload as Extract<PartyEvent, { kind: "chat" }>).message)
    .reverse()
    .slice(-100);
  const latestEventId = events[0]?.id || "0-0";
  return { room, playback, latestEventId, messages };
}

export async function getPartyHostToken(code: string): Promise<string | null> {
  return stringValue(await redisCommand(["GET", hostKey(normalizeRoomCode(code))]));
}

export async function appendPartyEvent(code: string, payload: PartyEvent): Promise<string> {
  const normalized = normalizeRoomCode(code);
  const eventId = stringValue(await redisCommand([
    "XADD", eventsKey(normalized), "*", "payload", JSON.stringify(payload),
  ]));
  if (!eventId) throw new Error("Redis did not return a party event ID.");
  await redisCommand(["XTRIM", eventsKey(normalized), "MAXLEN", "~", "500"]);
  await Promise.all([
    redisCommand(["EXPIRE", roomKey(normalized), ROOM_TTL]),
    redisCommand(["EXPIRE", hostKey(normalized), ROOM_TTL]),
    redisCommand(["EXPIRE", stateKey(normalized), ROOM_TTL]),
    redisCommand(["EXPIRE", eventsKey(normalized), ROOM_TTL]),
  ]);
  return eventId;
}

export async function writePartyPlayback(code: string, state: PartyPlaybackState): Promise<string> {
  const normalized = normalizeRoomCode(code);
  await redisCommand(["SET", stateKey(normalized), JSON.stringify(state), "EX", ROOM_TTL]);
  return appendPartyEvent(normalized, { kind: "sync", ...state });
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

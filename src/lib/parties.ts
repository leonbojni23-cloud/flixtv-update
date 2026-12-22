import type { MediaType } from "./types";

/** A locally-created watch party record (stored in localStorage `bf_parties`). */
export interface PartyRecord {
  code: string;
  title: string;
  host: string;
  media_type?: MediaType | null;
  id?: number | null;
  poster_path?: string | null;
  createdAt: string;
  guestControl?: boolean;
}

/** A chat / system message sent inside a party room. */
export interface PartyChatMessage {
  id: string;
  name: string;
  text: string;
  time: number;
  system?: boolean;
}

export interface PartyPlaybackState {
  paused: boolean;
  time: number;
  ts: number;
  by: string;
  controllerId?: string;
  /** Unique id for a forced all-device realignment after a participant joins. */
  syncId?: string;
  /** Absolute server timestamp for a coordinated playback start. */
  startAt?: number;
  /** Server-side ordering timestamp for the latest accepted playback command. */
  updatedAt?: number;
}

export interface PartyStreamEvent {
  id: string;
  payload:
    | { kind: "chat"; message: PartyChatMessage }
    | { kind: "presence"; action: "join" | "leave"; participantId: string; name: string; count: number; time: number }
    | { kind: "permission"; allowGuestsControl: boolean; by: string; time: number }
    | ({ kind: "sync" } & PartyPlaybackState);
}

export const PARTIES_KEY = "bf_parties";
export const PARTY_NAME_KEY = "bf_party_name";
export const PARTY_CHANNEL_PREFIX = "bf-party-";
export const PARTY_CHAT_KEY_PREFIX = "bf-party-chat-";
export const PARTY_HOST_TOKEN_KEY_PREFIX = "bf-party-host-";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizePartyCode(raw: string): string {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

export function makePartyCode(taken: string[] = []): string {
  const upper = new Set(taken.map((c) => c.toUpperCase()));
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!upper.has(code)) return code;
  }
  // deterministic fallback (practically unreachable)
  let n = Date.now().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "");
  while (n.length < 6) n += "X";
  return n.slice(-6);
}

export function formatPartyCode(code: string): string {
  const c = normalizePartyCode(code);
  return c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
}

export function readParties(): PartyRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PARTIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is PartyRecord => Boolean(p && typeof p.code === "string" && typeof p.title === "string")
    );
  } catch {
    return [];
  }
}

export function writeParties(list: PartyRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PARTIES_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

export function findParty(code: string): PartyRecord | null {
  const c = normalizePartyCode(code);
  return readParties().find((p) => p.code.toUpperCase() === c) || null;
}

export function makeMessageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadPartyChat(code: string): PartyChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${PARTY_CHAT_KEY_PREFIX}${normalizePartyCode(code)}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PartyChatMessage[]).filter((m) => m && typeof m.text === "string") : [];
  } catch {
    return [];
  }
}

export function savePartyChat(code: string, messages: PartyChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${PARTY_CHAT_KEY_PREFIX}${normalizePartyCode(code)}`,
      JSON.stringify(messages.slice(-120))
    );
  } catch {
    /* ignore */
  }
}

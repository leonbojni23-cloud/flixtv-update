"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  ArrowLeft, Bell, BellRing, Check, Crown, Link2, Loader2, Lock, MessageCircle, Radio, RotateCcw,
  Send, TriangleAlert, Unlock, Users, X,
} from "lucide-react";
import { useSettings, useUi } from "@/components/AppProviders";
import { cn } from "@/lib/format";
import { PARTY_HOST_TOKEN_KEY_PREFIX, PARTY_NAME_KEY, formatPartyCode, normalizePartyCode, type PartyChatMessage, type PartyRecord } from "@/lib/parties";
import { buildBingeApiUrl } from "@/lib/streams";
import type { PartyPlaybackState, PartyStreamEvent } from "@/lib/parties";

const BINGE_API_ORIGIN = "https://bingeapi.st";

function chatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("sq-AL", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function validCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

function compareStreamIds(left: string, right: string): number {
  const [leftMs, leftSeq] = left.split("-").map(Number);
  const [rightMs, rightSeq] = right.split("-").map(Number);
  if (![leftMs, leftSeq, rightMs, rightSeq].every(Number.isFinite)) return 0;
  return leftMs - rightMs || leftSeq - rightSeq;
}

function uniqueMessages(current: PartyChatMessage[], incoming: PartyChatMessage): PartyChatMessage[] {
  if (current.some((message) => message.id === incoming.id)) return current;
  return [...current, incoming].slice(-120);
}

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

export function PartyRoom({ code: rawCode }: { code: string }) {
  const code = normalizePartyCode(rawCode);
  const valid = validCode(code);
  const { toast } = useUi();
  const { settings } = useSettings();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const cursorRef = useRef("0-0");
  const presenceIdRef = useRef("");
  const presenceReadyRef = useRef(false);
  const serverClockOffsetRef = useRef(0);
  const currentPlaybackRef = useRef<PartyPlaybackState | null>(null);
  const activeControllerRef = useRef("");
  const canControlRef = useRef(false);
  const guestControlRef = useRef(false);
  const suppressPlayerEventsUntilRef = useRef(0);
  const remoteSeekTargetRef = useRef<{ time: number; until: number } | null>(null);
  const lastAppliedJoinSyncRef = useRef("");
  const scheduledStartRef = useRef<{ startAt: number; timer: number } | null>(null);
  const playbackSendInFlightRef = useRef(false);
  const lastPlaybackClientTsRef = useRef(0);
  const queuedPlaybackRef = useRef<{ paused: boolean; time: number; controllerId: string; sentAt: number; scheduleStart: boolean } | null>(null);
  const isHostRef = useRef(false);
  const hostTokenRef = useRef("");
  const readyRef = useRef(false);
  const playerReadyRef = useRef(false);
  const bufferingRef = useRef(false);
  const pendingCommandsRef = useRef<Array<{ command: string; value?: number }>>([]);
  const playbackUnlockedRef = useRef(false);
  const lastAppliedPlaybackModeRef = useRef<"paused" | "playing" | null>(null);
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const pendingSyncRef = useRef<PartyPlaybackState | null>(null);
  const lastDriftFixRef = useRef(0);

  const [party, setParty] = useState<PartyRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [roomError, setRoomError] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [connected, setConnected] = useState(false);
  const [participantsCount, setParticipantsCount] = useState(0);
  const [presenceReady, setPresenceReady] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [guestControl, setGuestControl] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);

  const [isHost, setIsHost] = useState(false);
  const [name, setName] = useState("");
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [nameError, setNameError] = useState("");
  const [messages, setMessages] = useState<PartyChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const chatListRef = useRef<HTMLDivElement>(null);
  const chatNotificationRef = useRef<HTMLDivElement>(null);
  const [incomingNotification, setIncomingNotification] = useState<PartyChatMessage | null>(null);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [streamError, setStreamError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [playerFullscreen, setPlayerFullscreen] = useState(false);
  const playingRef = useRef(false);

  isHostRef.current = isHost;
  guestControlRef.current = guestControl;
  canControlRef.current = isHostRef.current || guestControlRef.current;
  playingRef.current = playing;

  const displayCode = formatPartyCode(code);

  const playerUrl = useMemo(() => {
    if (!party?.id) return "";
    const url = new URL(buildBingeApiUrl({
      mediaType: "movie",
      id: party.id,
      subtitleLanguage: settings.subtitleLanguage,
    }));
    url.searchParams.set("autoplay", "0");
    url.searchParams.set("autonext", "0");
    url.searchParams.set("resume", "0");
    url.searchParams.set("servers", "85,86,93,92,80,87,96,84,94,88,82,81,95,91");
    return url.toString();
  }, [party?.id, settings.subtitleLanguage]);

  const sendPlayerCommand = useCallback((command: string, value?: number) => {
    const target = iframeRef.current?.contentWindow;
    if (!target) return;
    if (!playerReadyRef.current) {
      const playbackCommand = command === "play" || command === "pause" || command === "toggle";
      pendingCommandsRef.current = pendingCommandsRef.current.filter((queued) => {
        if (command === "seek" && queued.command === "seek") return false;
        if (playbackCommand && (queued.command === "play" || queued.command === "pause" || queued.command === "toggle")) return false;
        return true;
      });
      pendingCommandsRef.current.push({ command, value });
      pendingCommandsRef.current = pendingCommandsRef.current.slice(-20);
      return;
    }
    target.postMessage(
      value === undefined
        ? { source: "bingeapi_player_command", command }
        : { source: "bingeapi_player_command", command, value },
      "*"
    );
  }, []);

  const schedulePlaybackStart = useCallback((state: PartyPlaybackState) => {
    if (typeof state.startAt !== "number") return false;
    const startAt = state.startAt;
    if (scheduledStartRef.current?.startAt === startAt) return true;
    if (scheduledStartRef.current?.timer) window.clearTimeout(scheduledStartRef.current.timer);

    // Hold the local player until the common server timestamp.
    sendPlayerCommand("pause");
    playingRef.current = false;
    suppressPlayerEventsUntilRef.current = Date.now() + 1800;
    setPlaying(false);
    const estimatedServerNow = Date.now() + serverClockOffsetRef.current;
    const delay = Math.max(0, startAt - estimatedServerNow);
    const timer = window.setTimeout(() => {
      const latest = currentPlaybackRef.current;
      if (!latest || latest.paused || latest.startAt !== startAt) {
        scheduledStartRef.current = null;
        return;
      }
      const now = Date.now() + serverClockOffsetRef.current;
      const target = Math.max(0, state.time + Math.max(0, (now - startAt) / 1000));
      remoteSeekTargetRef.current = { time: target, until: Date.now() + 1800 };
      timeRef.current = target;
      sendPlayerCommand("seek", target);
      sendPlayerCommand("play");
      playingRef.current = true;
      lastAppliedPlaybackModeRef.current = "playing";
      setStarted(true);
      setPlaying(true);
      // Keep the marker so repeated state reads cannot schedule this start twice.
      scheduledStartRef.current = { startAt, timer: 0 };
    }, delay);
    scheduledStartRef.current = { startAt, timer };
    return true;
  }, [sendPlayerCommand]);

  const sendPlayback = useCallback(async (paused: boolean, time: number, scheduleStart = false) => {
    if (!canControlRef.current || (!isHostRef.current && !presenceReadyRef.current)) return;
    const controllerId = presenceIdRef.current || (isHostRef.current ? "host:" + code : "");
    if (!controllerId) return;

    activeControllerRef.current = controllerId;
    const sentAt = Math.max(
      Date.now() + serverClockOffsetRef.current,
      lastPlaybackClientTsRef.current + 1,
      (currentPlaybackRef.current?.updatedAt ?? 0) + 1
    );
    lastPlaybackClientTsRef.current = sentAt;
    queuedPlaybackRef.current = {
      paused,
      time: Math.max(0, Number.isFinite(time) ? time : 0),
      controllerId,
      sentAt,
      scheduleStart,
    };
    if (playbackSendInFlightRef.current) return;

    playbackSendInFlightRef.current = true;
    try {
      while (queuedPlaybackRef.current) {
        const next = queuedPlaybackRef.current;
        queuedPlaybackRef.current = null;
        const response = await fetch("/api/party/" + code + "/events", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(hostTokenRef.current ? { "x-party-host-token": hostTokenRef.current } : {}),
          },
          body: JSON.stringify({
            kind: "sync",
            paused: next.paused,
            time: next.time,
            controllerId: next.controllerId,
            clientTs: next.sentAt,
            scheduleStart: next.scheduleStart,
            name,
          }),
          cache: "no-store",
        });
        const data = await response.json() as { error?: string; state?: PartyPlaybackState };
        if (!response.ok || !data.state) {
          if (response.status === 409) {
            // A newer room command won the race. Read it back and converge to
            // that state instead of silently dropping the conflict.
            const latestResponse = await fetch("/api/party/" + code, { cache: "no-store" });
            const latestData = await latestResponse.json() as { playback?: PartyPlaybackState | null };
            if (latestData.playback) {
              currentPlaybackRef.current = latestData.playback;
              activeControllerRef.current = latestData.playback.controllerId || "";
              pendingSyncRef.current = latestData.playback;
            }
            continue;
          }
          if (!isHostRef.current && response.status === 403 && (data.error || "").includes("bllokuar")) {
            setGuestControl(false);
            activeControllerRef.current = currentPlaybackRef.current?.controllerId || "";
          }
          throw new Error(data.error || "Playback update was rejected.");
        }
        currentPlaybackRef.current = data.state;
        activeControllerRef.current = data.state.controllerId || next.controllerId;
        if (data.state.paused) {
          playingRef.current = false;
          lastAppliedPlaybackModeRef.current = "paused";
          setPlaying(false);
        } else if (data.state.startAt && data.state.controllerId !== next.controllerId) {
          // Remote devices wait for the shared startAt. The device whose real
          // user gesture initiated Play must keep that native playback running;
          // pausing it and replaying from a timer can be blocked by the browser.
          playingRef.current = true;
          lastAppliedPlaybackModeRef.current = "playing";
          setStarted(true);
          setPlaying(true);
        } else if (data.state.startAt) {
          playingRef.current = true;
          lastAppliedPlaybackModeRef.current = "playing";
          setStarted(true);
          setPlaying(true);
        } else {
          playingRef.current = true;
          lastAppliedPlaybackModeRef.current = "playing";
          setPlaying(true);
        }
      }
      setConnectionError("");
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Lidhja me room-in u ndërpre. Po provojmë përsëri.");
    } finally {
      playbackSendInFlightRef.current = false;
    }
  }, [code, name, schedulePlaybackStart]);

  const applyRemoteSync = useCallback((state: PartyPlaybackState) => {
    const current = currentPlaybackRef.current;
    if (
      current &&
      typeof current.updatedAt === "number" &&
      typeof state.updatedAt === "number" &&
      state.updatedAt < current.updatedAt
    ) {
      return;
    }
    currentPlaybackRef.current = state;
    const controllerId = state.controllerId || "";
    activeControllerRef.current = controllerId;
    if (controllerId && controllerId === presenceIdRef.current && !state.syncId) return;
    if (!readyRef.current || bufferingRef.current) {
      pendingSyncRef.current = state;
      return;
    }

    if (state.paused && scheduledStartRef.current) {
      if (scheduledStartRef.current.timer) window.clearTimeout(scheduledStartRef.current.timer);
      scheduledStartRef.current = null;
    }

    const estimatedServerNow = Date.now() + serverClockOffsetRef.current;
    const timelineBase = typeof state.startAt === "number" ? state.startAt : state.ts;
    const elapsed = state.paused ? 0 : Math.max(0, (estimatedServerNow - timelineBase) / 1000);
    const target = Math.max(0, state.time + elapsed);

    // A join is a room-wide barrier: every iframe freezes and seeks to the
    // same server timeline. If playback was active, all devices resume at startAt.
    if (state.syncId && lastAppliedJoinSyncRef.current !== state.syncId) {
      lastAppliedJoinSyncRef.current = state.syncId;
      const joinTarget = !state.paused && typeof state.startAt === "number"
        ? Math.max(0, state.time + (estimatedServerNow - state.startAt) / 1000)
        : target;
      sendPlayerCommand("pause");
      playingRef.current = false;
      remoteSeekTargetRef.current = { time: joinTarget, until: Date.now() + 3000 };
      sendPlayerCommand("seek", joinTarget);
      timeRef.current = joinTarget;
      setPlaying(false);
      if (state.paused) lastAppliedPlaybackModeRef.current = "paused";
      suppressPlayerEventsUntilRef.current = Date.now() + 1800;
      lastDriftFixRef.current = performance.now();
      if (!state.paused && typeof state.startAt === "number") {
        schedulePlaybackStart(state);
      }
      pendingSyncRef.current = state;
      return;
    }

    // All devices schedule the same Play against the estimated server clock.
    if (!state.paused && typeof state.startAt === "number") {
      schedulePlaybackStart(state);
      pendingSyncRef.current = state;
      return;
    }

    const drift = Math.abs(timeRef.current - target);
    let issuedCommand = false;
    if (drift > 1.1) {
      remoteSeekTargetRef.current = { time: target, until: Date.now() + 1500 };
      sendPlayerCommand("seek", target);
      timeRef.current = target;
      issuedCommand = true;
    }

    const nextPlaybackMode = state.paused ? "paused" : "playing";
    const playbackModeChanged = lastAppliedPlaybackModeRef.current !== nextPlaybackMode;

    if (state.paused) {
      // The room state is authoritative. Do not trust React's local playing flag
      // to decide whether the iframe needs a Pause command.
      if (playbackModeChanged || playingRef.current || drift > 1.1) {
        sendPlayerCommand("pause");
        issuedCommand = true;
        suppressPlayerEventsUntilRef.current = Date.now() + 1800;
      }
      playingRef.current = false;
      lastAppliedPlaybackModeRef.current = "paused";
      setPlaying(false);
    } else if (playbackUnlockedRef.current) {
      // A transition from Pause to Play must issue Play even when local UI state
      // is stale and incorrectly claims that the iframe is already playing.
      if (playbackModeChanged || !playingRef.current) {
        sendPlayerCommand("play");
        issuedCommand = true;
      }
      playingRef.current = true;
      lastAppliedPlaybackModeRef.current = "playing";
      setPlaying(true);
      setStarted(true);
    } else {
      // Mobile browsers may need one local Play gesture before remote playback can start.
      pendingSyncRef.current = state;
      playingRef.current = false;
      setPlaying(false);
    }

    if (issuedCommand && !state.paused) suppressPlayerEventsUntilRef.current = Date.now() + 900;
    lastDriftFixRef.current = performance.now();
    pendingSyncRef.current = state;
  }, [sendPlayerCommand, schedulePlaybackStart]);

  useEffect(() => {
    if (!valid) {
      setRoomError("Kodi i room-it nuk është i vlefshëm.");
      setHydrated(true);
      return;
    }

    let live = true;
    setHydrated(false);
    setRoomError("");

    const loadRoom = async () => {
      try {
        const requestStartedAt = Date.now();
        const response = await fetch("/api/party/" + code, { cache: "no-store" });
        const data = await response.json() as {
          error?: string;
          room?: PartyRecord;
          playback?: PartyPlaybackState | null;
          latestEventId?: string;
          messages?: PartyChatMessage[];
          participantsCount?: number;
          serverTime?: number;
        };
        const responseReceivedAt = Date.now();
        if (!response.ok || !data.room) throw new Error(data.error || "Ky room nuk ekziston ose ka skaduar.");
        if (typeof data.serverTime === "number") {
          serverClockOffsetRef.current = data.serverTime - ((requestStartedAt + responseReceivedAt) / 2);
        }

        let token = "";
        let storedName = "";
        try {
          token = window.localStorage.getItem(PARTY_HOST_TOKEN_KEY_PREFIX + code) || "";
          storedName = window.localStorage.getItem(PARTY_NAME_KEY + ":" + code) || "";
        } catch {
          /* local storage may be disabled */
        }

        if (!live) return;
        hostTokenRef.current = token;
        isHostRef.current = Boolean(token);
        setIsHost(Boolean(token));
        setName(storedName.trim().slice(0, 24));
        setNameConfirmed(Boolean(storedName.trim()));
        setParty(data.room);
        guestControlRef.current = data.room.guestControl === true;
        setGuestControl(guestControlRef.current);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setParticipantsCount(Math.max(0, Number(data.participantsCount) || 0));
        cursorRef.current = data.latestEventId || "0-0";
        if (data.playback) {
          pendingSyncRef.current = data.playback;
          currentPlaybackRef.current = data.playback;
          activeControllerRef.current = data.playback.controllerId || "";
        }
        setHydrated(true);
      } catch (error) {
        if (!live) return;
        setRoomError(error instanceof Error ? error.message : "Room-i nuk mund të hapet.");
        setHydrated(true);
      }
    };

    void loadRoom();
    return () => { live = false; };
  }, [code, valid]);

  useEffect(() => {
    if (!hydrated || !party || !nameConfirmed) return;
    let pollActive = true;
    let pollController: AbortController | null = null;

    const processEvent = (event: PartyStreamEvent) => {
      if (event.payload.kind === "chat") {
        const message = event.payload.message;
        setMessages((current) => uniqueMessages(current, message));
        if (!message.system && message.name !== name && !pushEnabled) setIncomingNotification(message);
      } else if (event.payload.kind === "sync") {
        applyRemoteSync(event.payload);
      } else if (event.payload.kind === "permission") {
        const allowed = event.payload.allowGuestsControl === true;
        guestControlRef.current = allowed;
        canControlRef.current = isHostRef.current || allowed;
        setGuestControl(allowed);
        if (!allowed && !isHostRef.current && currentPlaybackRef.current) {
          // Re-assert the room's latest state on a guest when host revokes access.
          applyRemoteSync(currentPlaybackRef.current);
        }
      } else if (event.payload.kind === "presence") {
        const presence = event.payload;
        setParticipantsCount(Math.max(0, presence.count));
        const actionText = presence.action === "join" ? "u bashkua në room." : "u largua nga room-i.";
        setMessages((current) => uniqueMessages(current, {
          id: event.id,
          name: "FLIXTV",
          text: presence.name + " " + actionText,
          time: presence.time,
          system: true,
        }));
      }
    };

    const poll = async () => {
      while (pollActive) {
        const controller = new AbortController();
        pollController = controller;
        try {
          const response = await fetch(
            "/api/party/" + code + "/events?after=" + encodeURIComponent(cursorRef.current),
            { cache: "no-store", signal: controller.signal }
          );
          if (!pollActive) return;
          const data = await response.json() as { error?: string; events?: PartyStreamEvent[]; participantsCount?: number };
          if (!pollActive) return;
          if (!response.ok) throw new Error(data.error || "Room connection failed.");
          if (typeof data.participantsCount === "number") {
            setParticipantsCount(Math.max(0, data.participantsCount));
          }
          const events = Array.isArray(data.events) ? data.events : [];
          for (const event of events) {
            if (!pollActive) return;
            // Multiple long-poll responses can complete out of order. Never
            // replay an event or move the shared cursor backwards.
            if (compareStreamIds(event.id, cursorRef.current) <= 0) continue;
            processEvent(event);
            cursorRef.current = event.id;
          }
          setConnected(true);
          setConnectionError("");
        } catch (error) {
          if (!pollActive) return;
          setConnected(false);
          setConnectionError(error instanceof Error ? error.message : "Lidhja me room-in u ndërpre.");
          await new Promise((resolve) => window.setTimeout(resolve, 1400));
        } finally {
          if (pollController === controller) pollController = null;
        }
      }
    };

    void poll();
    return () => {
      pollActive = false;
      pollController?.abort();
    };
  }, [code, hydrated, party, nameConfirmed, applyRemoteSync, name, sendPlayback, pushEnabled]);
  
  useEffect(() => {
    if (!hydrated || !party || !nameConfirmed || !name.trim()) return;

    const storageKey = "bf-party-presence:" + code;
    let participantId = "";
    try {
      participantId = window.sessionStorage.getItem(storageKey) || "";
      if (!participantId) {
        participantId = window.crypto.randomUUID();
        window.sessionStorage.setItem(storageKey, participantId);
      }
    } catch {
      participantId = window.crypto.randomUUID();
    }
    presenceIdRef.current = participantId;

    let active = true;
    let heartbeatTimer: number | null = null;

    const publishPresence = (action: "join" | "heartbeat" | "leave", keepalive = false) => {
      void fetch("/api/party/" + code + "/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "presence", action, participantId, name }),
        cache: "no-store",
        ...(keepalive ? { keepalive: true } : {}),
      }).then(async (response) => {
        const data = await response.json() as { error?: string; participantsCount?: number };
        if (!response.ok) throw new Error(data.error || "Presence update failed.");
        if (action === "join") {
          presenceReadyRef.current = true;
          setPresenceReady(true);
          if (isHostRef.current && activeControllerRef.current === "host:" + code) {
            activeControllerRef.current = participantId;
            if (playingRef.current) void sendPlayback(false, timeRef.current);
          } else if (canControlRef.current && playingRef.current) {
            void sendPlayback(false, timeRef.current);
          }
        }
        if (action === "leave") presenceReadyRef.current = false;
        if (action !== "leave" && active && typeof data.participantsCount === "number") {
          setParticipantsCount(Math.max(0, data.participantsCount));
        }
      }).catch(() => {
        if (action !== "leave" && active) {
          setConnectionError("Lidhja me room-in u ndërpre. Po provojmë përsëri.");
        }
      });
    };

    const leaveRoom = () => {
      if (!active) return;
      active = false;
      presenceReadyRef.current = false;
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      window.removeEventListener("pagehide", leaveRoom);
      publishPresence("leave", true);
    };

    publishPresence("join");
    heartbeatTimer = window.setInterval(() => publishPresence("heartbeat"), 20_000);
    window.addEventListener("pagehide", leaveRoom);

    return leaveRoom;
  }, [code, hydrated, party, nameConfirmed, name, sendPlayback]);

  useEffect(() => {
    if (!presenceReady || !nameConfirmed || !presenceIdRef.current) return;
    let cancelled = false;
    try {
      if (window.localStorage.getItem("bf-party-push:" + code) !== "1") return;
    } catch {
      return;
    }
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) return;

    void (async () => {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription || cancelled) return;
      const response = await fetch("/api/party/" + code + "/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId: presenceIdRef.current,
          name,
          subscription: subscription.toJSON(),
        }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Push subscription refresh failed.");
      if (!cancelled) setPushEnabled(true);
    })().catch((error) => {
      console.warn("[Party] Could not refresh push subscription:", error);
    });

    return () => { cancelled = true; };
  }, [code, name, nameConfirmed, presenceReady]);

  useEffect(() => {
    const onPlayerMessage = (event: MessageEvent) => {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow || event.origin !== BINGE_API_ORIGIN) return;
      const payload = event.data as { source?: string; event?: string; info?: unknown } | null;
      if (!payload || payload.source !== "bingeapi_player" || !payload.event) return;

      if (!playerReadyRef.current) {
        playerReadyRef.current = true;
        if (payload.event === "error") {
          pendingCommandsRef.current = [];
        } else {
          const queued = pendingCommandsRef.current.splice(0);
          for (const command of queued) {
            frame.contentWindow?.postMessage(
              command.value === undefined
                ? { source: "bingeapi_player_command", command: command.command }
                : { source: "bingeapi_player_command", command: command.command, value: command.value },
              "*"
            );
          }
        }
      }

      const numericInfo = Number(payload.info);
      if (payload.event === "buffering") {
        const wasBuffering = bufferingRef.current;
        bufferingRef.current = Boolean(payload.info);
        if (wasBuffering && !bufferingRef.current && pendingSyncRef.current) {
          applyRemoteSync(pendingSyncRef.current);
        }
      } else if (payload.event === "fullscreen") {
        setPlayerFullscreen(true);
      } else if (payload.event === "exitfullscreen") {
        setPlayerFullscreen(false);
      } else if (payload.event === "play") {
        readyRef.current = true;
        playbackUnlockedRef.current = true;
        setStarted(true);

        const latest = currentPlaybackRef.current;
        const estimatedServerNow = Date.now() + serverClockOffsetRef.current;

        if (latest && !latest.paused) {
          // This can be either BingeAPI acknowledging a remote Play command or
          // the user's first local click needed to unlock this iframe. In both
          // cases, keep the player running and align it to the room timeline.
          const timelineBase = typeof latest.startAt === "number" ? latest.startAt : latest.ts;
          const target = Math.max(0, latest.time + Math.max(0, (estimatedServerNow - timelineBase) / 1000));
          if (Math.abs(timeRef.current - target) > 1.1) {
            remoteSeekTargetRef.current = { time: target, until: Date.now() + 2500 };
            sendPlayerCommand("seek", target);
            timeRef.current = target;
          }
          playingRef.current = true;
          lastAppliedPlaybackModeRef.current = "playing";
          setPlaying(true);
          return;
        }

        if (canControlRef.current) {
          const timelineBase = latest
            ? (typeof latest.startAt === "number" ? latest.startAt : latest.ts)
            : estimatedServerNow;
          const playbackTime = latest
            ? (latest.paused
              ? latest.time
              : Math.max(0, latest.time + Math.max(0, (estimatedServerNow - timelineBase) / 1000)))
            : timeRef.current;

          // The user's click already started BingeAPI. Keep that native
          // playback running and publish a coordinated future start only for
          // the other room members. Never pause/restart the initiating iframe.
          playingRef.current = true;
          lastAppliedPlaybackModeRef.current = "playing";
          setPlaying(true);
          void sendPlayback(false, playbackTime, true);
        } else if (latest) {
          applyRemoteSync(latest);
        }
      } else if (payload.event === "pause") {
        const latest = currentPlaybackRef.current;
        playingRef.current = false;
        lastAppliedPlaybackModeRef.current = "paused";
        setPlaying(false);
        // A remote Pause (or the temporary Pause used to schedule a shared
        // start) must never be rebroadcast as a fresh user action.
        if (latest?.paused || Date.now() < suppressPlayerEventsUntilRef.current) return;
        if (canControlRef.current) {
          void sendPlayback(true, timeRef.current);
        } else if (latest) {
          applyRemoteSync(latest);
        }
      } else if (payload.event === "time") {
        if (Number.isFinite(numericInfo) && numericInfo >= 0) {
          timeRef.current = numericInfo;
          readyRef.current = true;
          const myControllerId = presenceIdRef.current;
          const ownsPlayback = Boolean(myControllerId && activeControllerRef.current === myControllerId);
          // Playback time is projected from the server's ts/startAt anchor.
          // Do not POST a progress heartbeat every second: it can race with and
          // overwrite a real Pause/Play command from another device.
          if (!ownsPlayback && currentPlaybackRef.current && performance.now() - lastDriftFixRef.current >= 900) {
            applyRemoteSync(currentPlaybackRef.current);
          }
        }
      } else if (payload.event === "duration") {
        if (Number.isFinite(numericInfo) && numericInfo > 0) {
          durationRef.current = numericInfo;
          readyRef.current = true;
          if (pendingSyncRef.current) applyRemoteSync(pendingSyncRef.current);
        }
      } else if (payload.event === "seek") {
        if (Number.isFinite(numericInfo) && numericInfo >= 0) {
          timeRef.current = numericInfo;
          const expectedRemoteSeek = remoteSeekTargetRef.current;
          if (expectedRemoteSeek && Date.now() <= expectedRemoteSeek.until && Math.abs(numericInfo - expectedRemoteSeek.time) <= 1.5) {
            remoteSeekTargetRef.current = null;
            return;
          }
          if (Date.now() < suppressPlayerEventsUntilRef.current) return;
          if (canControlRef.current) {
            void sendPlayback(playingRef.current ? false : true, numericInfo);
          } else if (currentPlaybackRef.current) {
            applyRemoteSync(currentPlaybackRef.current);
          }
        }
      } else if (payload.event === "ended") {
        playingRef.current = false;
        lastAppliedPlaybackModeRef.current = "paused";
        setPlaying(false);
        if (Date.now() < suppressPlayerEventsUntilRef.current) return;
        if (canControlRef.current) void sendPlayback(true, durationRef.current);
      } else if (payload.event === "error") {
        setStreamError(String(payload.info || "BingeAPI nuk gjeti një stream të disponueshëm për këtë film."));
      }
    };

    window.addEventListener("message", onPlayerMessage);
    return () => window.removeEventListener("message", onPlayerMessage);
  }, [applyRemoteSync, playing, sendPlayback]);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = oldOverflow;
      if (scheduledStartRef.current?.timer) window.clearTimeout(scheduledStartRef.current.timer);
    };
  }, []);

  useEffect(() => {
    const element = chatListRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const element = chatNotificationRef.current;
    if (!incomingNotification) {
      if (element && typeof element.hidePopover === "function" && element.matches(":popover-open")) {
        try { element.hidePopover(); } catch { /* already closed or unsupported */ }
      }
      return;
    }

    // iOS native video fullscreen replaces the page layer. Keep the message
    // queued until the user returns to the room instead of timing it out unseen.
    if (playerFullscreen) return;

    if (element && typeof element.showPopover === "function" && !element.matches(":popover-open")) {
      try { element.showPopover(); } catch { /* CSS fallback keeps the notice visible */ }
    }

    const timeout = window.setTimeout(() => setIncomingNotification(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [incomingNotification, playerFullscreen]);



  const toggleGuestControl = async () => {
    if (!isHost || !hostTokenRef.current || permissionBusy) return;
    const nextAllowed = !guestControl;
    setPermissionBusy(true);
    try {
      const response = await fetch("/api/party/" + code + "/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-party-host-token": hostTokenRef.current,
        },
        body: JSON.stringify({ kind: "permission", allowGuestsControl: nextAllowed }),
        cache: "no-store",
      });
      const data = await response.json() as { error?: string; guestControl?: boolean };
      if (!response.ok) throw new Error(data.error || "Leja e kontrollit nuk u ndryshua.");
      const allowed = data.guestControl === true;
      guestControlRef.current = allowed;
      canControlRef.current = isHostRef.current || allowed;
      setGuestControl(allowed);
      toast(
        allowed
          ? "Kontrolli i plotë i player-it u lejua për të gjithë pjesëmarrësit."
          : "Kontrolli i player-it u çaktivizua për mysafirët.",
        "success"
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : "Leja e kontrollit nuk u ndryshua.", "error");
    } finally {
      setPermissionBusy(false);
    }
  };

  const enableChatNotifications = async () => {
    if (pushBusy || pushEnabled) return;
    if (!presenceReady || !presenceIdRef.current) {
      toast("Prit derisa të lidhet room-i, pastaj aktivizo njoftimet.", "error");
      return;
    }
    if (
      !window.isSecureContext ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      typeof Notification === "undefined"
    ) {
      toast(
        "Në iPhone, shtoje FLIXTV në Home Screen dhe hape si aplikacion. Web Push kërkon iOS 16.4 ose më të ri.",
        "error"
      );
      return;
    }
    if (Notification.permission === "denied") {
      toast("Njoftimet janë bllokuar nga iOS. Aktivizoji te Settings → Notifications → FLIXTV.", "error");
      return;
    }

    setPushBusy(true);
    try {
      // Request permission directly from this tap, as required by Safari.
      const permissionPromise = Notification.permission === "default"
        ? Notification.requestPermission()
        : Promise.resolve(Notification.permission);
      const permission = await permissionPromise;
      if (permission !== "granted") {
        throw new Error("Leja për njoftimet nuk u dha.");
      }

      const keyResponse = await fetch("/api/party/" + code + "/push", { cache: "no-store" });
      const keyData = await keyResponse.json() as { enabled?: boolean; publicKey?: string | null; error?: string };
      if (!keyResponse.ok || !keyData.enabled || !keyData.publicKey) {
        throw new Error(keyData.error || "Njoftimet push nuk janë konfiguruar në server.");
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(keyData.publicKey),
        });
      }

      const saveResponse = await fetch("/api/party/" + code + "/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId: presenceIdRef.current,
          name,
          subscription: subscription.toJSON(),
        }),
        cache: "no-store",
      });
      const saveData = await saveResponse.json() as { error?: string };
      if (!saveResponse.ok) throw new Error(saveData.error || "Njoftimet nuk u ruajtën.");
      setPushEnabled(true);
      setIncomingNotification(null);
      try { window.localStorage.setItem("bf-party-push:" + code, "1"); } catch { /* optional preference */ }
      toast("Njoftimet e mesazheve u aktivizuan për këtë room.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Njoftimet nuk mund të aktivizohen.", "error");
    } finally {
      setPushBusy(false);
    }
  };

  const sendMessage = async (event?: FormEvent) => {
    event?.preventDefault();
    const messageText = text.trim().slice(0, 400);
    if (!messageText || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/party/" + code + "/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "chat",
          name: name.trim() || "Guest",
          text: messageText,
          participantId: presenceIdRef.current,
        }),
      });
      const data = await response.json() as { error?: string; message?: PartyChatMessage };
      if (!response.ok || !data.message) throw new Error(data.error || "Mesazhi nuk u dërgua.");
      setMessages((current) => uniqueMessages(current, data.message!));
      setText("");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mesazhi nuk u dërgua.", "error");
    } finally {
      setSending(false);
    }
  };

  const onChatKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const copyInvite = async () => {
    const link = window.location.origin + "/party/" + code;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast("Linku i ftesës u kopjua.", "success");
    } catch {
      toast("Nuk u kopjua linku. Provo përsëri.", "error");
    }
    window.setTimeout(() => setCopied(false), 2200);
  };

  const confirmName = (event: FormEvent) => {
    event.preventDefault();
    const selectedName = name.trim().slice(0, 24);
    if (!selectedName) {
      setNameError("Shkruaj emrin që do të shfaqet në chat.");
      return;
    }
    try {
      window.localStorage.setItem(PARTY_NAME_KEY, selectedName);
      window.localStorage.setItem(PARTY_NAME_KEY + ":" + code, selectedName);
    } catch {
      setNameError("Shfletuesi nuk lejoi ruajtjen e emrit. Aktivizo local storage dhe provo përsëri.");
      return;
    }
    setName(selectedName);
    setNameError("");
    setNameConfirmed(true);
  };

  const retryPlayer = () => {
    readyRef.current = false;
    playerReadyRef.current = false;
    pendingCommandsRef.current = [];
    setStreamError("");
    setRetryKey((value) => value + 1);
  };

  if (!valid || roomError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#05060b] px-4 text-white" data-testid="party-invalid">
        <div className="v3-glass v3-pop-up w-full max-w-md rounded-3xl p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-400/15 text-red-300">
            <TriangleAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="v3-display mt-4 text-2xl font-extrabold tracking-tight">Room-i nuk u hap</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">{roomError || "Kodi i room-it nuk është i vlefshëm."}</p>
          <Link href="/parties" className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Kthehu te Watch Parties
          </Link>
        </div>
      </div>
    );
  }

  if (hydrated && party && !nameConfirmed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#05060b] px-4 py-8 text-white" data-testid="party-name-gate">
        <section className="v3-glass w-full max-w-md rounded-3xl p-6 sm:p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="v3-display text-2xl font-extrabold tracking-tight">Zgjidh emrin tënd</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">Ky emër do të shfaqet në chat për gjithë kohën që je në këtë room. Nuk mund ta ndryshosh pasi të hysh.</p>
          <form onSubmit={confirmName} className="mt-5 grid gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-white/55">Emri yt</span>
              <input
                type="text"
                value={name}
                onChange={(event) => { setName(event.target.value.slice(0, 24)); setNameError(""); }}
                placeholder="Shkruaj emrin…"
                maxLength={24}
                autoComplete="nickname"
                autoFocus
                required
                data-testid="party-name-input"
                style={{ fontSize: "16px" }}
                className="h-12 w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 text-base text-white placeholder-white/30 outline-none transition focus:border-fuchsia-300/50 focus:bg-white/[0.08]"
              />
            </label>
            {nameError ? <p role="alert" className="text-xs text-red-300">{nameError}</p> : null}
            <button type="submit" disabled={!name.trim()} className="mt-1 inline-flex h-12 w-full items-center justify-center rounded-full bg-amber-400 px-6 text-sm font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45">
              Hyr në room
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="flex h-svh w-full flex-col overflow-hidden overscroll-none bg-[#05060b] text-white lg:flex-row" data-testid="party-room">
      <div className="relative flex min-h-0 flex-none flex-col lg:flex-1">
        <header
          className="flex shrink-0 items-center justify-between gap-3 px-3 py-2 md:px-5"
          style={{ paddingTop: "calc(var(--flxtv-safe-area-top, 0px) + 0.5rem)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/parties" aria-label="Leave party" title="Leave party" data-testid="party-leave" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white transition hover:bg-white/12">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate text-sm font-semibold md:text-base" data-testid="party-title">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/20 text-fuchsia-300"><Users className="h-3 w-3" aria-hidden="true" /></span>
                <span className="truncate">{party?.title || "Loading room…"}</span>
              </p>
              <p className="truncate text-[11px] text-white/45">
                Room <span className="font-mono font-semibold tracking-widest text-amber-200" data-testid="party-code">{displayCode}</span>
                {party?.host ? " · Hosted by " + party.host : ""}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={cn("hidden items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-semibold sm:inline-flex", connected ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-200" : "border-amber-300/20 bg-amber-400/10 text-amber-200")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", connected ? "bg-emerald-300" : "bg-amber-300")} />
              {connected ? "Connected" : "Reconnecting"}
            </span>
            {isHost ? (
              <button
                type="button"
                onClick={() => void toggleGuestControl()}
                disabled={permissionBusy}
                aria-label={guestControl ? "Çaktivizo kontrollin e plotë për mysafirët" : "Lejo kontrollin e plotë për mysafirët"}
                title={guestControl
                  ? "Aktiv: mysafirët mund të përdorin kontrollet e BingeAPI, të bëjnë Play/Pause, seek dhe të zgjedhin serverin e tyre."
                  : "Joaktiv: kliko për t'u dhënë mysafirëve kontroll të plotë të player-it BingeAPI."}
                data-testid="party-guest-control"
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-50",
                  guestControl
                    ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/20"
                    : "border-amber-300/25 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20"
                )}
              >
                {guestControl ? <Unlock className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
                <span className="sm:hidden">{guestControl ? "Blloko" : "Lejo"}</span>
                <span className="hidden sm:inline">{guestControl ? "Blloko kontrollin" : "Lejo kontrollin"}</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void enableChatNotifications()}
              disabled={pushBusy || pushEnabled || !presenceReady}
              aria-label={pushEnabled ? "Njoftimet e chat-it janë aktive" : "Aktivizo njoftimet e chat-it"}
              title={pushEnabled
                ? "Njoftimet e chat-it janë aktive edhe në native player."
                : "Aktivizo njoftimet e sistemit për mesazhet e Watch Party."}
              data-testid="party-enable-notifications"
              className="flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 text-xs font-semibold text-white/85 transition hover:bg-white/12 disabled:cursor-default disabled:opacity-65"
            >
              {pushBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : pushEnabled ? <BellRing className="h-4 w-4 text-emerald-300" aria-hidden="true" /> : <Bell className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{pushEnabled ? "Njoftimet aktive" : "Aktivizo njoftimet"}</span>
            </button>
            <button type="button" onClick={copyInvite} data-testid="party-copy-invite" className="flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/85 transition hover:bg-white/12 hover:text-white">
              {copied ? <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{copied ? "Copied!" : "Copy invite"}</span>
            </button>
            <span className={cn("flex h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold", isHost ? "border-amber-300/35 bg-amber-400/15 text-amber-200" : "border-sky-300/35 bg-sky-400/10 text-sky-200")}>
              {isHost ? <Crown className="h-3.5 w-3.5" aria-hidden="true" /> : <Radio className="h-3.5 w-3.5" aria-hidden="true" />}
              {isHost ? "Host" : "Guest"}
            </span>
          </div>
        </header>

        <div className="relative mx-2 mt-1 mb-2 aspect-video w-[calc(100%-1rem)] flex-none overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_20px_70px_rgba(0,0,0,0.55)] lg:mx-5 lg:mt-2 lg:aspect-auto lg:min-h-[260px] lg:flex-1" data-testid="party-stage">
          {party ? (
            <iframe
              ref={iframeRef}
              key={playerUrl + ":" + retryKey}
              src={playerUrl}
              title={"BingeAPI player: " + party.title}
              data-testid="party-bingeapi-frame"
              className={cn("absolute inset-0 h-full w-full border-0 bg-black", !isHost && !guestControl && "pointer-events-none")}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="no-referrer"
              loading="eager"
            />
          ) : null}

          {!isHost && !guestControl ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-transparent p-4" data-testid="party-controls-blocked">
              <div className="rounded-2xl border border-white/15 bg-black/75 px-4 py-3 text-center shadow-xl backdrop-blur-md">
                <Lock className="mx-auto mb-1.5 h-5 w-5 text-amber-200" aria-hidden="true" />
                <p className="text-sm font-semibold text-white">Kontrolli i player-it është i çaktivizuar</p>
                <p className="mt-1 text-xs text-white/55">Host-i mund t'u japë të gjithë pjesëmarrësve kontroll të plotë të BingeAPI.</p>
              </div>
            </div>
          ) : null}

          {streamError ? (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center" role="alert" data-testid="party-error">
              <TriangleAlert className="h-9 w-9 text-red-300" aria-hidden="true" />
              <p className="text-base font-semibold">BingeAPI nuk e gjeti stream-in</p>
              <p className="max-w-sm text-sm text-white/60">{streamError}</p>
              <button type="button" data-testid="party-retry" onClick={retryPlayer} className="mt-1 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Provo përsëri
              </button>
            </div>
          ) : null}



        </div>

        {connectionError ? <p role="status" className="mx-5 pb-2 text-xs text-amber-200/80">{connectionError}</p> : null}
        <div className="hidden shrink-0 items-center justify-between gap-3 px-5 pb-3 text-[11px] text-white/35 md:flex">
          <span>{isHost ? "You are the playback host." : "Playback is shared with the room."}</span>
          <span className="text-right">Playback commands and chat are shared between devices.</span>
        </div>
      </div>

      <aside className="flex min-h-0 flex-1 flex-col border-t border-white/[0.07] bg-[#080b12] lg:h-full lg:flex-none lg:w-[360px] lg:border-l lg:border-t-0 xl:w-[400px]">
        <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4 text-fuchsia-300" aria-hidden="true" /> Live chat</h2>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-200/85" data-testid="party-participant-count"><Users className="h-3.5 w-3.5" aria-hidden="true" /> {participantsCount} në room</span>
            <span className="text-[10px] text-white/30">{messages.length} mesazhe</span>
          </div>
        </div>

        <div ref={chatListRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-2" data-testid="party-chat-messages" aria-live="polite">
          <p className="rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2 text-center text-[11px] leading-relaxed text-white/40">
            {isHost ? "Ti je host-i." : "Po ndjek playback-un e host-it."}
          </p>
          {messages.map((message) => {
            if (message.system) {
              return (
                <div key={message.id} data-testid="party-system-message" className="flex justify-center px-2 py-1">
                  <p className="rounded-full border border-white/[0.06] bg-white/[0.035] px-3 py-1.5 text-center text-[11px] text-white/45">
                    {message.text}
                    <span className="ml-2 text-[10px] text-white/25">{chatTime(message.time)}</span>
                  </p>
                </div>
              );
            }
            const own = message.name === name;
            return (
              <div key={message.id} data-testid="party-chat-message" className={cn("flex items-end gap-2", own ? "justify-end" : "justify-start")}>
                {!own ? <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/20 text-[10px] font-bold uppercase text-fuchsia-200">{message.name.slice(0, 2)}</span> : null}
                <div className={cn("max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm", own ? "rounded-br-md bg-amber-400 text-black" : "rounded-bl-md border border-white/[0.07] bg-white/[0.055] text-white/90")}>
                  <p className={cn("mb-0.5 flex items-center gap-2 text-[10px] font-semibold", own ? "text-black/60" : "text-fuchsia-200/80")}>
                    <span>{message.name}</span><span className={own ? "font-normal text-black/45" : "font-normal text-white/35"}>{chatTime(message.time)}</span>
                  </p>
                  <p className="break-words">{message.text}</p>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={(event) => void sendMessage(event)} className="shrink-0 border-t border-white/[0.06] p-3">
          <div className="flex items-center gap-2">
            <input type="text" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onChatKeyDown} placeholder="Shkruaj një mesazh…" maxLength={400} autoComplete="off" aria-label="Chat message" data-testid="party-chat-input" style={{ fontSize: "16px" }} className="h-11 min-w-0 flex-1 touch-manipulation rounded-full border border-white/10 bg-white/[0.06] px-4 text-base text-white placeholder-white/30 outline-none transition focus:border-fuchsia-300/50 focus:bg-white/[0.08]" />
            <button type="submit" data-testid="party-chat-send" aria-label="Send message" disabled={!text.trim() || sending} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400 text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/30">Mesazhet ruhen në server dhe shfaqen për të gjithë pjesëmarrësit.</p>
        </form>
      </aside>

      <div
        ref={chatNotificationRef}
        popover="manual"
        hidden={!incomingNotification}
        data-testid="party-chat-notification"
        role="status"
        aria-live="polite"
        className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+14px)] z-[1000] m-0 mx-auto w-[min(92vw,440px)] rounded-2xl border border-white/15 bg-[#11151f]/[0.97] p-4 text-white shadow-[0_18px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        {incomingNotification ? (
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/15 text-sm font-bold uppercase text-fuchsia-200">
              {incomingNotification.name.slice(0, 2)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fuchsia-200/80">
                Mesazh i ri · {incomingNotification.name}
              </p>
              <p className="mt-1 break-words text-sm leading-relaxed text-white">
                {incomingNotification.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIncomingNotification(null)}
              aria-label="Mbyll njoftimin"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/45 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  ArrowLeft, Check, Clock, Copy, Crown, Link2, Loader2, Maximize, MessageCircle,
  Pause, Play, Radio, RotateCcw, Send, TriangleAlert, Users, Volume2, VolumeX,
} from "lucide-react";
import { useSettings, useUi } from "@/components/AppProviders";
import { cn, detailHref, formatClock, tmdbImage } from "@/lib/format";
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

function uniqueMessages(current: PartyChatMessage[], incoming: PartyChatMessage): PartyChatMessage[] {
  if (current.some((message) => message.id === incoming.id)) return current;
  return [...current, incoming].slice(-120);
}

export function PartyRoom({ code: rawCode }: { code: string }) {
  const code = normalizePartyCode(rawCode);
  const valid = validCode(code);
  const { toast } = useUi();
  const { settings } = useSettings();

  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const cursorRef = useRef("0-0");
  const activeRef = useRef(true);
  const isHostRef = useRef(false);
  const hostTokenRef = useRef("");
  const readyRef = useRef(false);
  const playerReadyRef = useRef(false);
  const pendingCommandsRef = useRef<Array<{ command: string; value?: number }>>([]);
  const playbackUnlockedRef = useRef(false);
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const lastSyncSentRef = useRef(0);
  const pendingSyncRef = useRef<PartyPlaybackState | null>(null);
  const lastDriftFixRef = useRef(0);

  const [party, setParty] = useState<PartyRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [roomError, setRoomError] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [connected, setConnected] = useState(false);

  const [isHost, setIsHost] = useState(false);
  const [name, setName] = useState("Guest");
  const [messages, setMessages] = useState<PartyChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const chatListRef = useRef<HTMLDivElement>(null);

  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [streamError, setStreamError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  isHostRef.current = isHost;

  const displayCode = formatPartyCode(code);
  const posterUrl = tmdbImage(party?.poster_path, "w342");
  const titleHref = useMemo(() => {
    if (!party?.id) return null;
    return detailHref({ id: party.id, media_type: "movie", title: party.title });
  }, [party]);

  const playerUrl = useMemo(() => {
    if (!party?.id) return "";
    const url = new URL(buildBingeApiUrl({
      mediaType: "movie",
      id: party.id,
      subtitleLanguage: settings.subtitleLanguage,
    }));
    url.searchParams.set("autoplay", "0");
    url.searchParams.set("autonext", "0");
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

  const sendPlayback = useCallback(async (paused: boolean, time: number) => {
    if (!isHostRef.current || !hostTokenRef.current) return;
    const safeTime = Math.max(0, Number.isFinite(time) ? time : 0);
    lastSyncSentRef.current = Date.now();
    try {
      const response = await fetch("/api/party/" + code + "/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-party-host-token": hostTokenRef.current,
        },
        body: JSON.stringify({ kind: "sync", paused, time: safeTime }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Playback state was rejected by the room server.");
      setConnectionError("");
    } catch {
      setConnectionError("Lidhja me room-in u ndërpre. Po provojmë përsëri.");
    }
  }, [code]);

  const applyRemoteSync = useCallback((state: PartyPlaybackState) => {
    if (isHostRef.current) return;
    if (!readyRef.current) {
      pendingSyncRef.current = state;
      return;
    }
    const elapsed = state.paused ? 0 : Math.max(0, (Date.now() - state.ts) / 1000);
    const target = Math.max(0, state.time + elapsed);
    const drift = Math.abs(timeRef.current - target);
    if (drift > 1.25) {
      sendPlayerCommand("seek", target);
      timeRef.current = target;
      setCurrentTime(target);
    }
    if (state.paused) {
      sendPlayerCommand("pause");
      setPlaying(false);
    } else if (playbackUnlockedRef.current) {
      sendPlayerCommand("play");
      setPlaying(true);
      setStarted(true);
    } else {
      // Browsers block audible/autoplay media until the guest taps Play once.
      pendingSyncRef.current = state;
      setPlaying(false);
    }
    lastDriftFixRef.current = Date.now();
    pendingSyncRef.current = state;
  }, [sendPlayerCommand]);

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
        const response = await fetch("/api/party/" + code, { cache: "no-store" });
        const data = await response.json() as {
          error?: string;
          room?: PartyRecord;
          playback?: PartyPlaybackState | null;
          latestEventId?: string;
          messages?: PartyChatMessage[];
        };
        if (!response.ok || !data.room) throw new Error(data.error || "Ky room nuk ekziston ose ka skaduar.");

        let token = "";
        let storedName = "Guest";
        try {
          token = window.localStorage.getItem(PARTY_HOST_TOKEN_KEY_PREFIX + code) || "";
          storedName = window.localStorage.getItem(PARTY_NAME_KEY) || "Guest";
        } catch {
          /* local storage may be disabled */
        }

        if (!live) return;
        hostTokenRef.current = token;
        isHostRef.current = Boolean(token);
        setIsHost(Boolean(token));
        setName(storedName.trim().slice(0, 24) || "Guest");
        setParty(data.room);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        cursorRef.current = data.latestEventId || "0-0";
        if (data.playback) pendingSyncRef.current = data.playback;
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
    if (!hydrated || !party) return;
    activeRef.current = true;

    const processEvent = (event: PartyStreamEvent) => {
      if (event.payload.kind === "chat") {
        const message = event.payload.message;
        setMessages((current) => uniqueMessages(current, message));
      } else if (event.payload.kind === "sync" && !isHostRef.current) {
        applyRemoteSync(event.payload);
      }
    };

    const poll = async () => {
      while (activeRef.current) {
        try {
          const response = await fetch(
            "/api/party/" + code + "/events?after=" + encodeURIComponent(cursorRef.current),
            { cache: "no-store" }
          );
          const data = await response.json() as { error?: string; events?: PartyStreamEvent[] };
          if (!response.ok) throw new Error(data.error || "Room connection failed.");
          const events = Array.isArray(data.events) ? data.events : [];
          for (const event of events) {
            if (!activeRef.current) return;
            processEvent(event);
            cursorRef.current = event.id;
          }
          setConnected(true);
          setConnectionError("");
        } catch (error) {
          setConnected(false);
          setConnectionError(error instanceof Error ? error.message : "Lidhja me room-in u ndërpre.");
          await new Promise((resolve) => window.setTimeout(resolve, 1400));
        }
      }
    };

    void poll();
    return () => { activeRef.current = false; };
  }, [code, hydrated, party, applyRemoteSync]);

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
      if (payload.event === "play") {
        readyRef.current = true;
        setReady(true);
        setStarted(true);
        setPlaying(true);
        setBuffering(false);
        if (isHostRef.current) void sendPlayback(false, timeRef.current);
      } else if (payload.event === "pause") {
        setPlaying(false);
        setBuffering(false);
        if (isHostRef.current) void sendPlayback(true, timeRef.current);
      } else if (payload.event === "time") {
        if (Number.isFinite(numericInfo) && numericInfo >= 0) {
          timeRef.current = numericInfo;
          setCurrentTime(numericInfo);
          readyRef.current = true;
          setReady(true);
          setBuffering(false);
          if (!isHostRef.current && pendingSyncRef.current && Date.now() - lastDriftFixRef.current > 2500) {
            applyRemoteSync(pendingSyncRef.current);
          } else if (isHostRef.current && playing && Date.now() - lastSyncSentRef.current >= 2800) {
            void sendPlayback(false, numericInfo);
          }
        }
      } else if (payload.event === "duration") {
        if (Number.isFinite(numericInfo) && numericInfo > 0) {
          durationRef.current = numericInfo;
          setDuration(numericInfo);
          readyRef.current = true;
          setReady(true);
          setBuffering(false);
          if (pendingSyncRef.current && !isHostRef.current) applyRemoteSync(pendingSyncRef.current);
        }
      } else if (payload.event === "seek") {
        if (Number.isFinite(numericInfo) && numericInfo >= 0) {
          timeRef.current = numericInfo;
          setCurrentTime(numericInfo);
          if (isHostRef.current) void sendPlayback(playing ? false : true, numericInfo);
        }
      } else if (payload.event === "ended") {
        setPlaying(false);
        if (isHostRef.current) void sendPlayback(true, durationRef.current);
      } else if (payload.event === "buffering") {
        setBuffering(Boolean(payload.info));
      } else if (payload.event === "error") {
        setBuffering(false);
        setStreamError(String(payload.info || "BingeAPI nuk gjeti një stream të disponueshëm për këtë film."));
      } else if (payload.event === "mute") {
        setMuted(true);
      } else if (payload.event === "unmute") {
        setMuted(false);
      }
    };

    window.addEventListener("message", onPlayerMessage);
    return () => window.removeEventListener("message", onPlayerMessage);
  }, [applyRemoteSync, playing, sendPlayback]);

  useEffect(() => {
    if (!isHost || !started || !playing) return;
    const timer = window.setInterval(() => {
      void sendPlayback(false, timeRef.current);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isHost, started, playing, sendPlayback]);

  useEffect(() => {
    const onFullscreenChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = oldOverflow; };
  }, []);

  useEffect(() => {
    const element = chatListRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages]);

  const sendMessage = async (event?: FormEvent) => {
    event?.preventDefault();
    const messageText = text.trim().slice(0, 400);
    if (!messageText || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/party/" + code + "/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "chat", name: name.trim() || "Guest", text: messageText }),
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

  const startPlayback = () => {
    playbackUnlockedRef.current = true;
    const pending = pendingSyncRef.current;
    if (!isHost && pending) {
      const target = pending.paused ? pending.time : pending.time + Math.max(0, (Date.now() - pending.ts) / 1000);
      if (Math.abs(timeRef.current - target) > 1.25) sendPlayerCommand("seek", target);
      pendingSyncRef.current = null;
      setStarted(true);
      if (pending.paused) {
        sendPlayerCommand("pause");
        setPlaying(false);
        return;
      }
    }
    sendPlayerCommand("play");
    setStarted(true);
    if (isHost) void sendPlayback(false, timeRef.current);
  };

  const togglePlay = () => {
    if (!isHost) return;
    if (playing) {
      sendPlayerCommand("pause");
      void sendPlayback(true, timeRef.current);
    } else {
      sendPlayerCommand("play");
      void sendPlayback(false, timeRef.current);
    }
  };

  const toggleMute = () => {
    sendPlayerCommand(muted ? "unmute" : "mute");
    setMuted(!muted);
  };

  const handleSeek = (value: number) => {
    if (!isHost) return;
    const safe = Math.max(0, Math.min(duration || value, value));
    sendPlayerCommand("seek", safe);
    timeRef.current = safe;
    setCurrentTime(safe);
    void sendPlayback(playing ? false : true, safe);
  };

  const toggleFullscreen = () => {
    sendPlayerCommand(fullscreen ? "exitfullscreen" : "fullscreen");
    if (!document.fullscreenElement && rootRef.current?.requestFullscreen) {
      void rootRef.current.requestFullscreen().catch(() => undefined);
    } else if (document.fullscreenElement) {
      void document.exitFullscreen();
    }
  };

  const retryPlayer = () => {
    readyRef.current = false;
    setReady(false);
    setStreamError("");
    setBuffering(true);
    setRetryKey((value) => value + 1);
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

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

  const poster = party ? tmdbImage(party.poster_path, "w342") : null;

  return (
    <div ref={rootRef} className="flex h-dvh w-full flex-col overflow-hidden bg-[#05060b] text-white lg:flex-row" data-testid="party-room">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 px-3 py-3 md:px-5">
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

        <div className="relative mx-3 mb-3 min-h-[180px] flex-1 overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_20px_70px_rgba(0,0,0,0.55)] md:mx-5" data-testid="party-stage">
          {party ? (
            <iframe
              ref={iframeRef}
              key={playerUrl + ":" + retryKey}
              src={playerUrl}
              title={"BingeAPI player: " + party.title}
              data-testid="party-bingeapi-frame"
              className="absolute inset-0 h-full w-full border-0 bg-black"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="no-referrer"
              loading="eager"
              onLoad={() => {
                // The iframe document is visible now; commands are queued until BingeAPI emits its first event.
                setReady(true);
                setBuffering(false);
              }}
            />
          ) : null}

          {!ready && !streamError ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/35">
              <div className="flex flex-col items-center gap-3 text-center">
                <Loader2 className="h-9 w-9 animate-spin text-white/80" aria-hidden="true" />
                <p className="text-sm text-white/65">{hydrated ? "Po lidhemi me BingeAPI…" : "Po hapim room-in…"}</p>
              </div>
            </div>
          ) : null}

          {!started && ready && !streamError ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/55 p-5 text-center backdrop-blur-[1px]">
              <button type="button" onClick={startPlayback} aria-label="Start watching together" data-testid="party-play" className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-black shadow-[0_16px_50px_rgba(0,0,0,0.5)] transition hover:scale-105 hover:bg-white/90">
                <Play className="ml-1 h-9 w-9 fill-black" aria-hidden="true" />
              </button>
              <div>
                <p className="text-lg font-semibold">{isHost ? "Start watching together" : "Connect to the host’s playback"}</p>
                <p className="mt-1 text-xs text-white/55">{isHost ? "You control play, pause and seek. Everyone else follows." : "Tap once to allow synced playback on this device."}</p>
                <p className="mt-1 text-[11px] text-white/35">Video runs through the official BingeAPI player.</p>
              </div>
            </div>
          ) : null}

          {buffering && ready && !streamError ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden="true">
              <Loader2 className="h-10 w-10 animate-spin text-white/85" />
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

          <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/80 backdrop-blur-xl">
              <span className={cn("h-1.5 w-1.5 rounded-full", playing ? "bg-red-400" : "bg-white/40")} /> BingeAPI Watch Party
            </span>
          </div>

          {started && !streamError ? (
            <div className="absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-black/95 via-black/65 to-transparent px-4 pb-3 pt-14">
              <input type="range" aria-label="Seek video" data-testid="party-seek" min={0} max={duration > 0 ? duration : 0} step={1} value={Math.min(currentTime, duration || 0)} onChange={(event) => handleSeek(Number(event.target.value))} disabled={!isHost || !duration} className="v3-range mb-2.5 block w-full disabled:opacity-45" style={{ "--v3-progress": progressPct + "%" } as CSSProperties} />
              <div className="flex items-center gap-2.5">
                <button type="button" onClick={togglePlay} data-testid="party-play-toggle" aria-label={playing ? "Pause" : "Play"} disabled={!isHost} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition hover:bg-white/90 disabled:opacity-45">
                  {playing ? <Pause className="h-5 w-5 fill-black" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5 fill-black" aria-hidden="true" />}
                </button>
                <button type="button" onClick={toggleMute} data-testid="party-mute" aria-label={muted ? "Unmute video" : "Mute video"} aria-pressed={muted} className={cn("flex h-9 w-9 items-center justify-center rounded-full border transition", muted ? "border-amber-300/40 bg-amber-400/20 text-amber-200" : "border-white/12 bg-white/[0.06] text-white")}>
                  {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                </button>
                <span className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-white/80">
                  <Clock className="h-3.5 w-3.5 text-white/45" aria-hidden="true" />
                  {formatClock(currentTime)} <span className="text-white/35">/</span> {formatClock(duration)}
                </span>
                <span className="flex-1" />
                <button type="button" onClick={toggleFullscreen} data-testid="party-fullscreen" aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white transition hover:bg-white/12">
                  <Maximize className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {connectionError ? <p role="status" className="mx-5 pb-2 text-xs text-amber-200/80">{connectionError}</p> : null}
        <div className="hidden shrink-0 items-center justify-between gap-3 px-5 pb-3 text-[11px] text-white/35 md:flex">
          <span>{isHost ? "You are the playback host." : "Playback follows the room host."}</span>
          <span className="text-right">Playback commands and chat are shared between devices.</span>
        </div>
      </div>

      <aside className="flex h-[44vh] shrink-0 flex-col border-t border-white/[0.07] bg-[#080b12] lg:h-full lg:w-[360px] lg:border-l lg:border-t-0 xl:w-[400px]">
        <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.06] px-4 py-3">
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={poster} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10" />
          ) : (
            <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-white/40 ring-1 ring-white/10"><Users className="h-5 w-5" aria-hidden="true" /></span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">Room code</p>
            <p className="v3-display mt-0.5 truncate text-xl font-extrabold tracking-[0.16em] text-amber-200" data-testid="party-code-big">{displayCode}</p>
            <p className="truncate text-[10px] text-white/35">{party?.title || ""}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <button type="button" onClick={copyInvite} data-testid="party-copy-code" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white">
              {copied ? <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
              {copied ? "Copied" : "Copy code"}
            </button>
            {titleHref ? <Link href={titleHref} className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white">View film</Link> : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4 text-fuchsia-300" aria-hidden="true" /> Live chat</h2>
          <span className="text-[11px] text-white/35">{messages.length} messages</span>
        </div>

        <div ref={chatListRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-2" data-testid="party-chat-messages" aria-live="polite">
          <p className="rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2 text-center text-[11px] leading-relaxed text-white/40">
            Je në room-in <span className="font-mono font-semibold text-amber-200/90">{displayCode}</span>. {isHost ? "Ti je host-i." : "Po ndjek playback-un e host-it."}
          </p>
          {messages.map((message) => {
            const own = message.name === (name.trim() || "Guest");
            return (
              <div key={message.id} data-testid="party-chat-message" className={cn("flex items-end gap-2", own ? "justify-end" : "justify-start")}>
                {!own ? <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/20 text-[10px] font-bold uppercase text-fuchsia-200">{message.name.slice(0, 2)}</span> : null}
                <div className={cn("max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm", own ? "rounded-br-md bg-amber-400 text-black" : "rounded-bl-md border border-white/[0.07] bg-white/[0.055] text-white/90")}>
                  <p className={cn("mb-0.5 flex items-center gap-2 text-[10px] font-semibold", own ? "text-black/60" : "text-fuchsia-200/80")}>
                    <span>{own ? "Ti" : message.name}</span><span className={own ? "font-normal text-black/45" : "font-normal text-white/35"}>{chatTime(message.time)}</span>
                  </p>
                  <p className="break-words">{message.text}</p>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={(event) => void sendMessage(event)} className="shrink-0 border-t border-white/[0.06] p-3">
          <div className="mb-2 flex items-center gap-2">
            <label htmlFor="party-chat-name" className="shrink-0 text-[11px] font-medium text-white/40">Emri</label>
            <input id="party-chat-name" type="text" value={name} onChange={(event) => {
              const next = event.target.value.slice(0, 24);
              setName(next);
              try { window.localStorage.setItem(PARTY_NAME_KEY, next); } catch { /* ignore */ }
            }} maxLength={24} autoComplete="nickname" data-testid="party-name-input" className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs text-white outline-none transition focus:border-fuchsia-300/50" />
          </div>
          <div className="flex items-center gap-2">
            <input type="text" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onChatKeyDown} placeholder="Shkruaj një mesazh…" maxLength={400} autoComplete="off" aria-label="Chat message" data-testid="party-chat-input" className="h-11 min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.06] px-4 text-sm text-white placeholder-white/30 outline-none transition focus:border-fuchsia-300/50 focus:bg-white/[0.08]" />
            <button type="submit" data-testid="party-chat-send" aria-label="Send message" disabled={!text.trim() || sending} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400 text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/30">Mesazhet ruhen në server dhe shfaqen për të gjithë pjesëmarrësit.</p>
        </form>
      </aside>
    </div>
  );
}

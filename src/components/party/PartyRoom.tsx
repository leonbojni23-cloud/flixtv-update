"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Loader2,
  Maximize,
  MessageCircle,
  Minimize,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Send,
  TriangleAlert,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useUi } from "@/components/AppProviders";
import { cn, detailHref, formatClock, tmdbImage } from "@/lib/format";
import {
  PARTY_NAME_KEY,
  findParty,
  formatPartyCode,
  loadPartyChat,
  makeMessageId,
  normalizePartyCode,
  savePartyChat,
  type PartyChatMessage,
  type PartyRecord,
} from "@/lib/parties";
import { getSources } from "@/lib/streams";
import type { MediaType } from "@/lib/types";

type ChannelMessage =
  | { type: "hello"; name: string }
  | { type: "chat"; message: PartyChatMessage }
  | { type: "sync"; paused: boolean; time: number; ts: number; by: string };

interface SyncPayload {
  paused: boolean;
  time: number;
  ts: number;
}

const DEMO_SOURCE = getSources({ mediaType: "movie", id: 1, ultra4k: false })[0];

function chatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function validCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function PartyRoom({ code: rawCode }: { code: string }) {
  const code = normalizePartyCode(rawCode);
  const valid = validCode(code);
  const { toast } = useUi();

  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [party, setParty] = useState<PartyRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const [isHost, setIsHost] = useState(true);
  const isHostRef = useRef(true);
  isHostRef.current = isHost;

  const [name, setName] = useState("Guest");
  const nameRef = useRef(name);
  nameRef.current = name;

  const [messages, setMessages] = useState<PartyChatMessage[]>([]);
  const [chatHydrated, setChatHydrated] = useState(false);
  const [text, setText] = useState("");
  const chatListRef = useRef<HTMLDivElement>(null);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const pendingSyncRef = useRef<SyncPayload | null>(null);
  const lastDriftFixRef = useRef(0);

  /* ---------------------------------------------------------------- */
  /* Hydrate party + chat + name                                       */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!valid) {
      setHydrated(true);
      return;
    }
    setParty(findParty(code));
    setMessages(loadPartyChat(code));
    setChatHydrated(true);
    try {
      const storedName = window.localStorage.getItem(PARTY_NAME_KEY);
      if (storedName && storedName.trim()) setName(storedName.trim().slice(0, 24));
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, [code, valid]);

  useEffect(() => {
    if (!chatHydrated || !valid) return;
    savePartyChat(code, messages);
  }, [messages, code, chatHydrated, valid]);

  /* Auto-scroll chat to the newest message */
  useEffect(() => {
    const el = chatListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  /* ---------------------------------------------------------------- */
  /* BroadcastChannel: chat + host sync                                */
  /* ---------------------------------------------------------------- */

  const broadcastSync = useCallback(() => {
    const v = videoRef.current;
    const ch = channelRef.current;
    if (!v || !ch || !isHostRef.current) return;
    try {
      ch.postMessage({
        type: "sync",
        paused: v.paused,
        time: v.currentTime,
        ts: Date.now(),
        by: nameRef.current,
      } satisfies ChannelMessage);
    } catch {
      /* channel closed */
    }
  }, []);

  const applyRemoteSync = useCallback((payload: SyncPayload) => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused && Number.isFinite(v.duration) && v.duration > 0) {
      // Already playing — handled by drift correction on timeupdate.
    }
    if (v.readyState < 1) {
      pendingSyncRef.current = payload;
      return;
    }
    const drift = payload.paused ? 0 : (Date.now() - payload.ts) / 1000;
    const target = Math.max(0, payload.time + drift);
    lastDriftFixRef.current = Date.now();
    pendingSyncRef.current = payload;

    const seekIfNeeded = () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : Infinity;
      const clamped = Math.min(target, Math.max(0, dur - 0.25));
      if (Math.abs(v.currentTime - clamped) > 0.7) {
        try {
          v.currentTime = clamped;
        } catch {
          /* not seekable yet */
        }
      }
    };

    if (payload.paused) {
      if (!v.paused) v.pause();
      seekIfNeeded();
    } else {
      seekIfNeeded();
      if (v.paused) {
        const p = v.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            // Browsers may block unmuted autoplay from remote events.
            v.muted = true;
            setMuted(true);
            v.play().catch(() => {
              /* ignore */
            });
          });
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!valid || typeof BroadcastChannel === "undefined") return;
    let ch: BroadcastChannel;
    try {
      ch = new BroadcastChannel(`bf-party-${code}`);
    } catch {
      return;
    }
    channelRef.current = ch;

    ch.onmessage = (event: MessageEvent<ChannelMessage>) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "chat" && data.message && typeof data.message.text === "string") {
        const incoming = data.message;
        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming].slice(-120)));
      } else if (data.type === "sync" && !isHostRef.current) {
        applyRemoteSync({ paused: Boolean(data.paused), time: Number(data.time) || 0, ts: Number(data.ts) || Date.now() });
      } else if (data.type === "hello" && isHostRef.current) {
        broadcastSync();
      }
    };

    try {
      ch.postMessage({ type: "hello", name: nameRef.current } satisfies ChannelMessage);
    } catch {
      /* ignore */
    }

    return () => {
      try {
        ch.close();
      } catch {
        /* ignore */
      }
      channelRef.current = null;
    };
  }, [code, valid, applyRemoteSync, broadcastSync]);

  /* ---------------------------------------------------------------- */
  /* Video source loading (HLS via hls.js, fallback to native)         */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!valid) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let hls: { destroy: () => void } | null = null;
    setStreamError(null);
    setReady(false);
    setBuffering(true);
    setCurrentTime(0);
    setDuration(0);

    const flushPendingSync = () => {
      const pending = pendingSyncRef.current;
      if (!pending) return;
      pendingSyncRef.current = null;
      applyRemoteSync(pending);
    };

    async function load() {
      const v = videoRef.current;
      if (!v) return;
      try {
        let HlsCtor: typeof import("hls.js").default | null = null;
        try {
          const mod = await import("hls.js");
          HlsCtor = mod.default;
        } catch {
          HlsCtor = null;
        }
        if (cancelled) return;

        if (DEMO_SOURCE.kind === "hls" && HlsCtor && HlsCtor.isSupported()) {
          const instance = new HlsCtor({
            enableWorker: true,
            lowLatencyMode: false,
            maxBufferLength: 30,
            backBufferLength: 60,
          });
          hls = instance;
          instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
            if (cancelled) return;
            setReady(true);
            flushPendingSync();
          });
          instance.on(HlsCtor.Events.ERROR, (_evt, data) => {
            if (cancelled) return;
            if (data.fatal) {
              setBuffering(false);
              setStreamError("The demo stream could not be loaded. Check your connection and try again.");
            }
          });
          instance.loadSource(DEMO_SOURCE.url);
          instance.attachMedia(v);
        } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
          v.src = DEMO_SOURCE.url;
          setReady(true);
          flushPendingSync();
        } else {
          setBuffering(false);
          setStreamError("HLS playback is not supported in this browser. Try Chrome, Edge, Firefox or Safari.");
        }
      } catch {
        if (!cancelled) {
          setBuffering(false);
          setStreamError("The demo player failed to initialize. Please try again.");
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      if (hls) {
        try {
          hls.destroy();
        } catch {
          /* ignore */
        }
      }
    };
  }, [reloadKey, valid, applyRemoteSync]);

  /* Fullscreen state listener */
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Playback controls                                                 */
  /* ---------------------------------------------------------------- */

  const startPlayback = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    setStarted(true);
    const p = v.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        v.muted = true;
        setMuted(true);
        v.play().catch(() => {
          setStarted(false);
        });
      });
    }
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!started) {
      startPlayback();
      return;
    }
    if (v.paused) {
      v.play().catch(() => {
        /* ignore */
      });
    } else {
      v.pause();
    }
  }, [started, startPlayback]);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const next = !v.muted;
    v.muted = next;
    if (!next && v.volume === 0) v.volume = 1;
    setMuted(next);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else if (typeof el.requestFullscreen === "function") {
        void el.requestFullscreen().catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleSeek = (value: number) => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.currentTime = value;
      setCurrentTime(value);
    } catch {
      /* ignore */
    }
  };

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (v && Number.isFinite(v.duration)) setDuration(v.duration);
    setReady(true);
    const pending = pendingSyncRef.current;
    if (pending) {
      pendingSyncRef.current = null;
      applyRemoteSync(pending);
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration);
    // Guests: gently re-align to the host's last timestamp if playback drifted > 1.2s.
    if (isHostRef.current || v.paused) return;
    const now = Date.now();
    if (now - lastDriftFixRef.current > 2500) {
      const pending = pendingSyncRef.current;
      if (pending && !pending.paused) {
        lastDriftFixRef.current = now;
        const expected = pending.time + (now - pending.ts) / 1000;
        if (Number.isFinite(v.duration) && expected > 0 && expected < v.duration - 1 && Math.abs(v.currentTime - expected) > 1.2) {
          try {
            v.currentTime = expected;
          } catch {
            /* ignore */
          }
        }
      }
    }
  };

  const toggleHost = () => {
    const next = !isHost;
    isHostRef.current = next;
    setIsHost(next);
    if (next) {
      broadcastSync();
      toast("You're now controlling playback for the room.", "success");
    } else {
      pendingSyncRef.current = null;
      toast("Following the host's playback.", "info");
    }
  };

  /* ---------------------------------------------------------------- */
  /* Chat + invite helpers                                             */
  /* ---------------------------------------------------------------- */

  const sendMessage = (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim().slice(0, 400);
    if (!trimmed) return;
    const msg: PartyChatMessage = {
      id: makeMessageId(),
      name: name.trim().slice(0, 24) || "Guest",
      text: trimmed,
      time: Date.now(),
    };
    setMessages((prev) => [...prev, msg].slice(-120));
    setText("");
    try {
      channelRef.current?.postMessage({ type: "chat", message: msg } satisfies ChannelMessage);
    } catch {
      /* channel unavailable — message still shows locally */
    }
  };

  const onChatKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const copyText = async (value: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const copyInvite = async () => {
    const link = `${window.location.origin}/party/${code}`;
    await copyText(link);
    setCopiedInvite(true);
    toast("Invite link copied — share it to bring friends in.", "success");
    window.setTimeout(() => setCopiedInvite(false), 2200);
  };

  const copyCode = async () => {
    await copyText(code);
    setCopiedCode(true);
    toast("Room code copied.", "success");
    window.setTimeout(() => setCopiedCode(false), 2200);
  };

  const displayCode = formatPartyCode(code);
  const partyTitle = party?.title && party.title !== "Watch Party" ? party.title : null;
  const posterUrl = tmdbImage(party?.poster_path, "w342");
  const titleHref = useMemo(() => {
    if (!party?.media_type || !party?.id) return null;
    return detailHref({
      id: party.id,
      media_type: party.media_type as MediaType,
      title: party.title,
    });
  }, [party]);

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  /* ---------------------------------------------------------------- */
  /* Invalid / missing code                                            */
  /* ---------------------------------------------------------------- */

  if (!valid) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#05060b] px-4 text-white" data-testid="party-invalid">
        <div className="v3-glass v3-pop-up w-full max-w-md rounded-3xl p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-400/15 text-red-300">
            <TriangleAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="v3-display mt-4 text-2xl font-extrabold tracking-tight">Invalid party code</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">
            {rawCode ? (
              <>
                &ldquo;{rawCode}&rdquo; isn&apos;t a valid room code. Party codes have 6 letters or numbers (for
                example <span className="font-mono text-amber-200">ABC123</span>).
              </>
            ) : (
              "This room link is missing a party code."
            )}
          </p>
          <Link
            href="/parties"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to watch parties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="flex h-dvh w-full flex-col overflow-hidden bg-[#05060b] text-white lg:flex-row" data-testid="party-room">
      {/* ----------------------------- Stage ----------------------------- */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 px-3 py-3 md:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/parties"
              aria-label="Leave party"
              title="Leave party"
              data-testid="party-leave"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white transition hover:bg-white/12"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate text-sm font-semibold md:text-base" data-testid="party-title">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/20 text-fuchsia-300">
                  <Users className="h-3 w-3" aria-hidden="true" />
                </span>
                <span className="truncate">{partyTitle || "Watch Party"}</span>
              </p>
              <p className="truncate text-[11px] text-white/45">
                Room{" "}
                <span className="font-mono font-semibold tracking-widest text-amber-200" data-testid="party-code">
                  {displayCode}
                </span>
                {party?.host ? ` · Hosted by ${party.host}` : ""}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={copyInvite}
              data-testid="party-copy-invite"
              className="flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/85 transition hover:bg-white/12 hover:text-white"
            >
              {copiedInvite ? (
                <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : (
                <Link2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{copiedInvite ? "Copied!" : "Copy invite"}</span>
            </button>
            <button
              type="button"
              onClick={toggleHost}
              aria-pressed={isHost}
              data-testid="party-host-toggle"
              title={isHost ? "You control playback — click to follow instead" : "Following the host — click to take control"}
              className={cn(
                "flex h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition",
                isHost
                  ? "border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                  : "border-sky-300/35 bg-sky-400/10 text-sky-200 hover:bg-sky-400/20"
              )}
            >
              {isHost ? <Crown className="h-3.5 w-3.5" aria-hidden="true" /> : <Radio className="h-3.5 w-3.5" aria-hidden="true" />}
              {isHost ? "Host controls" : "Following host"}
            </button>
          </div>
        </header>

        {/* Video */}
        <div
          className="relative mx-3 mb-3 min-h-[180px] flex-1 overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_20px_70px_rgba(0,0,0,0.55)] md:mx-5"
          data-testid="party-stage"
        >
          <video
            ref={videoRef}
            data-testid="party-video"
            className="absolute inset-0 h-full w-full object-contain"
            playsInline
            muted={muted}
            poster={posterUrl || undefined}
            onLoadedMetadata={handleLoadedMetadata}
            onCanPlay={() => setReady(true)}
            onPlay={() => {
              setPlaying(true);
              setBuffering(false);
              broadcastSync();
            }}
            onPause={() => {
              setPlaying(false);
              broadcastSync();
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onTimeUpdate={handleTimeUpdate}
            onSeeked={broadcastSync}
            onEnded={() => {
              setPlaying(false);
              broadcastSync();
            }}
            onClick={() => {
              if (started) togglePlay();
            }}
          />

          {/* Stream error */}
          {streamError ? (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center" role="alert" data-testid="party-error">
              <TriangleAlert className="h-9 w-9 text-red-300" aria-hidden="true" />
              <p className="text-base font-semibold">Stream unavailable</p>
              <p className="max-w-sm text-sm text-white/60">{streamError}</p>
              <button
                type="button"
                data-testid="party-retry"
                onClick={() => setReloadKey((k) => k + 1)}
                className="mt-1 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry stream
              </button>
            </div>
          ) : null}

          {/* Big play overlay before starting */}
          {!started && !streamError ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/55 p-5 text-center backdrop-blur-[1px]">
              <button
                type="button"
                onClick={startPlayback}
                aria-label="Start watching together"
                data-testid="party-play"
                className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-black shadow-[0_16px_50px_rgba(0,0,0,0.5)] transition hover:scale-105 hover:bg-white/90"
              >
                <Play className="ml-1 h-9 w-9 fill-black" aria-hidden="true" />
              </button>
              <div>
                <p className="text-lg font-semibold">Start watching together</p>
                <p className="mt-1 text-xs text-white/55">
                  {isHost ? "Your play, pause and seek stay in sync for everyone in the room." : "Playback will follow the host automatically."}
                </p>
                <p className="mt-1 text-[11px] text-white/35">Starts muted so every guest can join instantly — unmute any time.</p>
              </div>
            </div>
          ) : null}

          {/* Buffering spinner */}
          {started && buffering && !streamError ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden="true">
              <Loader2 className="h-10 w-10 animate-spin text-white/85" />
            </div>
          ) : null}

          {/* Watermark */}
          <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/80 backdrop-blur-xl">
              <span className={cn("h-1.5 w-1.5 rounded-full", playing ? "bg-red-400" : "bg-white/40")} />
              Watch party
            </span>
            {currentTime > 0 || playing ? (
              <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70 backdrop-blur-xl sm:inline-flex">
                <Users className="h-3 w-3" aria-hidden="true" /> Sync on
              </span>
            ) : null}
          </div>

          {/* Controls */}
          {started && !streamError ? (
            <div className="absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-black/95 via-black/65 to-transparent px-4 pb-3 pt-14">
              <input
                type="range"
                aria-label="Seek video"
                data-testid="party-seek"
                min={0}
                max={duration > 0 ? duration : 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="v3-range mb-2.5 block w-full"
                style={{ "--v3-progress": `${progressPct}%` } as React.CSSProperties}
              />
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  data-testid="party-play-toggle"
                  aria-label={playing ? "Pause" : "Play"}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition hover:bg-white/90"
                >
                  {playing ? <Pause className="h-5 w-5 fill-black" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5 fill-black" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  data-testid="party-mute"
                  aria-label={muted ? "Unmute video" : "Mute video"}
                  aria-pressed={muted}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full border transition",
                    muted
                      ? "border-amber-300/40 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30"
                      : "border-white/12 bg-white/[0.06] text-white hover:bg-white/12"
                  )}
                >
                  {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                </button>
                <span className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-white/80">
                  <Clock className="h-3.5 w-3.5 text-white/45" aria-hidden="true" />
                  {formatClock(currentTime)} <span className="text-white/35">/</span> {formatClock(duration)}
                </span>
                {!ready && !buffering ? <span className="text-[11px] text-white/40">Loading stream…</span> : null}
                <span className="flex-1" />
                {muted ? <span className="hidden text-[11px] text-amber-200/80 sm:inline">Muted for sync — tap the speaker for sound</span> : null}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  data-testid="party-fullscreen"
                  aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white transition hover:bg-white/12"
                >
                  {fullscreen ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="hidden shrink-0 items-center justify-between gap-3 px-5 pb-3 text-[11px] text-white/35 md:flex">
          <span>Demo stream · Mux test stream (Big Buck Bunny). No copyrighted video is streamed.</span>
          <span className="text-right">
            {isHost ? "Your play, pause and seek actions are sent to guests." : "Playback follows the host — toggle to take control."}
          </span>
        </div>
      </div>

      {/* ----------------------------- Sidebar ---------------------------- */}
      <aside className="flex h-[44vh] shrink-0 flex-col border-t border-white/[0.07] bg-[#080b12] lg:h-full lg:w-[360px] lg:border-l lg:border-t-0 xl:w-[400px]">
        {/* Room strip */}
        <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.06] px-4 py-3">
          {posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={posterUrl} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10" />
          ) : (
            <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-white/40 ring-1 ring-white/10">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">Room code</p>
            <p className="v3-display mt-0.5 truncate text-xl font-extrabold tracking-[0.16em] text-amber-200" data-testid="party-code-big">
              {displayCode}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <button
              type="button"
              onClick={copyCode}
              data-testid="party-copy-code"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              {copiedCode ? <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
              {copiedCode ? "Copied" : "Copy code"}
            </button>
            {titleHref ? (
              <Link
                href={titleHref}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
              >
                View title
              </Link>
            ) : (
              <span className="text-center text-[10px] text-white/35">Demo stream</span>
            )}
          </div>
        </div>

        {/* Chat heading */}
        <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageCircle className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
            Live chat
          </h2>
          <span className="text-[11px] text-white/35">{hydrated ? `${messages.length} message${messages.length === 1 ? "" : "s"}` : "…"}</span>
        </div>

        {/* Messages */}
        <div
          ref={chatListRef}
          className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-2"
          data-testid="party-chat-messages"
          aria-live="polite"
        >
          <p className="rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2 text-center text-[11px] leading-relaxed text-white/40">
            You&apos;re in room <span className="font-mono font-semibold text-amber-200/90">{displayCode}</span>. Say hi —
            {isHost ? " you're hosting." : " playback follows the host."}
          </p>
          {messages.map((m) => {
            const own = m.name === (name.trim() || "Guest");
            return (
              <div key={m.id} data-testid="party-chat-message" className={cn("flex items-end gap-2", own ? "justify-end" : "justify-start")}>
                {!own ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-400/20 text-[10px] font-bold uppercase text-fuchsia-200">
                    {m.name.slice(0, 2)}
                  </span>
                ) : null}
                <div
                  className={cn(
                    "max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
                    own
                      ? "rounded-br-md bg-amber-400 text-black"
                      : "rounded-bl-md border border-white/[0.07] bg-white/[0.055] text-white/90"
                  )}
                >
                  <p className={cn("mb-0.5 flex items-center gap-2 text-[10px] font-semibold", own ? "text-black/60" : "text-fuchsia-200/80")}>
                    <span>{own ? "You" : m.name}</span>
                    <span className={own ? "font-normal text-black/45" : "font-normal text-white/35"}>{chatTime(m.time)}</span>
                  </p>
                  <p className="break-words">{m.text}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Composer */}
        <form onSubmit={sendMessage} className="shrink-0 border-t border-white/[0.06] p-3">
          <div className="mb-2 flex items-center gap-2">
            <label htmlFor="party-chat-name" className="shrink-0 text-[11px] font-medium text-white/40">
              Chatting as
            </label>
            <input
              id="party-chat-name"
              type="text"
              value={name}
              onChange={(e) => {
                const next = e.target.value.slice(0, 24);
                setName(next);
                try {
                  window.localStorage.setItem(PARTY_NAME_KEY, next);
                } catch {
                  /* ignore */
                }
              }}
              maxLength={24}
              autoComplete="nickname"
              data-testid="party-name-input"
              className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs text-white outline-none transition focus:border-fuchsia-300/50"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onChatKeyDown}
              placeholder="Say something…"
              maxLength={400}
              autoComplete="off"
              aria-label="Chat message"
              data-testid="party-chat-input"
              className="h-11 min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.06] px-4 text-sm text-white placeholder-white/30 outline-none transition focus:border-fuchsia-300/50 focus:bg-white/[0.08]"
            />
            <button
              type="submit"
              data-testid="party-chat-send"
              aria-label="Send message"
              disabled={!text.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400 text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/30">
            Demo sync: chat and playback sync work between open tabs or windows on this device via BroadcastChannel.
          </p>
        </form>
      </aside>
    </div>
  );
}

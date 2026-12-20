"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Captions,
  Check,
  ChevronRight,
  Clapperboard,
  Eye,
  Info,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Server,
  SkipForward,
  Sparkles,
  Star,
  TriangleAlert,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import type HlsType from "hls.js";
import {
  useLibrary,
  useSettings,
  useUi,
  watchedKey,
} from "@/components/AppProviders";
import { TrailerModal } from "@/components/ui/TrailerModal";
import { genreName, genreNames } from "@/lib/constants";
import {
  cn,
  detailHref,
  fallbackCertification,
  formatClock,
  formatDate,
  formatRuntime,
  itemYear,
  rating,
  tmdbImage,
  watchHref,
} from "@/lib/format";
import { DEMO_STREAM_NOTE, getSources, type StreamSource } from "@/lib/streams";
import type { CatalogItem, TitleDetail } from "@/lib/types";

interface WatchPlayerProps {
  detail: TitleDetail;
  initialSeason: number;
  initialEpisode: number;
  similar: CatalogItem[];
}

function findNextEpisode(
  detail: TitleDetail,
  seasonNumber: number,
  episodeNumber: number
): { season: number; episode: number } | null {
  if (detail.kind !== "tv") return null;
  const season = detail.seasons.find((s) => s.season_number === seasonNumber);
  if (season) {
    const idx = season.episodes.findIndex((ep) => ep.episode_number === episodeNumber);
    if (idx >= 0 && idx < season.episodes.length - 1) {
      return { season: seasonNumber, episode: season.episodes[idx + 1].episode_number };
    }
  }
  const later = detail.seasons
    .filter((s) => s.season_number > seasonNumber && s.episodes.length > 0)
    .sort((a, b) => a.season_number - b.season_number)[0];
  if (later) return { season: later.season_number, episode: later.episodes[0].episode_number };
  return null;
}

function seasonLabel(n: number): string {
  return n === 0 ? "Specials" : `Season ${n}`;
}

export function WatchPlayer({ detail, initialSeason, initialEpisode, similar }: WatchPlayerProps) {
  const isTv = detail.kind === "tv";
  const { settings, hydrated: settingsHydrated } = useSettings();
  const {
    getContinue,
    getProgress,
    upsertContinue,
    markWatched,
    isWatched,
    toggleWatched,
  } = useLibrary();
  const { toast } = useUi();

  /* ------------------------------ state ------------------------------ */

  const [seasonNumber, setSeasonNumber] = useState(initialSeason);
  const [episodeNumber, setEpisodeNumber] = useState(initialEpisode);

  const [ultra4k, setUltra4k] = useState(false);
  const [activeId, setActiveId] = useState("server-1");
  const [reloadKey, setReloadKey] = useState(0);

  const [started, setStarted] = useState(false);
  const [wantPlay, setWantPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [loadingSource, setLoadingSource] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  const [captionsOn, setCaptionsOn] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [trailerKeyOpen, setTrailerKeyOpen] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  /* ------------------------------ refs ------------------------------- */

  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const desiredPlayingRef = useRef(false);
  const skipPauseSaveRef = useRef(false);
  const hlsActiveRef = useRef(false);
  const captionsTouchedRef = useRef(false);

  /* ---------------------------- derived data -------------------------- */

  const currentSeason = isTv
    ? detail.seasons.find((s) => s.season_number === seasonNumber) || detail.seasons[0] || null
    : null;
  const currentEpisode =
    isTv && currentSeason
      ? currentSeason.episodes.find((e) => e.episode_number === episodeNumber) || currentSeason.episodes[0] || null
      : null;
  const resolvedSeasonNumber = currentSeason?.season_number ?? seasonNumber;
  const resolvedEpisodeNumber = currentEpisode?.episode_number ?? episodeNumber;

  const baseSources = useMemo(
    () => getSources({ mediaType: detail.kind, id: detail.id, season: resolvedSeasonNumber, episode: resolvedEpisodeNumber, ultra4k: false }),
    [detail.kind, detail.id, resolvedSeasonNumber, resolvedEpisodeNumber]
  );
  const displaySources = useMemo(
    () =>
      ultra4k
        ? getSources({ mediaType: detail.kind, id: detail.id, season: resolvedSeasonNumber, episode: resolvedEpisodeNumber, ultra4k: true })
        : baseSources,
    [ultra4k, baseSources, detail.kind, detail.id, resolvedSeasonNumber, resolvedEpisodeNumber]
  );
  const activeSource: StreamSource = displaySources.find((s) => s.id === activeId) || displaySources[0];

  const nextEpisode = isTv ? findNextEpisode(detail, resolvedSeasonNumber, resolvedEpisodeNumber) : null;

  const year = String((isTv ? detail.first_air_date : detail.release_date) || "").slice(0, 4) || "TBA";
  const runtime = formatRuntime(isTv ? currentEpisode?.runtime : detail.runtime);
  const cert = fallbackCertification(detail);
  const backdropPoster = tmdbImage(detail.backdrop_path || detail.poster_path, "w1280") || undefined;
  const logoUrl = settings.imageLogos ? tmdbImage(detail.logo_path, "w500") : null;
  const showLogo = Boolean(logoUrl) && !logoFailed;

  const trailerKey =
    detail.trailerKey || detail.videos.find((v) => v.type === "Trailer")?.key || detail.videos[0]?.key || null;
  const canTrailer = Boolean(trailerKey) && settings.trailers;

  /* ------------------------- fresh-value refs ------------------------- */

  const libRef = useRef({ getContinue, getProgress, upsertContinue, markWatched, settings, hydrated: settingsHydrated, toast });
  libRef.current = { getContinue, getProgress, upsertContinue, markWatched, settings, hydrated: settingsHydrated, toast };

  const liveRef = useRef({ started, playing, seeking: 0 });
  liveRef.current = { started, playing, seeking: 0 };

  /* --------------------------- progress --------------------------------- */

  // Re-created every render so effect timers / unmount cleanup always see the latest episode & source.
  const saveProgress = (opts?: { finished?: boolean; force?: boolean }) => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    if (!dur) return;
    const rawT = Number.isFinite(v.currentTime) ? v.currentTime : 0;
    const t = opts?.finished ? dur : Math.min(Math.max(rawT, 0), dur);
    if (!opts?.finished && !opts?.force && t < 0.5) return;
    if (t < 0.5) return;
    const sourceIdx = Math.max(0, baseSources.findIndex((s) => s.id === activeSource.id));
    libRef.current.upsertContinue({
      id: detail.id,
      media_type: detail.kind,
      title: detail.title,
      poster_path: detail.poster_path,
      backdrop_path: detail.backdrop_path,
      vote_average: detail.vote_average,
      release_date: detail.release_date ?? null,
      first_air_date: detail.first_air_date ?? null,
      progress: t,
      duration: dur,
      source_index: sourceIdx,
      source_name: activeSource.name,
      season_number: isTv ? resolvedSeasonNumber : undefined,
      episode_number: isTv ? resolvedEpisodeNumber : undefined,
      episode_title: isTv ? currentEpisode?.name : undefined,
    });
  };
  const saveProgressRef = useRef(saveProgress);
  saveProgressRef.current = saveProgress;

  /* --------------------------- desired play ----------------------------- */

  const setDesired = useCallback((value: boolean) => {
    desiredPlayingRef.current = value;
    setWantPlay(value);
  }, []);

  const safePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      const p = v.play();
      if (p && typeof p.catch === "function") {
        p.catch((err: unknown) => {
          if ((err as { name?: string })?.name === "NotAllowedError") {
            desiredPlayingRef.current = false;
            setWantPlay(false);
            setStarted(false);
            setPlaying(false);
          }
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  /* ------------------------ source loading effect ----------------------- */

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let hls: HlsType | null = null;
    let applied = false;
    const url = activeSource.url;
    const kind = activeSource.kind;

    skipPauseSaveRef.current = true;
    hlsActiveRef.current = false;
    setLoadingSource(true);
    setBuffering(true);
    setError(null);
    setCurrentTime(0);
    setDuration(0);

    // Resume position for this exact title/episode, read fresh from the library.
    let startAt = 0;
    try {
      const lib = libRef.current;
      const entry = lib.getContinue(
        detail.kind,
        detail.id,
        isTv ? resolvedSeasonNumber : undefined,
        isTv ? resolvedEpisodeNumber : undefined
      );
      if (entry && entry.progress > 5) {
        if (!entry.duration || entry.progress < entry.duration * 0.97) startAt = entry.progress;
      } else if (!entry) {
        const p = lib.getProgress(
          detail.kind,
          detail.id,
          isTv ? resolvedSeasonNumber : undefined,
          isTv ? resolvedEpisodeNumber : undefined
        );
        if (p > 5) startAt = p;
      }
    } catch {
      startAt = 0;
    }

    const tryResume = () => {
      if (applied) return;
      const v = videoRef.current;
      if (!v) return;
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      applied = true;
      if (startAt > 5 && (!dur || startAt < dur * 0.97)) {
        try {
          v.currentTime = startAt;
          setCurrentTime(startAt);
          libRef.current.toast(`Resuming from ${formatClock(startAt)}`, "info");
        } catch {
          applied = false;
        }
      }
    };

    const startIfWanted = () => {
      if (!desiredPlayingRef.current) return;
      const v = videoRef.current;
      if (!v) return;
      try {
        const p = v.play();
        if (p && typeof p.catch === "function") {
          p.catch((err: unknown) => {
            if ((err as { name?: string })?.name === "NotAllowedError") {
              desiredPlayingRef.current = false;
              setWantPlay(false);
              setStarted(false);
              setPlaying(false);
            }
          });
        }
      } catch {
        /* ignore */
      }
    };

    const markReady = () => {
      if (cancelled) return;
      skipPauseSaveRef.current = false;
      setLoadingSource(false);
      tryResume();
      startIfWanted();
      if (!desiredPlayingRef.current) setBuffering(false);
    };

    const onLoadedMeta = () => {
      const v = videoRef.current;
      if (v && Number.isFinite(v.duration)) setDuration(v.duration);
    };
    const onCanPlay = () => {
      skipPauseSaveRef.current = false;
      setBuffering(false);
      markReady();
    };

    video.addEventListener("loadedmetadata", onLoadedMeta);
    video.addEventListener("canplay", onCanPlay);

    async function load() {
      const v = videoRef.current;
      if (!v) return;
      try {
        v.pause();
      } catch {
        /* ignore */
      }

      if (kind === "mp4") {
        v.src = url;
        try {
          v.load();
        } catch {
          /* ignore */
        }
        return;
      }

      let HlsCtor: typeof HlsType | null = null;
      try {
        const mod = await import("hls.js");
        HlsCtor = mod.default;
      } catch {
        HlsCtor = null;
      }
      if (cancelled) return;

      if (HlsCtor && HlsCtor.isSupported()) {
        hlsActiveRef.current = true;
        const instance = new HlsCtor({
          enableWorker: true,
          lowLatencyMode: false,
          maxBufferLength: 30,
          backBufferLength: 60,
        });
        hls = instance;
        instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
          if (cancelled) return;
          markReady();
        });
        instance.on(HlsCtor.Events.ERROR, (_evt, data) => {
          if (cancelled || !data.fatal) return;
          setBuffering(false);
          setPlaying(false);
          setError("This demo stream couldn't be loaded. Try another server below or retry.");
        });
        instance.loadSource(url);
        instance.attachMedia(v);
      } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = url;
        try {
          v.load();
        } catch {
          /* ignore */
        }
      } else {
        setLoadingSource(false);
        setBuffering(false);
        setError("HLS playback isn't supported in this browser. Pick an MP4 server below instead.");
      }
    }

    load();

    return () => {
      cancelled = true;
      skipPauseSaveRef.current = true;
      hlsActiveRef.current = false;
      video.removeEventListener("loadedmetadata", onLoadedMeta);
      video.removeEventListener("canplay", onCanPlay);
      if (hls) {
        try {
          hls.destroy();
        } catch {
          /* ignore */
        }
      }
      try {
        video.removeAttribute("src");
        video.load();
      } catch {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSource.url, activeSource.kind, reloadKey, detail.kind, detail.id, isTv, resolvedSeasonNumber, resolvedEpisodeNumber]);

  /* Persist on unmount (leaving the player) */
  useEffect(() => {
    return () => {
      saveProgressRef.current();
    };
  }, []);

  /* Periodic progress saving while playing */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => saveProgressRef.current(), 5000);
    return () => window.clearInterval(id);
  }, [playing]);

  /* Default captions from settings (until the user toggles them in the player) */
  useEffect(() => {
    if (!settingsHydrated || captionsTouchedRef.current) return;
    setCaptionsOn(settings.subtitles);
  }, [settingsHydrated, settings.subtitles]);

  /* Fullscreen state */
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /* --------------------------- controls hide ---------------------------- */

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (liveRef.current.playing) {
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        setControlsVisible(false);
      }, 2800);
    }
  }, [clearHideTimer]);

  useEffect(() => {
    clearHideTimer();
    if (playing && started && !error) {
      setControlsVisible(true);
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        setControlsVisible(false);
      }, 2800);
    } else {
      setControlsVisible(true);
    }
    return clearHideTimer;
  }, [playing, started, error, clearHideTimer]);

  /* ---------------------------- player actions -------------------------- */

  const playVideo = useCallback(() => {
    if (error) return;
    desiredPlayingRef.current = true;
    setWantPlay(true);
    setStarted(true);
    safePlay();
  }, [error, safePlay]);

  const pauseVideo = useCallback(() => {
    desiredPlayingRef.current = false;
    setWantPlay(false);
    const v = videoRef.current;
    if (v && !v.paused) v.pause();
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (desiredPlayingRef.current && !v.paused) pauseVideo();
    else playVideo();
  }, [pauseVideo, playVideo]);

  const seekTo = useCallback((value: number) => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const target = Math.min(Math.max(value, 0), dur || Math.max(0, value));
    try {
      v.currentTime = target;
      setCurrentTime(target);
    } catch {
      /* ignore */
    }
  }, []);

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (!v) return;
      seekTo(v.currentTime + delta);
      bumpControls();
    },
    [seekTo, bumpControls]
  );

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const next = !v.muted;
    v.muted = next;
    if (!next && v.volume === 0) v.volume = 0.8;
    setMuted(next);
    if (!next && v.volume === 0) setVolume(0.8);
  }, []);

  const changeVolume = useCallback((value: number) => {
    const v = videoRef.current;
    if (!v) return;
    const val = Math.min(1, Math.max(0, value));
    v.volume = val;
    v.muted = val === 0;
    setVolume(val);
    setMuted(val === 0);
  }, []);

  const toggleCaptions = useCallback(() => {
    captionsTouchedRef.current = true;
    setCaptionsOn((c) => !c);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else if (typeof el.requestFullscreen === "function") {
        void el.requestFullscreen().catch(() => {
          libRef.current.toast("Fullscreen isn't available in this browser.", "info");
        });
      } else {
        libRef.current.toast("Fullscreen isn't available in this browser.", "info");
      }
    } catch {
      /* ignore */
    }
  }, []);

  const togglePip = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const run = async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return;
        }
        if (typeof v.requestPictureInPicture === "function" && document.pictureInPictureEnabled) {
          await v.requestPictureInPicture();
        } else {
          libRef.current.toast("Picture-in-Picture isn't available in this browser.", "info");
        }
      } catch {
        libRef.current.toast("Picture-in-Picture isn't available right now.", "info");
      }
    };
    void run();
  }, []);

  const toggle4k = useCallback(() => {
    const v = videoRef.current;
    const wasPlaying = Boolean(v && !v.paused && !v.ended && liveRef.current.started);
    if (ultra4k) {
      const activeWas4k = Boolean(activeSource.ultra4k) || activeSource.id === "ultra-4k";
      if (activeWas4k) {
        saveProgressRef.current();
        desiredPlayingRef.current = wasPlaying;
        setWantPlay(wasPlaying);
        setUltra4k(false);
        setActiveId("server-1");
      } else {
        setUltra4k(false);
      }
      libRef.current.toast("4K Ultra HD switched off.", "info");
    } else {
      saveProgressRef.current();
      desiredPlayingRef.current = wasPlaying;
      setWantPlay(wasPlaying);
      setUltra4k(true);
      setActiveId("ultra-4k");
      libRef.current.toast("Switching to 4K Ultra HD demo stream…", "success");
    }
  }, [ultra4k, activeSource.id, activeSource.ultra4k]);

  const selectSource = (src: StreamSource) => {
    if (src.id === activeSource.id) return;
    const v = videoRef.current;
    const wasPlaying = Boolean(v && !v.paused && !v.ended && liveRef.current.started);
    saveProgressRef.current();
    desiredPlayingRef.current = wasPlaying;
    setWantPlay(wasPlaying);
    if (src.ultra4k) setUltra4k(true);
    setActiveId(src.id);
    bumpControls();
  };

  const retry = () => {
    setError(null);
    setReloadKey((k) => k + 1);
  };

  const switchToMp4 = () => {
    setError(null);
    if (ultra4k) setUltra4k(false);
    setActiveId("server-2");
  };

  const openTrailer = () => {
    if (!trailerKey) return;
    const v = videoRef.current;
    if (v && !v.paused) pauseVideo();
    setTrailerKeyOpen(trailerKey);
  };

  /* --------------------------- episode switching ------------------------ */

  const applyEpisode = useCallback(
    (nextSeason: number, nextEpisodeNumber: number, autoplay: boolean) => {
      saveProgressRef.current();
      desiredPlayingRef.current = autoplay;
      setWantPlay(autoplay);
      setStarted(autoplay);
      setPlaying(false);
      setError(null);
      setSeasonNumber(nextSeason);
      setEpisodeNumber(nextEpisodeNumber);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `/watch/tv/${detail.id}?season=${nextSeason}&episode=${nextEpisodeNumber}`);
      }
    },
    [detail.id]
  );

  const selectEpisode = (nextSeason: number, nextEpisodeNumber: number) => {
    if (nextSeason === resolvedSeasonNumber && nextEpisodeNumber === resolvedEpisodeNumber) {
      if (!desiredPlayingRef.current || (videoRef.current && videoRef.current.paused)) playVideo();
      return;
    }
    applyEpisode(nextSeason, nextEpisodeNumber, true);
  };

  const selectSeason = (nextSeason: number) => {
    const target = detail.seasons.find((s) => s.season_number === nextSeason);
    if (!target || !target.episodes.length) return;
    selectEpisode(target.season_number, target.episodes[0].episode_number);
  };

  /* ------------------------------ video events ------------------------- */

  const handlePlayEvent = () => {
    setPlaying(true);
    setStarted(true);
    setBuffering(false);
    skipPauseSaveRef.current = false;
  };

  const handlePauseEvent = () => {
    setPlaying(false);
    if (!skipPauseSaveRef.current) saveProgressRef.current();
  };

  const handleWaiting = () => {
    if (desiredPlayingRef.current) setBuffering(true);
  };

  const handlePlayingEvent = () => {
    setBuffering(false);
    setPlaying(true);
    setStarted(true);
    skipPauseSaveRef.current = false;
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration);
  };

  const handleVolumeChange = () => {
    const v = videoRef.current;
    if (!v) return;
    setVolume(v.volume);
    setMuted(v.muted);
  };

  const handleEnded = () => {
    setPlaying(false);
    setBuffering(false);
    const wKey = watchedKey(
      detail.kind,
      detail.id,
      isTv ? resolvedSeasonNumber : undefined,
      isTv ? resolvedEpisodeNumber : undefined
    );
    libRef.current.markWatched(wKey, true);
    saveProgressRef.current({ finished: true });

    if (isTv) {
      const next = findNextEpisode(detail, resolvedSeasonNumber, resolvedEpisodeNumber);
      if (next && libRef.current.settings.autoplayNext) {
        libRef.current.toast(`Playing S${next.season} E${next.episode}`, "info");
        applyEpisode(next.season, next.episode, true);
        return;
      }
    }
    desiredPlayingRef.current = false;
    setWantPlay(false);
  };

  const handleVideoError = () => {
    if (skipPauseSaveRef.current || hlsActiveRef.current) return;
    const v = videoRef.current;
    if (!v || !v.error) return;
    setBuffering(false);
    setPlaying(false);
    setError("This demo stream couldn't be loaded. Try another server below or retry.");
  };

  /* --------------------------- keyboard shortcuts ----------------------- */

  const controlsRef = useRef({ togglePlay, seekBy, toggleMute, toggleFullscreen, toggleCaptions });
  controlsRef.current = { togglePlay, seekBy, toggleMute, toggleFullscreen, toggleCaptions };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (trailerKeyOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === " " || e.key === "k" || e.key === "K") {
        const tag = target?.tagName;
        if (e.key === " " && (tag === "BUTTON" || tag === "A")) return;
        e.preventDefault();
        controlsRef.current.togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        controlsRef.current.seekBy(10);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        controlsRef.current.seekBy(-10);
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        controlsRef.current.toggleMute();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        controlsRef.current.toggleFullscreen();
      } else if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        controlsRef.current.toggleCaptions();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trailerKeyOpen]);

  /* -------------------------------- render ------------------------------ */

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const showControls = controlsVisible || !playing;
  const watchedNow = isWatched(
    watchedKey("tv", detail.id, resolvedSeasonNumber, resolvedEpisodeNumber)
  );

  const primaryMeta = isTv
    ? `${year}${runtime ? ` · ${runtime}` : ""} · ${detail.seasons.length || detail.number_of_seasons || 1} Season${
        (detail.seasons.length || detail.number_of_seasons || 1) === 1 ? "" : "s"
      }`
    : `${year}${runtime ? ` · ${runtime}` : ""}${detail.genres[0] ? ` · ${detail.genres[0].name}` : ""}`;

  return (
    <div
      ref={rootRef}
      data-testid="watch-page"
      data-media-type={detail.kind}
      className="flex min-h-dvh w-full flex-col bg-[#05060b] text-white lg:h-dvh lg:overflow-hidden lg:flex-row"
    >
      {/* ============================== MAIN ============================== */}
      <div className="relative flex flex-1 flex-col lg:min-h-0">
        {/* Top bar */}
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 md:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={detailHref(detail)}
              aria-label={`Back to ${detail.title}`}
              title="Back"
              data-testid="player-back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white transition hover:bg-white/12"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-semibold text-white md:text-base" data-testid="player-title">
                {detail.title}
              </p>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-white/45 md:text-xs" data-testid="player-context">
                {isTv && currentEpisode
                  ? `S${resolvedSeasonNumber} E${resolvedEpisodeNumber} · ${currentEpisode.name}`
                  : primaryMeta}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/parties"
              data-testid="player-party-link"
              className="hidden h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/80 transition hover:bg-white/12 hover:text-white sm:inline-flex"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Watch party
            </Link>
            <Link
              href={detailHref(detail)}
              data-testid="player-details-link"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">More info</span>
            </Link>
          </div>
        </header>

        {/* Stage */}
        <div
          data-testid="player-stage"
          onMouseMove={() => {
            if (hideTimerRef.current === null && liveRef.current.playing) bumpControls();
          }}
          onTouchStart={bumpControls}
          className={cn(
            "relative mx-4 mb-3 h-[42vh] min-h-[220px] shrink-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:mx-5 lg:mx-5 lg:h-auto lg:min-h-0 lg:flex-1",
            started && !showControls && "cursor-none"
          )}
        >
          <video
            ref={videoRef}
            data-testid="video"
            aria-label={`Video player for ${detail.title}`}
            className="absolute inset-0 h-full w-full bg-black object-contain"
            playsInline
            preload="metadata"
            poster={backdropPoster}
            onClick={() => {
              if (started) togglePlay();
            }}
            onDoubleClick={toggleFullscreen}
            onPlay={handlePlayEvent}
            onPause={handlePauseEvent}
            onPlaying={handlePlayingEvent}
            onWaiting={handleWaiting}
            onTimeUpdate={handleTimeUpdate}
            onDurationChange={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onEnded={handleEnded}
            onVolumeChange={handleVolumeChange}
            onError={handleVideoError}
          />

          {/* 4K badge */}
          {ultra4k ? (
            <span
              data-testid="badge-4k"
              className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/45 bg-black/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-200 backdrop-blur-xl"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              4K Ultra HD
            </span>
          ) : null}

          {/* Start overlay */}
          {!started && !error ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/50 p-4 text-center">
              <button
                type="button"
                data-testid="big-play"
                aria-label={`Play ${detail.title}`}
                onClick={playVideo}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-black shadow-[0_16px_50px_rgba(0,0,0,0.55)] transition hover:scale-105 hover:bg-white/90 active:scale-95"
              >
                <Play className="ml-1 h-9 w-9 fill-black" aria-hidden="true" />
              </button>
              <div className="max-w-md">
                <p className="text-base font-semibold text-white md:text-lg">
                  {isTv && currentEpisode ? `${detail.title} — ${currentEpisode.name}` : detail.title}
                </p>
                <p className="mt-1 text-xs text-white/55">
                  {activeSource.name} · {activeSource.quality} · Public demo stream
                </p>
              </div>
            </div>
          ) : null}

          {/* Buffering spinner */}
          {started && wantPlay && buffering && !error ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden="true">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/50 backdrop-blur-md">
                <Loader2 className="h-9 w-9 animate-spin text-white" />
              </span>
            </div>
          ) : null}

          {/* Demo captions overlay */}
          {started && captionsOn && !error ? (
            <div
              data-testid="cc-overlay"
              className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-6"
            >
              <span className="max-w-[90%] rounded-lg bg-black/80 px-3.5 py-2 text-center text-sm font-medium leading-snug text-white shadow-lg md:text-base">
                <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90">
                  CC · {settings.subtitleLanguage}
                </span>
                [{isTv && currentEpisode ? currentEpisode.name : detail.title}] ♪ [demo captions — dialogue appears here
                with a licensed subtitle track] ♪
              </span>
            </div>
          ) : null}

          {/* Error overlay */}
          {error ? (
            <div
              role="alert"
              data-testid="player-error"
              className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-400/15 text-red-300">
                <TriangleAlert className="h-7 w-7" aria-hidden="true" />
              </span>
              <p className="text-base font-semibold text-white md:text-lg">Playback error</p>
              <p className="max-w-md text-sm leading-relaxed text-white/60">{error}</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="playback-retry"
                  onClick={retry}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry
                </button>
                {activeSource.kind === "hls" ? (
                  <button
                    type="button"
                    data-testid="playback-mp4-fallback"
                    onClick={switchToMp4}
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                  >
                    Switch to Server 2 (MP4)
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Control bar */}
          {started && !error ? (
            <div
              data-testid="player-controls"
              onFocusCapture={bumpControls}
              className={cn(
                "absolute inset-x-0 bottom-0 z-30 bg-linear-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-16 transition-opacity duration-300 sm:px-4",
                showControls ? "opacity-100" : "pointer-events-none opacity-0"
              )}
            >
              <input
                type="range"
                data-testid="seek"
                aria-label="Seek"
                min={0}
                max={duration > 0 ? duration : 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="v3-range block w-full"
                style={{ "--v3-progress": `${progressPct}%` } as CSSProperties}
              />
              <div className="mt-2 flex items-center gap-1 sm:gap-1.5">
                <ControlButton
                  label={playing ? "Pause" : "Play"}
                  testId="play-toggle"
                  onClick={() => {
                    togglePlay();
                    bumpControls();
                  }}
                >
                  {playing ? (
                    <Pause className="h-5 w-5 fill-white" aria-hidden="true" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-white" aria-hidden="true" />
                  )}
                </ControlButton>

                <span className="hidden items-center gap-1 sm:flex">
                  <ControlButton label="Back 10 seconds" testId="skip-back" onClick={() => seekBy(-10)}>
                    <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
                  </ControlButton>
                  <ControlButton label="Forward 10 seconds" testId="skip-forward" onClick={() => seekBy(10)}>
                    <RotateCw className="h-[18px] w-[18px]" aria-hidden="true" />
                  </ControlButton>
                </span>

                <ControlButton
                  label={muted || volume === 0 ? "Unmute" : "Mute"}
                  testId="mute-toggle"
                  pressed={muted || volume === 0}
                  onClick={() => {
                    toggleMute();
                    bumpControls();
                  }}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </ControlButton>

                <input
                  type="range"
                  data-testid="volume"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    changeVolume(Number(e.target.value));
                    bumpControls();
                  }}
                  className="v3-range hidden w-20 md:block"
                  style={{ "--v3-progress": `${(muted ? 0 : volume) * 100}%` } as CSSProperties}
                />

                <span
                  data-testid="time-display"
                  className="ml-1 shrink-0 text-[11px] font-medium tabular-nums text-white/85 sm:text-xs"
                >
                  {formatClock(currentTime)} <span className="text-white/40">/</span> {formatClock(duration)}
                </span>

                <span className="min-w-0 flex-1" />

                <ControlButton
                  label={captionsOn ? "Turn subtitles off" : "Turn subtitles on"}
                  testId="cc-toggle"
                  pressed={captionsOn}
                  active={captionsOn}
                  onClick={() => {
                    toggleCaptions();
                    bumpControls();
                  }}
                >
                  <Captions className="h-[18px] w-[18px]" aria-hidden="true" />
                </ControlButton>

                <button
                  type="button"
                  data-testid="toggle-4k"
                  aria-label={ultra4k ? "Turn off 4K Ultra HD" : "Switch to 4K Ultra HD"}
                  aria-pressed={ultra4k}
                  title={ultra4k ? "4K Ultra HD is on — click to switch off" : "Switch to 4K Ultra HD streaming"}
                  onClick={() => {
                    toggle4k();
                    bumpControls();
                  }}
                  className={cn(
                    "flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold tracking-wide transition",
                    ultra4k
                      ? "border-amber-300/60 bg-amber-400 text-black hover:bg-amber-300"
                      : "border-white/15 bg-white/[0.07] text-white/85 hover:bg-white/15 hover:text-white"
                  )}
                >
                  {ultra4k ? <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  4K
                </button>

                <span className="hidden items-center gap-1 sm:flex">
                  {canTrailer ? (
                    <ControlButton label="Watch trailer" testId="player-trailer" onClick={openTrailer}>
                      <Clapperboard className="h-[18px] w-[18px]" aria-hidden="true" />
                    </ControlButton>
                  ) : null}
                  <ControlButton label="Picture in picture" testId="pip-button" onClick={togglePip}>
                    <PictureInPicture2 className="h-[18px] w-[18px]" aria-hidden="true" />
                  </ControlButton>
                </span>

                <ControlButton
                  label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                  testId="fullscreen-toggle"
                  onClick={toggleFullscreen}
                >
                  {fullscreen ? (
                    <Minimize className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </ControlButton>
              </div>
            </div>
          ) : null}
        </div>

        {/* Servers */}
        <div className="shrink-0 px-4 pb-3 md:px-5" data-testid="server-bar">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 backdrop-blur-xl lg:flex-wrap lg:overflow-visible">
            <span className="mr-1 flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              Servers
            </span>
            {displaySources.map((src, i) => {
              const active = src.id === activeSource.id;
              return (
                <button
                  key={src.id}
                  type="button"
                  data-testid={`source-${i}`}
                  data-source-id={src.id}
                  aria-pressed={active}
                  title={`${src.name} · ${src.quality} — ${src.note}`}
                  onClick={() => selectSource(src)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-white bg-white text-black shadow-[0_6px_20px_rgba(255,255,255,0.15)]"
                      : "border-white/10 bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white"
                  )}
                >
                  {src.ultra4k ? <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {src.ultra4k ? "4K Ultra HD" : src.name}
                  <span className={cn("text-[10px] font-medium", active ? "text-black/55" : "text-white/40")}>
                    {src.quality}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[11px] leading-relaxed text-white/40">
            <p data-testid="active-source-info">
              <span className="font-medium text-white/65">{activeSource.name}</span> · {activeSource.quality} ·{" "}
              {activeSource.note}
            </p>
            <p className="hidden text-white/30 sm:block">{DEMO_STREAM_NOTE}</p>
          </div>
        </div>
      </div>

      {/* ============================= SIDEBAR ============================ */}
      <aside
        data-testid="player-sidebar"
        className="flex h-[46vh] min-h-[320px] shrink-0 flex-col overflow-hidden border-t border-white/[0.07] bg-[#080b12] lg:h-auto lg:min-h-0 lg:w-[364px] lg:border-l lg:border-t-0 xl:w-[400px]"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isTv ? (
            <>
              {/* Series header */}
              <div className="border-b border-white/[0.06] px-4 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">Now playing</p>
                <h2 className="v3-display mt-1 line-clamp-1 text-xl font-extrabold tracking-tight text-white">
                  {detail.title}
                </h2>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/50" data-testid="player-episode-meta">
                  <span className="font-semibold text-white/80">
                    S{resolvedSeasonNumber} E{resolvedEpisodeNumber}
                  </span>
                  {currentEpisode?.name ? <span className="line-clamp-1">· {currentEpisode.name}</span> : null}
                  {currentEpisode?.runtime ? <span>· {currentEpisode.runtime}m</span> : null}
                  {currentEpisode?.air_date ? <span>· {formatDate(currentEpisode.air_date)}</span> : null}
                </p>
                {currentEpisode?.overview ? (
                  <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-white/55">{currentEpisode.overview}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/75">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {rating(detail.vote_average)}
                  </span>
                  {detail.seasons.length ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/75">
                      {detail.seasons.length} season{detail.seasons.length === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  <Link
                    href={detailHref(detail)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-white/65 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    View series <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Episodes header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#080b12]/95 px-4 py-3 backdrop-blur-xl">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">Episodes</h3>
                  <p className="truncate text-[11px] text-white/40">
                    {detail.seasons.length} season{detail.seasons.length === 1 ? "" : "s"} ·{" "}
                    {currentSeason?.episodes.length ?? 0} episode{(currentSeason?.episodes.length ?? 0) === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    data-testid="player-season-select"
                    aria-label="Select season"
                    value={resolvedSeasonNumber}
                    onChange={(e) => selectSeason(Number(e.target.value))}
                    className="v3-select h-9 rounded-full border border-white/10 bg-white/[0.06] pl-3.5 pr-8 text-xs font-medium text-white outline-none transition hover:bg-white/10"
                  >
                    {detail.seasons.map((s) => (
                      <option key={s.season_number} value={s.season_number}>
                        {seasonLabel(s.season_number)} ({s.episodes.length})
                      </option>
                    ))}
                  </select>
                  {nextEpisode ? (
                    <button
                      type="button"
                      data-testid="next-episode"
                      onClick={() => selectEpisode(nextEpisode.season, nextEpisode.episode)}
                      className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-black transition hover:bg-white/90"
                    >
                      Next
                      <SkipForward className="h-3.5 w-3.5 fill-black" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Episode list */}
              <div className="space-y-2 p-3" data-testid="episode-list">
                {(currentSeason?.episodes || []).map((ep) => {
                  const active = ep.episode_number === resolvedEpisodeNumber;
                  const epWatchedKey = watchedKey("tv", detail.id, resolvedSeasonNumber, ep.episode_number);
                  const watched = isWatched(epWatchedKey);
                  const still = tmdbImage(ep.still_path, "w300");
                  return (
                    <div
                      key={`${resolvedSeasonNumber}-${ep.episode_number}`}
                      data-testid={`episode-row-${ep.episode_number}`}
                      data-active={active}
                      className={cn(
                        "flex gap-3 rounded-xl border p-2.5 transition",
                        active
                          ? "border-amber-300/35 bg-amber-300/[0.08]"
                          : "border-white/[0.05] bg-white/[0.025] hover:border-white/10 hover:bg-white/[0.05]"
                      )}
                    >
                      <button
                        type="button"
                        data-testid={`player-episode-${ep.episode_number}`}
                        aria-label={`Play episode ${ep.episode_number}: ${ep.name}`}
                        aria-current={active ? "true" : undefined}
                        onClick={() => selectEpisode(resolvedSeasonNumber, ep.episode_number)}
                        className="group/still relative block aspect-video w-[108px] shrink-0 self-start overflow-hidden rounded-lg bg-white/[0.05] sm:w-[124px]"
                      >
                        {still ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={still}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover/still:scale-105"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(251,191,36,0.22),transparent_60%),linear-gradient(160deg,#1f2937,#0b0e15)] text-lg font-bold text-white/35">
                            E{ep.episode_number}
                          </span>
                        )}
                        <span
                          className={cn(
                            "absolute inset-0 flex items-center justify-center bg-black/35 transition",
                            active ? "opacity-100" : "opacity-0 group-hover/still:opacity-100"
                          )}
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black">
                            {active && playing ? (
                              <Pause className="h-4 w-4 fill-black" aria-hidden="true" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4 fill-black" aria-hidden="true" />
                            )}
                          </span>
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => selectEpisode(resolvedSeasonNumber, ep.episode_number)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p
                              className={cn(
                                "text-[10px] font-semibold uppercase tracking-wider",
                                active ? "text-amber-300" : "text-white/40"
                              )}
                            >
                              Episode {ep.episode_number}
                              {ep.runtime ? ` · ${ep.runtime}m` : ""}
                            </p>
                            <p className="mt-0.5 line-clamp-1 text-[13px] font-semibold text-white">{ep.name}</p>
                          </button>
                          <button
                            type="button"
                            data-testid={`episode-mark-${ep.episode_number}`}
                            aria-pressed={watched}
                            aria-label={
                              watched
                                ? `Mark episode ${ep.episode_number} as unwatched`
                                : `Mark episode ${ep.episode_number} as watched`
                            }
                            title={watched ? "Watched — click to unmark" : "Mark as watched"}
                            onClick={() => toggleWatched(epWatchedKey)}
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition",
                              watched
                                ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.04] text-white/45 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            {watched ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {ep.overview ? (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/45">{ep.overview}</p>
                        ) : null}
                        {active ? (
                          <p className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" aria-hidden="true" />
                            {playing ? "Now playing" : started ? "Loaded" : "Selected"}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Movie info */
            <div className="border-b border-white/[0.06] px-4 py-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">Now playing</p>
              {showLogo && logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={detail.title}
                  data-testid="player-logo"
                  className="mt-2 h-auto max-h-[64px] w-auto max-w-[220px] object-contain object-left"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <h2 className="v3-display mt-1 text-2xl font-extrabold leading-tight tracking-tight text-white">
                  {detail.title}
                </h2>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-medium text-white/70">
                <span>{year}</span>
                {runtime ? <span>{runtime}</span> : null}
                <span className="rounded border border-white/35 px-1 py-0.5 text-[10px] font-semibold leading-none">
                  {cert}
                </span>
                <span className="flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {rating(detail.vote_average)}
                </span>
                {detail.genres.length ? (
                  <span className="text-white/50">{detail.genres.slice(0, 3).map((g) => g.name).join(" · ")}</span>
                ) : null}
              </div>
              {settings.spoilerFree ? (
                <p className="mt-3 text-xs italic leading-relaxed text-white/45">
                  Synopsis hidden — spoiler-free mode is on.
                </p>
              ) : detail.overview ? (
                <p className="mt-3 line-clamp-5 text-xs leading-relaxed text-white/60">{detail.overview}</p>
              ) : null}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <Link
                  href={detailHref(detail)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  Full details &amp; cast
                </Link>
                {canTrailer ? (
                  <button
                    type="button"
                    onClick={openTrailer}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                    Trailer
                  </button>
                ) : null}
              </div>
              {watchedNow ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/90">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> You finished watching this movie
                </p>
              ) : null}
            </div>
          )}

          {/* Similar titles */}
          {similar.length ? (
            <section className="px-4 py-4" aria-labelledby="player-similar-heading">
              <h3 id="player-similar-heading" className="text-sm font-semibold text-white">
                You Might Also Like
              </h3>
              <div className="mt-3 space-y-1" data-testid="player-similar">
                {similar.map((item) => (
                  <Link
                    key={`${item.media_type}-${item.id}`}
                    href={detailHref(item)}
                    className="group/sim flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[0.05]"
                  >
                    <span className="relative block aspect-[2/3] w-[52px] shrink-0 overflow-hidden rounded-lg bg-white/[0.05] ring-1 ring-white/[0.06]">
                      {tmdbImage(item.poster_path, "w185") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={tmdbImage(item.poster_path, "w185") || ""}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 block text-[13px] font-semibold text-white/90 group-hover/sim:text-white">
                        {item.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/45">
                        {itemYear(item)}
                        <span className="text-white/25">·</span>
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {rating(item.vote_average)}
                        <span className="text-white/25">·</span>
                        {item.media_type === "tv" ? "TV" : "Movie"}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-[11px] text-white/35">
                        {item.genre_ids
                          .slice(0, 2)
                          .map((gid) => genreName(gid))
                          .filter((v, i, a) => a.indexOf(v) === i)
                          .join(" · ") || genreNames(item.genre_ids, 2).join(" · ")}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-white/25 transition group-hover/sim:translate-x-0.5 group-hover/sim:text-white/60"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </aside>

      <TrailerModal trailerKey={trailerKeyOpen} title={detail.title} onClose={() => setTrailerKeyOpen(null)} />
    </div>
  );
}

function ControlButton({
  label,
  testId,
  onClick,
  pressed,
  active = false,
  children,
}: {
  label: string;
  testId: string;
  onClick: () => void;
  pressed?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      data-testid={testId}
      onClick={onClick}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition",
        active ? "bg-amber-400 text-black hover:bg-amber-300" : "text-white/85 hover:bg-white/15 hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

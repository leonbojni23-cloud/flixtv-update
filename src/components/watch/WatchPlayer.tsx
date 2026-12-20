"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, TriangleAlert } from "lucide-react";
import { useLibrary, useSettings, useUi, watchedKey } from "@/components/AppProviders";
import { detailHref } from "@/lib/format";
import { buildBingeApiUrl } from "@/lib/streams";
import type { TitleDetail } from "@/lib/types";

interface WatchPlayerProps {
  detail: TitleDetail;
  initialSeason: number;
  initialEpisode: number;
}

export function WatchPlayer({ detail, initialSeason, initialEpisode }: WatchPlayerProps) {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadTimerRef = useRef<number | null>(null);
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const lastSavedRef = useRef(0);
  const pendingResumeRef = useRef(0);
  const resumeAppliedRef = useRef(false);
  const resumeInitializedRef = useRef(false);

  const { settings } = useSettings();
  const {
    hydrated: libraryHydrated,
    getContinue,
    upsertContinue,
    markWatched,
  } = useLibrary();
  const { toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const isTv = detail.kind === "tv";
  const season = isTv ? Math.max(1, Number(initialSeason) || 1) : undefined;
  const episode = isTv ? Math.max(1, Number(initialEpisode) || 1) : undefined;
  const savedEntry = getContinue(detail.kind, detail.id, season, episode);

  const playerUrl = useMemo(
    () => buildBingeApiUrl({
      mediaType: detail.kind,
      id: detail.id,
      season,
      episode,
      subtitleLanguage: settings.subtitleLanguage,
    }),
    [detail.kind, detail.id, season, episode, settings.subtitleLanguage]
  );

  const saveProgress = useCallback(() => {
    if (timeRef.current <= 0 || durationRef.current <= 0) return;
    upsertContinue({
      id: detail.id,
      media_type: detail.kind,
      title: detail.title,
      poster_path: detail.poster_path,
      backdrop_path: detail.backdrop_path,
      vote_average: detail.vote_average,
      release_date: detail.release_date ?? null,
      first_air_date: detail.first_air_date ?? null,
      progress: Math.min(timeRef.current, durationRef.current),
      duration: durationRef.current,
      season_number: season,
      episode_number: episode,
    });
    lastSavedRef.current = Date.now();
  }, [detail, episode, season, upsertContinue]);

  const applyResumePosition = useCallback(() => {
    if (resumeAppliedRef.current || pendingResumeRef.current <= 5) return;
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    const duration = durationRef.current;
    const target = duration > 0
      ? Math.min(pendingResumeRef.current, Math.max(0, duration - 5))
      : pendingResumeRef.current;
    frame.contentWindow.postMessage(
      { source: "bingeapi_player_command", command: "seek", value: target },
      "https://bingeapi.st"
    );
    resumeAppliedRef.current = true;
  }, []);

  useEffect(() => {
    if (!libraryHydrated || resumeInitializedRef.current) return;
    pendingResumeRef.current = Math.max(0, Number(savedEntry?.progress) || 0);
    resumeAppliedRef.current = pendingResumeRef.current <= 5;
    resumeInitializedRef.current = true;
  }, [libraryHydrated, savedEntry?.progress]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    timeRef.current = 0;
    durationRef.current = 0;
    if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
    loadTimerRef.current = window.setTimeout(() => {
      setLoading(false);
      setError("BingeAPI po vonon të ngarkohet. Kontrollo lidhjen dhe provo përsëri.");
    }, 25000);
    return () => {
      if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    };
  }, [playerUrl, retryCount]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow || event.origin !== "https://bingeapi.st") return;
      const payload = event.data as { source?: string; event?: string; info?: unknown } | null;
      if (!payload || payload.source !== "bingeapi_player" || !payload.event) return;

      const info = payload.info;
      if (payload.event === "play") {
        setLoading(false);
        setError(null);
        if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
      } else if (payload.event === "time") {
        const time = Number(info);
        if (Number.isFinite(time) && time >= 0) {
          timeRef.current = time;
          applyResumePosition();
          if (Date.now() - lastSavedRef.current >= 15000) saveProgress();
        }
      } else if (payload.event === "duration") {
        const duration = Number(info);
        if (Number.isFinite(duration) && duration > 0) {
          durationRef.current = duration;
          applyResumePosition();
        }
      } else if (payload.event === "pause" || payload.event === "seek") {
        saveProgress();
      } else if (payload.event === "ended") {
        saveProgress();
        markWatched(watchedKey(detail.kind, detail.id, season, episode), true);
      } else if (payload.event === "error") {
        setLoading(false);
        setError(String(info || "BingeAPI nuk gjeti një burim të disponueshëm për këtë titull."));
        if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
        toast("BingeAPI nuk mundi të nisë këtë titull.", "error");
      } else if (payload.event === "buffering" || payload.event === "serverchange") {
        setError(null);
      }
    };

    window.addEventListener("message", onMessage);
    const interval = window.setInterval(saveProgress, 15000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") saveProgress();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      saveProgress();
    };
  }, [applyResumePosition, detail.id, detail.kind, episode, markWatched, saveProgress, season, toast]);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = oldOverflow;
    };
  }, []);

  const handleBack = () => {
    saveProgress();
    let sameOriginReferrer = false;
    try {
      sameOriginReferrer = Boolean(document.referrer)
        && new URL(document.referrer).origin === window.location.origin;
    } catch {
      sameOriginReferrer = false;
    }
    if (sameOriginReferrer && window.history.length > 1) {
      router.back();
    } else {
      router.replace(detailHref(detail));
    }
  };

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setRetryCount((value) => value + 1);
  };

  return (
    <main
      data-testid="watch-page"
      data-media-type={detail.kind}
      className="fixed inset-0 z-[1000] h-dvh w-screen overflow-hidden bg-black text-white"
    >
      <iframe
        ref={iframeRef}
        key={playerUrl + ":" + retryCount}
        src={playerUrl}
        title={"BingeAPI player: " + detail.title}
        data-testid="bingeapi-frame"
        className="absolute inset-0 h-full w-full border-0 bg-black"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="no-referrer"
        loading="eager"
        onLoad={() => {
          setLoading(false);
          if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
        }}
      />

      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center gap-3 p-4"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 14px)" }}
      >
        <button
          type="button"
          data-testid="player-back"
          aria-label="Kthehu prapa"
          onClick={handleBack}
          className="pointer-events-auto grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/25 bg-white/[0.08] text-white shadow-[0_4px_22px_rgba(0,0,0,0.32)] backdrop-blur-xl transition hover:bg-white/[0.16] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <span className="min-w-0 truncate text-sm font-semibold text-white/80 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          {detail.title}
        </span>
      </div>

      {loading ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/70 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] backdrop-blur-md">
            <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-white/75">Po lidhet me BingeAPI…</p>
        </div>
      ) : null}

      {error ? (
        <div role="alert" data-testid="player-error" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/90 px-6 text-center">
          <TriangleAlert className="h-9 w-9 text-red-300" aria-hidden="true" />
          <p className="text-base font-semibold text-white">Nuk u hap player-i</p>
          <p className="max-w-md text-sm leading-relaxed text-white/60">{error}</p>
          <button type="button" onClick={handleRetry} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90">
            Provo përsëri
          </button>
        </div>
      ) : null}
    </main>
  );
}

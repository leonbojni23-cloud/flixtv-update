"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Eye, Info, Loader2, Play, Server, Star, Users } from "lucide-react";
import { useLibrary, useSettings, useUi, watchedKey } from "@/components/AppProviders";
import { cn, detailHref, fallbackCertification, formatDate, formatRuntime, itemYear, rating, tmdbImage, watchHref } from "@/lib/format";
import { buildBingeApiUrl } from "@/lib/streams";
import type { CatalogItem, Episode, MediaType, Season, TitleDetail } from "@/lib/types";

interface WatchPlayerProps {
  detail: TitleDetail;
  initialSeason: number;
  initialEpisode: number;
  similar: CatalogItem[];
}

function nextEpisode(detail: TitleDetail, seasonNumber: number, episodeNumber: number): { season: number; episode: number } | null {
  if (detail.kind !== "tv") return null;
  const ordered = detail.seasons.slice().sort((a, b) => a.season_number - b.season_number);
  const season = ordered.find((item) => item.season_number === seasonNumber);
  const currentIndex = season?.episodes.findIndex((item) => item.episode_number === episodeNumber) ?? -1;
  if (season && currentIndex >= 0 && currentIndex < season.episodes.length - 1) {
    return { season: seasonNumber, episode: season.episodes[currentIndex + 1].episode_number };
  }
  const later = ordered.find((item) => item.season_number > seasonNumber && item.episodes.length > 0);
  return later ? { season: later.season_number, episode: later.episodes[0].episode_number } : null;
}

function seasonName(season: Season): string {
  return season.season_number === 0 ? "Specials" : season.name || "Season " + season.season_number;
}

export function WatchPlayer({ detail, initialSeason, initialEpisode, similar }: WatchPlayerProps) {
  const isTv = detail.kind === "tv";
  const { settings } = useSettings();
  const { upsertContinue, markWatched, isWatched, toggleWatched } = useLibrary();
  const { toast } = useUi();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const lastSavedRef = useRef(0);
  const [seasonNumber, setSeasonNumber] = useState(initialSeason);
  const [episodeNumber, setEpisodeNumber] = useState(initialEpisode);
  const [loading, setLoading] = useState(true);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const currentSeason = isTv
    ? detail.seasons.find((season) => season.season_number === seasonNumber) || detail.seasons[0]
    : undefined;
  const currentEpisode: Episode | undefined = currentSeason?.episodes.find((episode) => episode.episode_number === episodeNumber);
  const mediaUrl = useMemo(() => buildBingeApiUrl({
    mediaType: detail.kind,
    id: detail.id,
    season: seasonNumber,
    episode: episodeNumber,
    subtitleLanguage: settings.subtitleLanguage,
    autoplayNext: settings.autoplayNext,
  }), [detail.kind, detail.id, seasonNumber, episodeNumber, settings.subtitleLanguage, settings.autoplayNext]);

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
      progress: timeRef.current,
      duration: durationRef.current,
      season_number: isTv ? seasonNumber : undefined,
      episode_number: isTv ? episodeNumber : undefined,
      episode_title: isTv ? currentEpisode?.name : undefined,
    });
    lastSavedRef.current = Date.now();
  }, [upsertContinue, detail, isTv, seasonNumber, episodeNumber, currentEpisode]);

  useEffect(() => {
    setLoading(true);
    setPlaybackError(null);
    timeRef.current = 0;
    durationRef.current = 0;
    setCurrentTime(0);
    const timer = window.setTimeout(() => setLoading(false), 18000);
    return () => window.clearTimeout(timer);
  }, [mediaUrl]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== "https://bingeapi.st" || event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { source?: string; event?: string; info?: unknown } | null;
      if (!data || data.source !== "bingeapi_player") return;
      const value = Number(data.info);
      if (data.event === "time" && Number.isFinite(value) && value >= 0) {
        timeRef.current = value;
        setCurrentTime(value);
        if (Date.now() - lastSavedRef.current >= 15000) saveProgress();
      } else if (data.event === "duration" && Number.isFinite(value) && value > 0) {
        durationRef.current = value;
      } else if (data.event === "play" || data.event === "serverchange") {
        setLoading(false);
        setPlaybackError(null);
      } else if (data.event === "error") {
        setLoading(false);
        setPlaybackError(String(data.info || "BingeAPI could not find a playable source."));
        toast("BingeAPI could not start this title.", "error");
      } else if (data.event === "ended") {
        saveProgress();
        markWatched(watchedKey(detail.kind, detail.id, isTv ? seasonNumber : undefined, isTv ? episodeNumber : undefined), true);
        const next = settings.autoplayNext ? nextEpisode(detail, seasonNumber, episodeNumber) : null;
        if (next) {
          setSeasonNumber(next.season);
          setEpisodeNumber(next.episode);
          toast("Loading the next episode.", "info");
        }
      }
    };
    window.addEventListener("message", onMessage);
    const interval = window.setInterval(saveProgress, 15000);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(interval);
      saveProgress();
    };
  }, [saveProgress, markWatched, detail, isTv, seasonNumber, episodeNumber, settings.autoplayNext, toast]);

  const chooseEpisode = (season: number, episode: number) => {
    if (season === seasonNumber && episode === episodeNumber) return;
    saveProgress();
    setSeasonNumber(season);
    setEpisodeNumber(episode);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/watch/tv/" + detail.id + "?season=" + season + "&episode=" + episode);
    }
  };

  const year = itemYear(detail);
  const runtime = formatRuntime(detail.runtime || detail.episode_run_time?.[0]);
  const certification = fallbackCertification(detail);
  const meta = isTv
    ? year + (runtime ? " · " + runtime : "") + " · " + (detail.number_of_seasons || detail.seasons.length) + " Seasons"
    : year + (runtime ? " · " + runtime : "") + (detail.genres[0] ? " · " + detail.genres[0].name : "");
  const watched = isWatched(watchedKey(detail.kind, detail.id, isTv ? seasonNumber : undefined, isTv ? episodeNumber : undefined));
  const next = isTv ? nextEpisode(detail, seasonNumber, episodeNumber) : null;

  return (
    <div
      data-testid="watch-page"
      data-media-type={detail.kind}
      className="flex min-h-dvh w-full flex-col bg-[#05060b] text-white lg:h-dvh lg:overflow-hidden lg:flex-row"
    >
      <div className="relative flex flex-1 flex-col lg:min-h-0">
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 md:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={detailHref(detail)}
              aria-label={"Back to " + detail.title}
              title="Back"
              data-testid="player-back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white transition hover:bg-white/12"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-semibold text-white md:text-base" data-testid="player-title">{detail.title}</p>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-white/45 md:text-xs" data-testid="player-context">
                {isTv && currentEpisode ? "S" + seasonNumber + " E" + episodeNumber + " · " + currentEpisode.name : meta}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/parties"
              data-testid="player-party-link"
              className="hidden h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/80 transition hover:bg-white/12 hover:text-white sm:inline-flex"
            >
              <Users className="h-4 w-4" aria-hidden="true" /> Watch party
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

        <div
          data-testid="player-stage"
          className="relative mx-4 mb-3 h-[42vh] min-h-[220px] shrink-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-black shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:mx-5 lg:mx-5 lg:h-auto lg:min-h-0 lg:flex-1"
        >
          <iframe
            ref={iframeRef}
            key={mediaUrl}
            src={mediaUrl}
            title={"BingeAPI player: " + detail.title}
            data-testid="bingeapi-frame"
            className="absolute inset-0 h-full w-full border-0 bg-black"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            onLoad={() => setLoading(false)}
          />
          {loading ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/65 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 backdrop-blur-md">
                <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-white/75">Connecting to BingeAPI…</p>
            </div>
          ) : null}
          {playbackError ? (
            <div role="alert" data-testid="player-error" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center">
              <p className="text-base font-semibold text-white">Playback could not start</p>
              <p className="max-w-md text-sm leading-relaxed text-white/60">{playbackError}</p>
              <button type="button" onClick={() => { setPlaybackError(null); setLoading(true); if (iframeRef.current) iframeRef.current.src = mediaUrl; }} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90">
                Try again
              </button>
            </div>
          ) : null}
        </div>

        <div className="shrink-0 px-4 pb-3 md:px-5" data-testid="server-bar">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 backdrop-blur-xl lg:flex-wrap lg:overflow-visible">
            <span className="mr-1 flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
              <Server className="h-3.5 w-3.5" aria-hidden="true" /> Player
            </span>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-white bg-white px-3 py-1.5 text-xs font-semibold text-black">
              BingeAPI <span className="text-[10px] font-medium text-black/55">Auto</span>
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[11px] leading-relaxed text-white/40">
            <p data-testid="active-source-info"><span className="font-medium text-white/65">BingeAPI</span> · Automatic source selection</p>
            <p className="hidden text-white/30 sm:block">Playback, subtitles and server switching are handled inside the player.</p>
          </div>
        </div>
      </div>

      <aside
        data-testid="player-sidebar"
        className="flex h-[46vh] min-h-[320px] shrink-0 flex-col overflow-hidden border-t border-white/[0.07] bg-[#080b12] lg:h-auto lg:min-h-0 lg:w-[364px] lg:border-l lg:border-t-0 xl:w-[400px]"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isTv ? (
            <>
              <div className="border-b border-white/[0.06] px-4 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">Now playing</p>
                <h2 className="v3-display mt-1 line-clamp-1 text-xl font-extrabold tracking-tight text-white">{detail.title}</h2>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/50" data-testid="player-episode-meta">
                  <span className="font-semibold text-white/80">S{seasonNumber} E{episodeNumber}</span>
                  {currentEpisode?.name ? <span className="line-clamp-1">· {currentEpisode.name}</span> : null}
                  {currentEpisode?.runtime ? <span>· {currentEpisode.runtime}m</span> : null}
                  {currentEpisode?.air_date ? <span>· {formatDate(currentEpisode.air_date)}</span> : null}
                </p>
                {currentEpisode?.overview ? <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-white/55">{currentEpisode.overview}</p> : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/75">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" /> {rating(detail.vote_average)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/75">
                    {detail.seasons.length} season{detail.seasons.length === 1 ? "" : "s"}
                  </span>
                  <Link href={detailHref(detail)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-white/65 transition hover:bg-white/[0.06] hover:text-white">
                    View series <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#080b12]/95 px-4 py-3 backdrop-blur-xl">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">Episodes</h3>
                  <p className="truncate text-[11px] text-white/40">
                    {detail.seasons.length} seasons · {currentSeason?.episodes.length ?? 0} episodes
                  </p>
                </div>
                <select
                  data-testid="player-season-select"
                  aria-label="Select season"
                  value={seasonNumber}
                  onChange={(event) => {
                    const target = detail.seasons.find((season) => season.season_number === Number(event.target.value));
                    if (target?.episodes[0]) chooseEpisode(target.season_number, target.episodes[0].episode_number);
                  }}
                  className="v3-select h-9 rounded-full border border-white/10 bg-white/[0.06] pl-3.5 pr-8 text-xs font-medium text-white outline-none transition hover:bg-white/10"
                >
                  {detail.seasons.map((season) => (
                    <option key={season.season_number} value={season.season_number}>
                      {seasonName(season)} ({season.episode_count || season.episodes.length} eps)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 p-2" data-testid="player-episode-list">
                {currentSeason?.episodes.map((episode) => {
                  const active = episode.episode_number === episodeNumber;
                  const key = watchedKey("tv", detail.id, seasonNumber, episode.episode_number);
                  const episodeWatched = isWatched(key);
                  const still = tmdbImage(episode.still_path, "w300");
                  return (
                    <div key={episode.episode_number} className={cn("group/ep flex gap-3 rounded-xl p-2 transition", active ? "bg-white/[0.08] ring-1 ring-white/10" : "hover:bg-white/[0.04]")}>
                      <button type="button" onClick={() => chooseEpisode(seasonNumber, episode.episode_number)} aria-label={"Play episode " + episode.episode_number + ": " + episode.name} className="relative block aspect-video w-[104px] shrink-0 overflow-hidden rounded-lg bg-white/[0.05] sm:w-[132px]">
                        {still ? <img src={still} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center bg-white/[0.04] text-xl font-bold text-white/40">{episode.episode_number}</span>}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover/ep:opacity-100">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black"><Play className="ml-0.5 h-4 w-4 fill-black" aria-hidden="true" /></span>
                        </span>
                      </button>
                      <div className="min-w-0 flex-1 py-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">S{seasonNumber} · E{episode.episode_number}</p>
                          <button type="button" onClick={() => toggleWatched(key)} aria-label={episodeWatched ? "Mark as unwatched" : "Mark as watched"} aria-pressed={episodeWatched} className={cn("flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-medium transition", episodeWatched ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200" : "border-white/10 bg-white/[0.05] text-white/60 hover:bg-white/10 hover:text-white")}>
                            {episodeWatched ? <Check className="h-3 w-3" aria-hidden="true" /> : <Eye className="h-3 w-3" aria-hidden="true" />}
                          </button>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-semibold text-white">{episode.name}</p>
                        <p className="mt-1 text-[10px] text-white/40">{episode.runtime ? episode.runtime + "m" : ""}{episode.air_date ? " · " + formatDate(episode.air_date) : ""}</p>
                        {episode.overview ? <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/40">{episode.overview}</p> : null}
                        {active ? <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">Now playing</p> : null}
                      </div>
                    </div>
                  );
                })}
                {!currentSeason?.episodes.length ? <p className="px-3 py-5 text-xs text-white/45">Episode information is not available from TMDB for this season.</p> : null}
              </div>
              {next ? (
                <div className="border-t border-white/[0.06] px-4 py-3">
                  <button type="button" onClick={() => chooseEpisode(next.season, next.episode)} className="inline-flex items-center gap-2 text-xs font-semibold text-white/75 transition hover:text-white">
                    <Play className="h-3.5 w-3.5 fill-white/80" aria-hidden="true" /> Play next episode
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="border-b border-white/[0.06] px-4 py-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">Now playing</p>
              <h2 className="v3-display mt-1 text-2xl font-extrabold leading-tight tracking-tight text-white">{detail.title}</h2>
              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-medium text-white/70">
                <span>{year}</span>
                {runtime ? <span>{runtime}</span> : null}
                <span className="rounded border border-white/35 px-1 py-0.5 text-[10px] font-semibold leading-none">{certification}</span>
                <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" /> {rating(detail.vote_average)}</span>
                {detail.genres.length ? <span className="text-white/50">{detail.genres.slice(0, 3).map((genre) => genre.name).join(" · ")}</span> : null}
              </div>
              {detail.overview ? <p className="mt-3 line-clamp-5 text-xs leading-relaxed text-white/60">{detail.overview}</p> : null}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <Link href={detailHref(detail)} className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white">
                  <Info className="h-3.5 w-3.5" aria-hidden="true" /> Full details &amp; cast
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-semibold text-white/65">
                  {watched ? "Watched" : "Not watched"}
                </span>
              </div>
            </div>
          )}

          {similar.length ? (
            <section className="px-4 py-4" aria-labelledby="player-similar-heading">
              <h3 id="player-similar-heading" className="text-sm font-semibold text-white">You Might Also Like</h3>
              <div className="mt-3 space-y-1" data-testid="player-similar">
                {similar.map((item) => (
                  <Link key={item.media_type + "-" + item.id} href={detailHref(item)} className="group/sim flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[0.05]">
                    <span className="relative block aspect-[2/3] w-[52px] shrink-0 overflow-hidden rounded-lg bg-white/[0.05] ring-1 ring-white/[0.06]">
                      {tmdbImage(item.poster_path, "w185") ? <img src={tmdbImage(item.poster_path, "w185") || ""} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 block text-[13px] font-semibold text-white/90 group-hover/sim:text-white">{item.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/45">
                        {itemYear(item)} <span className="text-white/25">·</span>
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" /> {rating(item.vote_average)}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/25 transition group-hover/sim:translate-x-0.5 group-hover/sim:text-white/60" />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Eye, Play, RotateCcw, Star } from "lucide-react";
import { useLibrary } from "@/components/AppProviders";
import { cn, formatDate, rating, tmdbImage, watchHref } from "@/lib/format";
import type { Season, TitleDetail } from "@/lib/types";

/** Seasons are listed immediately; episode payloads are fetched only for the selected season. */
export function TvSeasons({ detail }: { detail: TitleDetail }) {
  const seasons = detail.seasons;
  const initial = seasons.find((s) => s.season_number === 1) || seasons[0];
  const [seasonNumber, setSeasonNumber] = useState<number>(initial?.season_number ?? 1);
  const [loadedSeasons, setLoadedSeasons] = useState<Record<number, Season>>({});
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [seasonError, setSeasonError] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const { isWatched, toggleWatched } = useLibrary();

  const selectedSummary = seasons.find((s) => s.season_number === seasonNumber) || initial;
  const season = loadedSeasons[seasonNumber] || selectedSummary;

  useEffect(() => {
    if (!selectedSummary || loadedSeasons[seasonNumber] || selectedSummary.episode_count <= 0) {
      setSeasonLoading(false);
      return;
    }
    const controller = new AbortController();
    let live = true;
    setSeasonLoading(true);
    setSeasonError("");
    window.dispatchEvent(new Event("flxtv:loading-start"));

    fetch(`/api/tv/${detail.id}/season/${seasonNumber}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Episodes could not be loaded.");
        return response.json() as Promise<{ season?: Season }>;
      })
      .then((data) => {
        if (live && data.season) setLoadedSeasons((current) => ({ ...current, [seasonNumber]: data.season! }));
      })
      .catch((error: unknown) => {
        if (!live || (error instanceof DOMException && error.name === "AbortError")) return;
        setSeasonError(error instanceof Error ? error.message : "Episodes could not be loaded.");
      })
      .finally(() => {
        window.dispatchEvent(new Event("flxtv:loading-end"));
        if (live) setSeasonLoading(false);
      });

    return () => {
      live = false;
      controller.abort();
    };
  }, [detail.id, seasonNumber, selectedSummary, loadedSeasons, retryTick]);

  if (!seasons.length) return null;

  return (
    <section className="v3-gutter relative py-4 md:py-5" data-testid="tv-seasons">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 md:mb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white md:text-[22px]">Episodes</h2>
          <p className="mt-0.5 text-xs text-white/45">
            {season.episode_count || season.episodes.length} episode{(season.episode_count || season.episodes.length) === 1 ? "" : "s"} ·{" "}
            {detail.number_of_seasons || seasons.length} season{(detail.number_of_seasons || seasons.length) === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="season-select" className="text-[11px] font-semibold uppercase tracking-wider text-white/45">Season</label>
          <select
            id="season-select"
            data-testid="season-select"
            value={seasonNumber}
            onChange={(event) => setSeasonNumber(Number(event.target.value))}
            className="v3-select rounded-full border border-white/10 bg-white/[0.06] py-2 pl-4 text-sm font-medium text-white outline-none transition hover:bg-white/[0.1]"
          >
            {seasons.map((item) => (
              <option key={item.season_number} value={item.season_number}>
                {item.season_number === 0 ? "Specials" : `Season ${item.season_number}`} ({item.episode_count} eps)
              </option>
            ))}
          </select>
        </div>
      </div>

      {season.overview ? <p className="mb-4 max-w-3xl text-sm text-white/55">{season.overview}</p> : null}

      {seasonLoading ? (
        <div className="grid gap-3 lg:grid-cols-2" role="status" aria-label="Loading episodes">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="v3-shimmer h-28 rounded-2xl bg-white/[0.04]" />)}
        </div>
      ) : seasonError ? (
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-4 text-sm text-white/65" role="status">
          <span className="min-w-0 flex-1">{seasonError}</span>
          <button type="button" onClick={() => setRetryTick((value) => value + 1)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10">
            <RotateCcw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      ) : season.episodes.length ? (
        <div key={season.season_number} className="v3-fade-in grid gap-3 lg:grid-cols-2">
          {season.episodes.map((episode) => {
            const key = `tv:${detail.id}:${season.season_number}:${episode.episode_number}`;
            const watched = isWatched(key);
            const still = tmdbImage(episode.still_path, "w300");
            const href = watchHref(detail, { season: season.season_number, episode: episode.episode_number });
            return (
              <article key={episode.episode_number} data-testid="episode-card" data-episode={episode.episode_number} className="group/ep relative flex gap-3 overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3 backdrop-blur-sm transition hover:border-white/[0.14] hover:bg-white/[0.06]">
                <Link href={href} prefetch={false} aria-label={`Play episode ${episode.episode_number}: ${episode.name}`} className="relative block aspect-video w-[120px] shrink-0 overflow-hidden rounded-xl bg-white/[0.05] sm:w-[168px]">
                  {still ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={still} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-300 group-hover/ep:scale-105" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(251,191,36,0.2),transparent_60%),linear-gradient(160deg,#1f2937,#0b0e15)] text-2xl font-bold text-white/30">{episode.episode_number}</span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover/ep:opacity-100">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black"><Play className="ml-0.5 h-4 w-4 fill-black" aria-hidden="true" /></span>
                  </span>
                </Link>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">S{season.season_number} · E{episode.episode_number}</p>
                    <button type="button" data-testid="mark-watched" aria-pressed={watched} aria-label={watched ? `Mark ${episode.name} as unwatched` : `Mark ${episode.name} as watched`} onClick={() => toggleWatched(key)} className={cn("flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition", watched ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200" : "border-white/10 bg-white/[0.05] text-white/60 hover:bg-white/10 hover:text-white")}>
                      {watched ? <Check className="h-3 w-3" aria-hidden="true" /> : <Eye className="h-3 w-3" aria-hidden="true" />}
                      <span className="hidden sm:inline">{watched ? "Watched" : "Mark watched"}</span>
                    </button>
                  </div>
                  <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-white">{episode.name}</h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/45">
                    {episode.runtime ? <span>{episode.runtime}m</span> : null}
                    {episode.air_date ? <span>{formatDate(episode.air_date)}</span> : null}
                    {episode.vote_average ? <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />{rating(episode.vote_average)}</span> : null}
                  </p>
                  {episode.overview ? <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/60">{episode.overview}</p> : null}
                  <Link href={href} prefetch={false} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-white/85 transition hover:text-white">
                    <Play className="h-3.5 w-3.5 fill-white/85" aria-hidden="true" /> Watch episode
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-6 text-sm text-white/45">
          Episode details are not available for this season yet.
        </p>
      )}
    </section>
  );
}

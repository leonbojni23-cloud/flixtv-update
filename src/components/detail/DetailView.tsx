"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Play, Plus, Star } from "lucide-react";
import { useLibrary, useSettings } from "@/components/AppProviders";
import { Faq } from "@/components/ui/Faq";
import { PosterCard } from "@/components/ui/PosterCard";
import { Row } from "@/components/ui/Row";
import { TrailerModal } from "@/components/ui/TrailerModal";
import { buildFaqEntries } from "@/lib/faq";
import {
  cn,
  fallbackCertification,
  formatDate,
  formatRuntime,
  initials,
  languageName,
  rating,
  tmdbImage,
  watchHref,
} from "@/lib/format";
import type { CatalogItem, TitleDetail, VideoItem } from "@/lib/types";
import { TvSeasons } from "./TvSeasons";

interface DetailViewProps {
  detail: TitleDetail;
  similar: CatalogItem[];
}

function buildFacts(detail: TitleDetail, isTv: boolean, movieEndTime = ""): { label: string; value: string }[] {
  if (isTv) {
    if (detail.info && detail.info.length) return detail.info.slice(0, 8);
    const facts: { label: string; value: string }[] = [];
    if (detail.status) facts.push({ label: "Status", value: detail.status });
    facts.push({ label: "Language", value: languageName(detail.original_language) });
    if (detail.first_air_date) facts.push({ label: "First Aired", value: formatDate(detail.first_air_date) });
    if (detail.last_air_date) facts.push({ label: "Last Aired", value: formatDate(detail.last_air_date) });
    facts.push({ label: "Seasons", value: String(detail.number_of_seasons || detail.seasons.length || 1) });
    const episodes =
      detail.number_of_episodes ||
      detail.seasons.reduce((n, s) => n + (s.episode_count || s.episodes.length), 0);
    if (episodes) facts.push({ label: "Episodes", value: String(episodes) });
    return facts;
  }
  const facts: { label: string; value: string }[] = [];
  const runtime = formatRuntime(detail.runtime);
  facts.push({
    label: "Runtime",
    value: [runtime, movieEndTime].filter(Boolean).join(" · ") || "—",
  });
  facts.push({ label: "Language", value: languageName(detail.original_language) });
  facts.push({ label: "Release Date", value: formatDate(detail.release_date) });
  if (detail.status && detail.status !== "Released") facts.push({ label: "Status", value: detail.status });
  return facts;
}

export function DetailView({ detail, similar }: DetailViewProps) {
  const isTv = detail.kind === "tv";
  const { settings } = useSettings();
  const { isInWatchlist, toggleWatchlist } = useLibrary();
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [movieEndTime, setMovieEndTime] = useState("");

  const inList = isInWatchlist(detail.kind, detail.id);
  const backdrop = tmdbImage(detail.backdrop_path, "w1280") || tmdbImage(detail.poster_path, "w780");
  const logoUrl = settings.imageLogos ? tmdbImage(detail.logo_path, "w780") : null;
  const showLogo = Boolean(logoUrl) && !logoFailed;
  const year = String((isTv ? detail.first_air_date : detail.release_date) || "").slice(0, 4) || "TBA";
  const runtime = formatRuntime(detail.runtime);
  const cert = fallbackCertification(detail);
  const directors = detail.credits.crew.filter((c) => c.job === "Director").map((c) => c.name);
  const creators = (detail.created_by || []).map((c) => c.name);
  const primaryTrailer =
    detail.trailerKey || detail.videos.find((v) => v.type === "Trailer")?.key || detail.videos[0]?.key || null;
  const canTrailer = Boolean(primaryTrailer) && settings.trailers;
  useEffect(() => {
    if (isTv || !detail.runtime || detail.runtime <= 0) {
      setMovieEndTime("");
      return;
    }
    const updateEndTime = () => {
      const end = new Date(Date.now() + detail.runtime! * 60_000);
      setMovieEndTime("Ends: " + end.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }));
    };
    updateEndTime();
    const timer = window.setInterval(updateEndTime, 60_000);
    return () => window.clearInterval(timer);
  }, [detail.id, detail.runtime, isTv]);

  const facts = buildFacts(detail, isTv, movieEndTime);
  const companies = (detail.companies || []).filter((c) => c.logo_path).slice(0, 4);
  const cast = detail.credits.cast.slice(0, 20);
  const videos: VideoItem[] = detail.videos.filter((v) => v.site === "YouTube" && v.key).slice(0, 12);
  const faqEntries = useMemo(() => buildFaqEntries(detail), [detail]);

  const firstSeason = detail.seasons.find((s) => s.season_number === 1) || detail.seasons[0];
  const playHref = watchHref(
    detail,
    isTv ? { season: firstSeason?.season_number ?? 1, episode: 1 } : undefined
  );

  const toggleList = () => {
    toggleWatchlist({
      id: detail.id,
      media_type: detail.kind,
      title: detail.title,
      poster_path: detail.poster_path,
      vote_average: detail.vote_average,
      release_date: detail.release_date ?? null,
      first_air_date: detail.first_air_date ?? null,
    });
  };

  return (
    <div className="text-white" data-testid="detail-page">
      {/* ------------------------------ Hero ------------------------------ */}
      <section className="relative w-full">
        <div className="v3-hero-mask pointer-events-none absolute inset-y-0 right-0 h-[92vh] max-h-[960px] w-full md:w-[78%]">
          {backdrop ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={backdrop}
              alt=""
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
          ) : null}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#05060b] via-transparent to-black/20" />
        <div className="v3-gutter relative z-10 flex min-h-[min(86vh,960px)] flex-col justify-end pb-10 pt-28">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[680px]">
              <h1 className="sr-only">{detail.title}</h1>
              {showLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl || ""}
                  alt={detail.title}
                  data-testid="detail-logo"
                  draggable={false}
                  className="mb-5 h-auto max-h-[100px] w-auto max-w-[min(82vw,480px)] object-contain object-left drop-shadow-[0_8px_30px_rgba(0,0,0,0.65)] md:max-h-[150px]"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <p
                  data-testid="detail-title"
                  className="v3-display mb-5 text-4xl font-extrabold leading-[1.02] tracking-tight text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.65)] sm:text-5xl md:text-6xl"
                >
                  {detail.title}
                </p>
              )}

              {detail.genres.length ? (
                <p
                  className="mb-5 flex flex-wrap items-center gap-x-2 text-[17px] font-semibold text-white/90"
                  data-testid="detail-genres"
                >
                  {detail.genres.slice(0, 4).map((g, i) => (
                    <span key={`${g.id}-${g.name}`} className="flex items-center gap-2">
                      {i > 0 ? <span className="h-1 w-1 rounded-full bg-white/50" aria-hidden="true" /> : null}
                      {g.name}
                    </span>
                  ))}
                </p>
              ) : null}

              <div className="mb-5 flex flex-wrap items-center gap-3">
                <Link
                  href={playHref}
                  data-testid="detail-play"
                  className="flex h-11 items-center gap-2 rounded-full bg-white px-6 text-base font-semibold text-black shadow-[0_8px_30px_rgba(255,255,255,0.18)] transition hover:scale-[1.03] hover:bg-white/90 active:scale-[0.98]"
                >
                  <Play className="h-5 w-5 fill-black" aria-hidden="true" />
                  Play
                </Link>
                <button
                  type="button"
                  onClick={toggleList}
                  aria-label={inList ? "Remove from My List" : "Add to My List"}
                  aria-pressed={inList}
                  data-testid="detail-watchlist"
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-xl transition",
                    inList
                      ? "border-amber-300/40 bg-amber-400 text-black hover:bg-amber-300"
                      : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  {inList ? (
                    <Check className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
                {canTrailer ? (
                  <button
                    type="button"
                    aria-label="Watch trailer"
                    data-testid="detail-trailer"
                    onClick={() => setTrailerKey(primaryTrailer)}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
                  >
                    <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div
                className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] font-medium text-white/90"
                data-testid="detail-meta"
              >
                <span>{year}</span>
                {runtime ? <span>{runtime}</span> : null}
                {isTv ? (
                  <span>
                    {(detail.number_of_seasons || detail.seasons.length || 1)}{" "}
                    Season{(detail.number_of_seasons || detail.seasons.length || 1) === 1 ? "" : "s"}
                  </span>
                ) : null}
                <span className="rounded-md border border-white/40 px-1.5 py-0.5 text-xs font-semibold leading-none">
                  {cert}
                </span>
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {rating(detail.vote_average)}
                </span>
                {detail.vote_count ? (
                  <span className="text-white/45">
                    ({detail.vote_count.toLocaleString("en-US")} votes)
                  </span>
                ) : null}
                {isTv && detail.status ? (
                  <span className="rounded-md border border-white/20 px-1.5 py-0.5 text-xs font-medium text-white/75">
                    {detail.status}
                  </span>
                ) : null}
              </div>

              {(isTv ? creators : directors).length ? (
                <p className="mb-3 text-[15px] text-white/60">
                  {isTv ? "Created by" : "Directors"}:{" "}
                  <span className="text-white/90">{(isTv ? creators : directors).join(", ")}</span>
                </p>
              ) : null}

              {detail.tagline ? (
                <p className="mb-2 text-sm italic text-amber-200/80">“{detail.tagline}”</p>
              ) : null}

              <div className="max-w-[620px]">
                {settings.spoilerFree ? (
                  <p className="text-sm italic leading-relaxed text-white/55 md:text-[15px]">
                    Synopsis hidden — spoiler-free mode is on.
                  </p>
                ) : detail.overview ? (
                  <p
                    className="line-clamp-2 text-sm leading-relaxed text-white/80 md:text-[15px]"
                    data-testid="detail-overview"
                  >
                    {detail.overview}
                  </p>
                ) : null}
              </div>
            </div>

            <aside className="relative w-full shrink-0 lg:w-[280px]">
              <dl
                className="overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.04] text-xs backdrop-blur-sm"
                data-testid="detail-facts"
              >
                {facts.map((f, i) => (
                  <div
                    key={f.label}
                    className={cn(
                      "flex items-center justify-between gap-4 px-4 py-2.5",
                      i > 0 && "border-t border-white/[0.06]"
                    )}
                  >
                    <dt className="text-white/45">{f.label}</dt>
                    <dd className="text-right font-medium text-white/85">{f.value}</dd>
                  </div>
                ))}
              </dl>
              {companies.length ? (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-x-7 gap-y-4 lg:justify-start">
                  {companies.map((c) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={c.id}
                      src={tmdbImage(c.logo_path, "w185") || ""}
                      alt={c.name}
                      title={c.name}
                      loading="lazy"
                      className="h-8 w-auto max-w-[120px] object-contain opacity-80"
                    />
                  ))}
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </section>

      {/* ------------------------------ Cast ------------------------------ */}
      {cast.length ? (
        <Row title="Cast" testId="row-cast" scrollerClassName="gap-5 md:gap-8">
          {cast.map((person) => {
            const profile = tmdbImage(person.profile_path, "w185");
            return (
              <div
                key={`${person.id}-${person.order ?? 0}`}
                className="flex w-[96px] shrink-0 flex-col items-center text-center md:w-[112px]"
                data-testid="cast-card"
              >
                <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
                  {profile ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile}
                      alt={person.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-white/50">
                      {initials(person.name)}
                    </span>
                  )}
                </div>
                <p className="line-clamp-1 text-sm font-semibold text-white">{person.name}</p>
                <p className="line-clamp-1 text-xs text-white/50">{person.character || "—"}</p>
              </div>
            );
          })}
        </Row>
      ) : null}

      {/* --------------------------- TV episodes --------------------------- */}
      {isTv ? <TvSeasons detail={detail} /> : null}

      {/* ----------------------------- Trailers ---------------------------- */}
      {videos.length && settings.trailers ? (
        <Row title="Trailers" testId="row-trailers">
          {videos.map((v) => (
            <button
              key={v.key}
              type="button"
              data-testid="trailer-thumb"
              onClick={() => setTrailerKey(v.key)}
              className="group/tr w-[260px] shrink-0 text-left md:w-[320px]"
            >
              <div className="relative aspect-video overflow-hidden rounded-xl bg-white/[0.05] shadow-xl shadow-black/40 transition duration-300 group-hover/tr:-translate-y-1 group-hover/tr:shadow-black/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://i.ytimg.com/vi/${v.key}/hqdefault.jpg`}
                  alt={v.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black transition group-hover/tr:scale-110">
                    <Play className="ml-0.5 h-5 w-5 fill-black" aria-hidden="true" />
                  </span>
                </span>
                <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/85">
                  {v.type}
                </span>
              </div>
              <p className="mt-2 line-clamp-1 text-sm font-medium text-white/85 group-hover/tr:text-white">
                {v.name}
              </p>
            </button>
          ))}
        </Row>
      ) : null}

      {/* --------------------------- You might like ------------------------ */}
      {similar.length ? (
        <Row title="You Might Also Like" testId="row-similar">
          {similar.map((item) => (
            <div key={`${item.media_type}-${item.id}`} className="w-[136px] shrink-0 md:w-[178px] xl:w-[196px]">
              <PosterCard item={item} />
            </div>
          ))}
        </Row>
      ) : null}

      {/* -------------------------------- FAQ ------------------------------ */}
      <Faq entries={faqEntries} heading={`FAQ about ${detail.title}`} />

      <TrailerModal trailerKey={trailerKey} title={detail.title} onClose={() => setTrailerKey(null)} />
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Info, Play, Plus, Star } from "lucide-react";
import { useLibrary, useSettings } from "@/components/AppProviders";
import { TrailerModal } from "@/components/ui/TrailerModal";
import { cn, detailHref, formatRuntime, rating, tmdbImage, watchHref } from "@/lib/format";
import type { MediaType } from "@/lib/types";

export interface HeroSlide {
  id: number;
  media_type: MediaType;
  title: string;
  overview: string;
  backdrop_path: string | null;
  poster_path: string | null;
  logo_path: string | null;
  vote_average: number;
  vote_count?: number;
  release_date?: string | null;
  first_air_date?: string | null;
  genres?: { id: number; name: string }[];
  trailer_key: string | null;
  certification?: string | null;
  runtime?: number | null;
}

const SLIDE_MS = 8000;

export function Hero({ slides }: { slides: HeroSlide[] }) {
  const count = slides.length;
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [failedLogoKey, setFailedLogoKey] = useState<string | null>(null);
  const { settings, hydrated } = useSettings();
  const { isInWatchlist, toggleWatchlist } = useLibrary();

  const reduceMotion =
    (hydrated && settings.reduceMotion) ||
    (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const autoPaused = paused || reduceMotion || count <= 1;

  // Auto-advance timer that can pause/resume without losing the elapsed time.
  const remainingRef = useRef(SLIDE_MS);
  const startedAtRef = useRef(0);
  const resetRef = useRef(false);
  const finishRef = useRef(false);
  const scopedCycleRef = useRef(cycle);

  const select = useCallback(
    (index: number) => {
      resetRef.current = true;
      setActive(((index % count) + count) % count);
      setCycle((c) => c + 1);
    },
    [count]
  );

  useEffect(() => {
    if (autoPaused) return;
    if (resetRef.current || finishRef.current) {
      resetRef.current = false;
      finishRef.current = false;
      remainingRef.current = SLIDE_MS;
    }
    startedAtRef.current = Date.now();
    const id = window.setTimeout(() => {
      finishRef.current = true;
      scopedCycleRef.current += 1;
      setActive((a) => (a + 1) % count);
      setCycle((c) => c + 1);
    }, remainingRef.current);
    return () => {
      window.clearTimeout(id);
      if (!resetRef.current && !finishRef.current) {
        remainingRef.current = Math.max(250, remainingRef.current - (Date.now() - startedAtRef.current));
      }
    };
  }, [autoPaused, active, count]);

  // Reset remaining time if the slide list changes (e.g. navigation).
  useEffect(() => {
    remainingRef.current = SLIDE_MS;
    setActive(0);
  }, [count]);

  const paletteSlide = count ? slides[Math.min(active, count - 1)] : null;
  useEffect(() => {
    if (!paletteSlide) return;
    const src = tmdbImage(paletteSlide.backdrop_path, "w1280") || tmdbImage(paletteSlide.poster_path, "w780");
    if (!src) return;
    let cancelled = false;
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 36; canvas.height = 24;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let red = 0, green = 0, blue = 0, total = 0;
        for (let i = 0; i < pixels.length; i += 16) {
          const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], alpha = pixels[i + 3] / 255;
          const max = Math.max(r, g, b), min = Math.min(r, g, b), brightness = max / 255;
          if (alpha < 0.5 || brightness < 0.16) continue;
          const saturation = max === 0 ? 0 : (max - min) / max;
          const weight = alpha * (0.25 + saturation) * brightness;
          red += r * weight; green += g * weight; blue += b * weight; total += weight;
        }
        if (total > 0) window.dispatchEvent(new CustomEvent("flxtv:hero-palette", {
          detail: { r: Math.round(red / total), g: Math.round(green / total), b: Math.round(blue / total) },
        }));
      } catch { /* Keep the last safe palette if the CDN blocks pixel access. */ }
    };
    image.src = src;
    return () => { cancelled = true; image.onload = null; };
  }, [paletteSlide?.backdrop_path, paletteSlide?.poster_path]);

  if (!count) return null;

  const index = Math.min(active, count - 1);
  const slide = slides[index];
  const isTv = slide.media_type === "tv";
  const slideKey = slide.media_type + "-" + slide.id;
  const logoUrl = tmdbImage(slide.logo_path, "w500");
  const showLogo = Boolean(logoUrl) && failedLogoKey !== slideKey;
  const dateStr = (isTv ? slide.first_air_date : slide.release_date) || slide.first_air_date || slide.release_date;
  const year = dateStr ? String(dateStr).slice(0, 4) : "TBA";
  const genres = (slide.genres || []).slice(0, 3);
  const runtime = formatRuntime(slide.runtime);
  const inList = isInWatchlist(slide.media_type, slide.id);
  const hasTrailer = Boolean(slide.trailer_key && settings.trailers);

  const toggleList = () => {
    toggleWatchlist({
      id: slide.id,
      media_type: slide.media_type,
      title: slide.title,
      poster_path: slide.poster_path,
      vote_average: slide.vote_average,
      release_date: slide.release_date ?? null,
      first_air_date: slide.first_air_date ?? null,
    });
  };

  return (
    <section
      data-testid="hero"
      aria-roledescription="carousel"
      aria-label="Featured titles"
      className={cn(
        "relative h-[86vh] max-h-[940px] min-h-[560px] w-full overflow-hidden",
        paused && "v3-dot-paused"
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Cross-fading backdrops */}
      {slides.map((s, i) => {
        const bg = tmdbImage(s.backdrop_path, "w1280") || tmdbImage(s.poster_path, "w780");
        return (
          <div
            key={`${s.media_type}-${s.id}`}
            aria-hidden="true"
            className={cn(
              "v3-hero-bg absolute inset-0",
              i === index ? "is-active opacity-100" : "opacity-0"
            )}
          >
            {bg ? (
              <div className="v3-hero-mask absolute inset-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bg}
                  alt=""
                  draggable={false}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "low"}
                  decoding="async"
                  className="h-full w-full object-cover object-[center_32%]"
                />
              </div>
            ) : null}
            <div className="v3-hero-shade pointer-events-none absolute inset-0" />
          </div>
        );
      })}

      {/* Slide content */}
      <div className="absolute inset-x-0 bottom-0 z-20">
        <div className="v3-gutter pb-[15vh] md:pb-[17vh]">
          <div key={`${slide.media_type}-${slide.id}`} className="v3-fade-in max-w-[680px]" data-testid="hero-content">
            <h1 className="sr-only">{slide.title}</h1>
            {showLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl || ""}
                alt={slide.title}
                data-testid="hero-logo"
                draggable={false}
                className="v3-hero-title-logo mb-[15px] h-auto max-h-[118px] w-auto max-w-[min(390px,48vw)] object-contain object-left drop-shadow-[0_4px_22px_rgba(0,0,0,0.44)]"
                onError={() => setFailedLogoKey(slideKey)}
              />
            ) : (
              <p
                data-testid="hero-title"
                className="v3-display mb-4 text-4xl font-extrabold leading-[1.02] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)] sm:text-5xl md:mb-5 md:text-6xl lg:text-7xl"
              >
                {slide.title}
              </p>
            )}

            <div className="mb-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[14px] font-semibold text-white/90 md:text-[15px]">
              <span className="flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                {rating(slide.vote_average)}
              </span>
              <Dot />
              <span>{year}</span>
              {slide.certification ? (
                <>
                  <Dot />
                  <span className="rounded-md border border-white/40 px-1.5 py-0.5 text-[11px] font-semibold leading-none">
                    {slide.certification}
                  </span>
                </>
              ) : null}
              {runtime ? (
                <>
                  <Dot />
                  <span>{runtime}</span>
                </>
              ) : null}
              {genres.length ? (
                <>
                  <Dot />
                  <span className="text-white/80">{genres.map((g) => g.name).join(" · ")}</span>
                </>
              ) : null}
            </div>

            {slide.overview ? (
              settings.spoilerFree ? (
                <p className="mb-5 max-w-[560px] text-sm italic text-white/55 md:text-[15px]">
                  Synopsis hidden — spoiler-free mode is on.
                </p>
              ) : (
                <p className="mb-5 line-clamp-3 max-w-[560px] text-sm leading-relaxed text-white/80 md:text-[15px]">
                  {slide.overview}
                </p>
              )
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={watchHref(slide, isTv ? { season: 1, episode: 1 } : undefined)}
                data-testid="hero-play"
                className="flex h-12 w-[150px] items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-black shadow-[0_8px_30px_rgba(255,255,255,0.18)] transition hover:scale-[1.03] hover:bg-white/90 active:scale-[0.98]"
              >
                <Play className="h-5 w-5 fill-black" aria-hidden="true" />
                Play
              </Link>
              <Link
                href={detailHref(slide)}
                data-testid="hero-more-info"
                className="v3-glass flex h-12 w-[150px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold text-white transition hover:bg-white/15"
              >
                <Info className="h-5 w-5" aria-hidden="true" />
                More Info
              </Link>
              <button
                type="button"
                onClick={toggleList}
                aria-label={inList ? `Remove ${slide.title} from My List` : `Add ${slide.title} to My List`}
                aria-pressed={inList}
                data-testid="hero-watchlist"
                className={cn(
                  "flex h-12 w-[150px] items-center justify-center gap-2 rounded-full border px-5 text-[15px] font-semibold backdrop-blur-xl transition",
                  inList
                    ? "border-amber-300/40 bg-amber-400 text-black hover:bg-amber-300"
                    : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                )}
              >
                {inList ? <Check className="h-5 w-5" aria-hidden="true" /> : <Plus className="h-5 w-5" aria-hidden="true" />}
                {inList ? "In My List" : "Add to List"}
              </button>
              {hasTrailer ? (
                <button
                  type="button"
                  onClick={() => setTrailerKey(slide.trailer_key)}
                  aria-label={`Watch trailer for ${slide.title}`}
                  data-testid="hero-trailer"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
                >
                  <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Slide indicators */}
      {count > 1 ? (
        <div
          role="tablist"
          aria-label="Choose featured title"
          className="absolute bottom-[12vh] right-[var(--v3-gutter)] z-30 flex items-center gap-2 md:bottom-[15vh]"
        >
          {slides.map((s, i) => {
            const isActive = i === index;
            return (
              <button
                key={`${s.media_type}-${s.id}`}
                type="button"
                role="tab"
                data-testid="hero-dot"
                aria-selected={isActive}
                aria-label={`Slide ${i + 1}: ${s.title}`}
                onClick={() => select(i)}
                className={cn(
                  "relative h-1.5 overflow-hidden rounded-full transition-all duration-300",
                  isActive ? "w-9 bg-white/25" : "w-4 bg-white/25 hover:bg-white/45"
                )}
              >
                {isActive ? (
                  <span
                    key={`${scopedCycleRef.current}-${cycle}`}
                    className="v3-dot-fill absolute inset-0 rounded-full bg-white"
                    style={{ animationDuration: `${SLIDE_MS}ms` }}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <TrailerModal trailerKey={trailerKey} title={slide.title} onClose={() => setTrailerKey(null)} />
    </section>
  );
}

function Dot() {
  return <span aria-hidden="true" className="h-1 w-1 rounded-full bg-white/50" />;
}

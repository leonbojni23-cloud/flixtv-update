"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Info, Play, Plus, Star } from "lucide-react";
import { useLibrary, useSettings } from "@/components/AppProviders";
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

interface PaletteColor {
  r: number;
  g: number;
  b: number;
}

/** Extract up to three distinct, weighted color notes from a tiny image sample. */
function extractHeroPalette(image: HTMLImageElement): PaletteColor[] {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 30;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const bins = new Map<number, { r: number; g: number; b: number; weight: number }>();

  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    if (alpha < 0.45) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const brightness = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (brightness < 0.055 || brightness > 0.95) continue;

    const saturation = max === 0 ? 0 : (max - min) / max;
    const midtone = 1 - Math.min(1, Math.abs(brightness - 0.46) / 0.46);
    const weight = alpha * (0.32 + saturation * 1.05) * (0.62 + midtone * 0.38);
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
    bin.weight += weight;
    bins.set(key, bin);
  }

  const candidates = Array.from(bins.values())
    .filter((bin) => bin.weight > 0)
    .map((bin) => ({
      r: Math.round(bin.r / bin.weight),
      g: Math.round(bin.g / bin.weight),
      b: Math.round(bin.b / bin.weight),
      weight: bin.weight,
    }))
    .sort((a, b) => b.weight - a.weight);

  const selected: PaletteColor[] = [];
  const remaining = [...candidates];
  while (selected.length < 3 && remaining.length) {
    let bestIndex = -1;
    let bestScore = -1;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const distance = selected.length
        ? Math.min(...selected.map((color) => Math.hypot(
            candidate.r - color.r,
            candidate.g - color.g,
            candidate.b - color.b
          )))
        : 255;
      if (selected.length && distance < 48) continue;
      const score = candidate.weight * Math.min(1, distance / 110);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    if (bestIndex < 0) break;
    const [chosen] = remaining.splice(bestIndex, 1);
    selected.push({ r: chosen.r, g: chosen.g, b: chosen.b });
  }

  return selected;
}

const SLIDE_MS = 8000;

export function Hero({ slides }: { slides: HeroSlide[] }) {
  const count = slides.length;
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);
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
  const paletteAnimationRef = useRef<number | null>(null);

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
    const root = document.documentElement;
    const rootStyle = root.style;
    if (paletteAnimationRef.current !== null) {
      window.cancelAnimationFrame(paletteAnimationRef.current);
      paletteAnimationRef.current = null;
    }
    if (!paletteSlide) {
      rootStyle.setProperty("--flxtv-hero-artwork", "none");
      return;
    }

    const src = tmdbImage(paletteSlide.backdrop_path, "w1280") || tmdbImage(paletteSlide.poster_path, "w780");
    if (!src) {
      rootStyle.setProperty("--flxtv-hero-artwork", "none");
      return;
    }

    // Preload first, then tell the global background to cross-fade to this artwork.
    // This avoids changing a CSS background-image directly, which cannot be transitioned.
    let cancelled = false;
    const artworkPreload = new window.Image();
    artworkPreload.onload = () => {
      if (cancelled) return;
      window.dispatchEvent(new CustomEvent("flxtv:hero-artwork", { detail: { src } }));
    };
    artworkPreload.onerror = () => {
      // Keep the previous artwork in place if the next backdrop cannot load.
    };
    artworkPreload.src = src;

    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      if (cancelled) return;
      try {
        const colors = extractHeroPalette(image);
        if (!colors.length) return;

        const selected = [
          colors[0],
          colors[1] || colors[0],
          colors[2] || colors[1] || colors[0],
        ];
        const alpha = [0.19, 0.125, 0.09];
        const computed = window.getComputedStyle(root);
        const starts = selected.map((_, index) => {
          const value = computed.getPropertyValue("--flxtv-hero-color-" + (index + 1));
          const match = value.match(/[\\d.]+/g);
          return match && match.length >= 3
            ? { r: Number(match[0]), g: Number(match[1]), b: Number(match[2]) }
            : { r: 108, g: 112, b: 130 };
        });
        const startedAt = performance.now();
        const duration = 5200;
        const animatePalette = (now: number) => {
          const progress = Math.min(1, (now - startedAt) / duration);
          // Smooth ease-in-out: no sudden color jump when a new Hero slide appears.
          const eased = progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
          selected.forEach((color, index) => {
            const from = starts[index];
            const r = Math.round(from.r + (color.r - from.r) * eased);
            const g = Math.round(from.g + (color.g - from.g) * eased);
            const b = Math.round(from.b + (color.b - from.b) * eased);
            rootStyle.setProperty(
              "--flxtv-hero-color-" + (index + 1),
              "rgba(" + r + ", " + g + ", " + b + ", " + alpha[index] + ")"
            );
          });
          if (progress < 1 && !cancelled) {
            paletteAnimationRef.current = window.requestAnimationFrame(animatePalette);
          } else {
            paletteAnimationRef.current = null;
          }
        };
        paletteAnimationRef.current = window.requestAnimationFrame(animatePalette);
      } catch {
        // The blurred CSS artwork remains the reliable color source if CORS blocks sampling.
      }
    };
    image.onerror = () => {
      // The CSS artwork layer still attempts to load the same URL without canvas access.
    };
    image.src = src;

    return () => {
      cancelled = true;
      if (paletteAnimationRef.current !== null) {
        window.cancelAnimationFrame(paletteAnimationRef.current);
        paletteAnimationRef.current = null;
      }
      artworkPreload.onload = null;
      artworkPreload.onerror = null;
      image.onload = null;
      image.onerror = null;
    };
  }, [paletteSlide?.id, paletteSlide?.media_type, paletteSlide?.backdrop_path, paletteSlide?.poster_path]);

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
              <div className="v3-hero-utility-group" role="group" aria-label="Title actions">
                <button
                  type="button"
                  onClick={toggleList}
                  aria-label={inList ? `Remove ${slide.title} from My List` : `Add ${slide.title} to My List`}
                  aria-pressed={inList}
                  data-testid="hero-watchlist"
                  className={cn("v3-hero-utility-button", inList && "is-saved")}
                >
                  {inList ? <Check className="h-[22px] w-[22px]" aria-hidden="true" /> : <Plus className="h-[22px] w-[22px]" aria-hidden="true" />}
                </button>
                <span className="v3-hero-utility-divider" aria-hidden="true" />
                <Link
                  href={detailHref(slide)}
                  data-testid="hero-more-info"
                  aria-label={`More information about ${slide.title}`}
                  className="v3-hero-utility-button"
                >
                  <Info className="h-[22px] w-[22px]" aria-hidden="true" />
                </Link>
              </div>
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

    </section>
  );
}

function Dot() {
  return <span aria-hidden="true" className="h-1 w-1 rounded-full bg-white/50" />;
}

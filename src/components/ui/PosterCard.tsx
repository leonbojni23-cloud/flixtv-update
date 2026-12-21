"use client";

import Link from "next/link";
import { Check, Film, Play, Plus, Star } from "lucide-react";
import { useLibrary } from "@/components/AppProviders";
import { cn, detailHref, itemYear, rating, tmdbImage, watchHref } from "@/lib/format";
import type { MediaType } from "@/lib/types";

export interface PosterItem {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  vote_average?: number;
  release_date?: string | null;
  first_air_date?: string | null;
}

interface PosterCardProps {
  item: PosterItem;
  /** Show the quick "add to My List" button on hover (default true). */
  quickAdd?: boolean;
  /** Optional watch link override (e.g. resume an episode). */
  watchHrefOverride?: string;
  /** 0..1 progress bar rendered at the bottom of the poster. */
  progress?: number;
  /** Small note rendered in the hover overlay under the meta line. */
  overlayNote?: string;
  /** Extra classes for the poster box itself. */
  className?: string;
  /** Force the poster image to eager-load (first row). */
  priority?: boolean;
}

/**
 * Poster card with the exact hover overlay from the reference site:
 * poster → dark veil → stretched detail link → centered play button + title + year/rating.
 * A small quick-add button appears on hover/focus as an extra convenience.
 */
export function PosterCard({
  item,
  quickAdd = true,
  watchHrefOverride,
  progress,
  overlayNote,
  className,
  priority,
}: PosterCardProps) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();
  const inList = isInWatchlist(item.media_type, item.id);
  const posterUrl = tmdbImage(item.poster_path, "w342");
  const detailLink = detailHref(item);
  const playHref = watchHrefOverride || watchHref(item);
  const href = watchHrefOverride ? playHref : detailLink;
  const year = itemYear(item);
  const score = rating(item.vote_average);

  return (
    <div
      data-testid="poster-card"
      data-media-id={item.id}
      data-media-type={item.media_type}
      className={cn(
        "group/poster relative block aspect-[2/3] overflow-hidden rounded-xl bg-white/[0.04] shadow-xl shadow-black/40 transition duration-300 ease-out hover:-translate-y-1 hover:scale-[1.035] hover:shadow-black/60 focus-within:ring-2 focus-within:ring-white/60",
        className
      )}
    >
      {posterUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={item.title}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          className="absolute inset-0 h-full w-full object-cover"
          src={posterUrl}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,rgba(251,191,36,0.25),transparent_55%),linear-gradient(160deg,#1f2937,#0b0e15)] p-3 text-center">
          <Film className="h-8 w-8 text-white/40" aria-hidden="true" />
          <span className="line-clamp-3 text-xs font-semibold text-white/70">{item.title}</span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-black/55 opacity-0 transition-opacity duration-300 group-hover/poster:opacity-100 group-focus-within/poster:opacity-100" />

      <Link prefetch={false} title={item.title} aria-label={item.title} className="absolute inset-0 z-10" href={href} />

      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 px-3 text-center opacity-0 transition duration-300 group-hover/poster:opacity-100 group-focus-within/poster:opacity-100">
        <Link
          aria-label={`Play ${item.title}`}
          tabIndex={-1}
          className="pointer-events-auto flex h-14 w-14 scale-90 items-center justify-center rounded-full bg-white text-black shadow-[0_8px_30px_rgba(0,0,0,0.45)] transition duration-300 hover:scale-110 group-hover/poster:scale-100"
          href={playHref}
          prefetch={false}
        >
          <Play className="ml-0.5 h-6 w-6 fill-black" aria-hidden="true" />
        </Link>
        <p className="line-clamp-2 text-[15px] font-bold leading-tight text-white drop-shadow">{item.title}</p>
        <p className="flex items-center gap-2 text-[13px] font-medium text-white/85">
          <span>{year}</span>
          <span className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            {score}
          </span>
        </p>
        {overlayNote ? (
          <p className="line-clamp-1 text-[11px] font-medium text-amber-200/90">{overlayNote}</p>
        ) : null}
      </div>

      {quickAdd ? (
        <button
          type="button"
          data-testid="poster-quick-add"
          aria-label={inList ? `Remove ${item.title} from My List` : `Add ${item.title} to My List`}
          aria-pressed={inList}
          title={inList ? "Remove from My List" : "Add to My List"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWatchlist({
              id: item.id,
              media_type: item.media_type,
              title: item.title,
              poster_path: item.poster_path,
              vote_average: item.vote_average ?? 0,
              release_date: item.release_date ?? null,
              first_air_date: item.first_air_date ?? null,
            });
          }}
          className={cn(
            "absolute right-2 top-2 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white opacity-0 shadow-lg backdrop-blur-xl transition focus-visible:opacity-100 group-hover/poster:opacity-100 group-focus-within/poster:opacity-100",
            inList ? "bg-amber-400 text-black hover:bg-amber-300" : "bg-black/60 hover:bg-white hover:text-black"
          )}
        >
          {inList ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
        </button>
      ) : null}

      {typeof progress === "number" && progress > 0 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-black/60" aria-hidden="true">
          <div
            className="h-full rounded-r-full bg-amber-400"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Wrapper used inside rows (same widths as the live site). */
export function PosterCardItem({ children }: { children: React.ReactNode }) {
  return <div className="w-[136px] shrink-0 md:w-[178px] xl:w-[196px]">{children}</div>;
}

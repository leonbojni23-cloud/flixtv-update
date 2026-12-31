"use client";

import Link from "next/link";
import { Clock3, Film, Play, X } from "lucide-react";
import { useLibrary } from "@/components/AppProviders";
import { Row } from "@/components/ui/Row";
import { watchHref } from "@/lib/format";
import { tmdbImage } from "@/lib/format";

function remainingLabel(seconds: number): string {
  const minutes = Math.max(0, Math.ceil(seconds / 60));
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m left` : `${hours}h left`;
}

/**
 * Continue Watching uses wide episode/backdrop artwork with the resume
 * details below it, matching the cinematic horizontal cards in the app.
 */
export function ContinueWatchingRow() {
  const { continueWatching, hydrated, removeFromContinue } = useLibrary();
  if (!hydrated) return null;

  // Keep only the latest unfinished entry for each movie or series.
  const latestByTitle = new Map<string, (typeof continueWatching)[number]>();
  for (const entry of continueWatching) {
    if (entry.progress <= 0.5 || (entry.duration > 0 && entry.progress >= entry.duration * 0.98)) continue;
    const key = `${entry.media_type}:${entry.id}`;
    const current = latestByTitle.get(key);
    if (!current || (entry.last_watched || "") > (current.last_watched || "")) {
      latestByTitle.set(key, entry);
    }
  }
  const entries = [...latestByTitle.values()]
    .sort((a, b) => (b.last_watched || "").localeCompare(a.last_watched || ""))
    .slice(0, 20);

  if (!entries.length) return null;

  return (
    <Row
      title="Continue Watching"
      href="/library"
      testId="row-continue-watching"
      scrollerClassName="gap-6 md:gap-7"
      className="py-5 md:py-6"
    >
      {entries.map((entry) => {
        const isTv = entry.media_type === "tv";
        const href = watchHref(
          entry,
          isTv ? { season: entry.season_number ?? 1, episode: entry.episode_number ?? 1 } : undefined
        );
        const pct = entry.duration > 0 ? Math.min(1, entry.progress / entry.duration) : 0;
        const remaining = entry.duration > 0 ? remainingLabel(entry.duration - entry.progress) : "";
        const details = isTv
          ? `S${entry.season_number ?? 1} · E${entry.episode_number ?? 1}${remaining ? ` · ${remaining}` : ""}`
          : remaining || (pct > 0 ? `${Math.round(pct * 100)}% watched` : "Continue watching");
        const image = tmdbImage(entry.backdrop_path || entry.poster_path, "w780");
        const key = `${entry.media_type}-${entry.id}`;

        return (
          <article
            key={key}
            data-testid="continue-card"
            className="group/cw relative w-[min(66vw,440px)] min-w-[270px] shrink-0 sm:w-[min(58vw,440px)] md:w-[360px] lg:w-[390px]"
          >
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-white/[0.05] shadow-xl shadow-black/35">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt={entry.title}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover/cw:scale-[1.025]"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-white/[0.06]">
                  <Film className="h-10 w-10 text-white/35" aria-hidden="true" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
              <Link
                href={href}
                prefetch={false}
                aria-label={`Continue watching ${entry.title}`}
                className="absolute inset-0 z-10"
              />
              <Link
                href={href}
                prefetch={false}
                aria-label={`Play ${entry.title}`}
                className="absolute inset-0 z-20 flex items-center justify-center opacity-0 transition group-hover/cw:opacity-100 group-focus-within/cw:opacity-100"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-xl">
                  <Play className="ml-0.5 h-6 w-6 fill-black" aria-hidden="true" />
                </span>
              </Link>
              {pct > 0 ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-black/45">
                  <div className="h-full bg-amber-400" style={{ width: `${pct * 100}%` }} />
                </div>
              ) : null}
              <button
                type="button"
                aria-label={`Remove ${entry.title} from Continue Watching`}
                onClick={() => removeFromContinue(entry.media_type, entry.id)}
                className="absolute right-2 top-2 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white opacity-0 shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-black focus-visible:opacity-100 group-hover/cw:opacity-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <Link href={href} prefetch={false} className="mt-3 block min-w-0">
              <h3 className="truncate text-[17px] font-medium leading-snug text-white/90 md:text-lg">{entry.title}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-white/55 md:text-[15px]">
                <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{details}</span>
              </p>
            </Link>
          </article>
        );
      })}
    </Row>
  );
}

"use client";

import { X } from "lucide-react";
import { useLibrary } from "@/components/AppProviders";
import { Row } from "@/components/ui/Row";
import { PosterCard } from "@/components/ui/PosterCard";
import { watchHref } from "@/lib/format";

/**
 * "Continue Watching" home row — hydrated from localStorage and hidden until
 * the visitor has at least one unfinished title.
 */
export function ContinueWatchingRow() {
  const { continueWatching, hydrated, removeFromContinue } = useLibrary();
  if (!hydrated) return null;

  // Show one card per title. For TV series, keep the most recently watched
  // episode so the card resumes at the latest season/episode instead of
  // rendering the same series multiple times.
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
    <Row title="Continue Watching" testId="row-continue-watching" scrollerClassName="gap-4 md:gap-5">
      {entries.map((entry) => {
        const isTv = entry.media_type === "tv";
        const href = watchHref(
          entry,
          isTv ? { season: entry.season_number ?? 1, episode: entry.episode_number ?? 1 } : undefined
        );
        const pct = entry.duration > 0 ? Math.min(1, entry.progress / entry.duration) : 0;
        const note = isTv
          ? `S${entry.season_number ?? 1} E${entry.episode_number ?? 1}${entry.episode_title ? ` · ${entry.episode_title}` : ""} · ${Math.round(pct * 100)}%`
          : `${Math.round(pct * 100)}% watched`;
        const key = `${entry.media_type}-${entry.id}-${entry.season_number ?? 0}-${entry.episode_number ?? 0}`;

        return (
          <div
            key={key}
            data-testid="continue-card"
            className="group/cw relative w-[136px] shrink-0 md:w-[178px] xl:w-[196px]"
          >
            <PosterCard
              item={entry}
              watchHrefOverride={href}
              progress={pct}
              overlayNote={note}
              quickAdd={false}
            />
            <button
              type="button"
              aria-label={`Remove ${entry.title} from Continue Watching`}
              onClick={() =>
                removeFromContinue(entry.media_type, entry.id, entry.season_number, entry.episode_number)
              }
              className="absolute left-2 top-2 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white opacity-0 shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-black focus-visible:opacity-100 group-hover/cw:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </Row>
  );
}

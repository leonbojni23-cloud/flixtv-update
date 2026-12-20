"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bookmark, Clock, History, LogIn, Play, Trash2 } from "lucide-react";
import { useAuth, useLibrary, useUi } from "@/components/AppProviders";
import { PosterCard, type PosterItem } from "@/components/ui/PosterCard";
import { cn, watchHref } from "@/lib/format";
import type { MediaType } from "@/lib/types";

type Tab = "list" | "continue" | "history";

const TABS: { value: Tab; label: string; icon: typeof Bookmark }[] = [
  { value: "list", label: "My List", icon: Bookmark },
  { value: "continue", label: "Continue Watching", icon: Clock },
  { value: "history", label: "History", icon: History },
];

function normalizeTab(raw?: string): Tab {
  return raw === "continue" || raw === "history" ? raw : "list";
}

function parseHistoryKey(key: string): { type: MediaType; id: number; season?: number; episode?: number } | null {
  const parts = key.split(":");
  if (parts[0] === "movie" && parts.length >= 2) {
    const id = Number(parts[1]);
    return Number.isFinite(id) ? { type: "movie", id } : null;
  }
  if (parts[0] === "tv" && parts.length >= 4) {
    const id = Number(parts[1]);
    const season = Number(parts[2]);
    const episode = Number(parts[3]);
    return Number.isFinite(id) && Number.isFinite(season) && Number.isFinite(episode)
      ? { type: "tv", id, season, episode }
      : null;
  }
  return null;
}

export function LibraryView({
  lookup,
  initialTab,
}: {
  lookup: PosterItem[];
  initialTab?: string;
}) {
  const { user } = useAuth();
  const {
    hydrated,
    watchlist,
    continueWatching,
    watched,
    removeFromWatchlist,
    removeFromContinue,
    markWatched,
    clearLibrary,
  } = useLibrary();
  const { toast } = useUi();

  const [tab, setTab] = useState<Tab>(() => normalizeTab(initialTab));
  const [confirmClear, setConfirmClear] = useState(false);
  const [remoteLookup, setRemoteLookup] = useState<PosterItem[]>([]);

  useEffect(() => {
    if (!hydrated || !watched.length) return;
    const known = new Set([...lookup, ...remoteLookup].map((item) => item.media_type + ":" + item.id));
    const missing = watched
      .map(parseHistoryKey)
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .filter((entry) => !known.has(entry.type + ":" + entry.id));
    const ids = [...new Set(missing.map((entry) => entry.type + ":" + entry.id))].slice(0, 40);
    if (!ids.length) return;
    const controller = new AbortController();
    fetch("/api/lookup?ids=" + encodeURIComponent(ids.join(",")), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("TMDB lookup failed");
        return response.json() as Promise<{ results?: PosterItem[] }>;
      })
      .then((data) => {
        if (!Array.isArray(data.results)) return;
        setRemoteLookup((current) => {
          const merged = new Map(current.map((item) => [item.media_type + ":" + item.id, item]));
          for (const item of data.results || []) merged.set(item.media_type + ":" + item.id, item);
          return [...merged.values()];
        });
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== "AbortError") {
          console.warn("[TMDB] Could not resolve viewing history titles.", error);
        }
      });
    return () => controller.abort();
  }, [hydrated, watched, lookup, remoteLookup]);

  const lookupMap = useMemo(() => {
    const map = new Map<string, PosterItem>();
    for (const item of lookup) map.set(item.media_type + ":" + item.id, item);
    for (const item of remoteLookup) map.set(item.media_type + ":" + item.id, item);
    return map;
  }, [lookup, remoteLookup]);

  const historyEntries = useMemo(() => {
    return watched
      .map((key) => {
        const parsed = parseHistoryKey(key);
        if (!parsed) return null;
        const item = lookupMap.get(`${parsed.type}:${parsed.id}`);
        if (!item) return null;
        const href =
          parsed.type === "tv"
            ? watchHref(item, { season: parsed.season ?? 1, episode: parsed.episode ?? 1 })
            : watchHref(item);
        const note =
          parsed.type === "tv"
            ? `Season ${parsed.season ?? 1} · Episode ${parsed.episode ?? 1}`
            : "Movie";
        return { key, item, href, note };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [watched, lookupMap]);

  const counts: Record<Tab, number> = {
    list: watchlist.length,
    continue: continueWatching.length,
    history: watched.length,
  };

  const selectTab = (next: Tab) => {
    setTab(next);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (next === "list") params.delete("tab");
      else params.set("tab", next);
      const qs = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
  };

  const doClear = () => {
    clearLibrary();
    setConfirmClear(false);
    toast("Your library was cleared on this device.", "info");
  };

  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="library-page">
      {/* Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">Your library</p>
          <h1 className="v3-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
            My Library
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/55 md:text-base">
            Your saved titles, unfinished streams and viewing history — stored privately in this browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2 text-xs font-medium text-emerald-200">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/25 text-[10px] font-bold uppercase">
                {user.name.slice(0, 1)}
              </span>
              Synced locally as {user.name}
            </span>
          ) : (
            <Link
              href="/settings"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in to keep your list
            </Link>
          )}
          {watchlist.length || continueWatching.length || watched.length ? (
            confirmClear ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-400/10 py-1 pl-3.5 pr-1 text-xs font-medium text-red-200">
                Clear everything?
                <button
                  type="button"
                  data-testid="confirm-clear-library"
                  onClick={doClear}
                  className="rounded-full bg-red-400 px-3 py-1 text-xs font-semibold text-black transition hover:bg-red-300"
                >
                  Yes, clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-full px-2.5 py-1 text-xs text-white/70 hover:text-white"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                data-testid="clear-library"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white/60 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-200"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear library
              </button>
            )
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Library sections"
        className="v3-scroller v3-glass mt-7 flex w-full gap-1 overflow-x-auto rounded-2xl p-1.5 sm:w-auto sm:self-start md:inline-flex"
      >
        {TABS.map((t) => {
          const active = tab === t.value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              id={`library-tab-${t.value}`}
              aria-selected={active}
              aria-controls={`library-panel-${t.value}`}
              data-testid={`library-tab-${t.value}`}
              onClick={() => selectTab(t.value)}
              className={cn(
                "flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition",
                active ? "bg-white text-black shadow-lg" : "text-white/65 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
              <span
                className={cn(
                  "ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                  active ? "bg-black/10 text-black/70" : "bg-white/10 text-white/60"
                )}
              >
                {counts[t.value]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Panels */}
      <div className="mt-7 min-h-[300px]">
        {!hydrated ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="v3-shimmer aspect-[2/3] rounded-xl bg-white/[0.04]" aria-hidden="true" />
            ))}
          </div>
        ) : tab === "list" ? (
          <div
            role="tabpanel"
            id="library-panel-list"
            aria-labelledby="library-tab-list"
            data-testid="library-panel-list"
          >
            {watchlist.length ? (
              <>
                <p className="mb-4 text-sm text-white/45">
                  {watchlist.length} saved title{watchlist.length === 1 ? "" : "s"} — hover a poster to remove it or press play to start watching.
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
                  {watchlist.map((item) => (
                    <div key={`${item.media_type}-${item.id}`} className="v3-card-in" data-testid="watchlist-item">
                      <PosterCard item={item} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyPanel
                icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
                title="Your list is empty"
                text="Tap the + button on any poster or detail page to save movies and shows here for later."
                testId="library-empty-list"
              >
                <Link
                  href="/browse/movies"
                  className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                >
                  Browse Movies
                </Link>
                <Link
                  href="/browse/tv"
                  className="rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  Browse TV Shows
                </Link>
              </EmptyPanel>
            )}
          </div>
        ) : tab === "continue" ? (
          <div
            role="tabpanel"
            id="library-panel-continue"
            aria-labelledby="library-tab-continue"
            data-testid="library-panel-continue"
          >
            {continueWatching.length ? (
              <>
                <p className="mb-4 text-sm text-white/45">
                  Pick up where you left off. Progress is saved automatically while you watch.
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
                  {continueWatching.map((entry) => {
                    const isTv = entry.media_type === "tv";
                    const href = watchHref(
                      entry,
                      isTv ? { season: entry.season_number ?? 1, episode: entry.episode_number ?? 1 } : undefined
                    );
                    const done = entry.duration > 0 && entry.progress >= entry.duration * 0.98;
                    const pct = entry.duration > 0 ? Math.min(1, entry.progress / entry.duration) : 0;
                    const note = done
                      ? "Finished"
                      : isTv
                        ? `S${entry.season_number ?? 1} E${entry.episode_number ?? 1}${entry.episode_title ? ` · ${entry.episode_title}` : ""} · ${Math.round(pct * 100)}%`
                        : `${Math.round(pct * 100)}% watched`;
                    const key = `${entry.media_type}-${entry.id}-${entry.season_number ?? 0}-${entry.episode_number ?? 0}`;
                    return (
                      <div key={key} className="v3-card-in" data-testid="continue-item">
                        <PosterCard
                          item={entry}
                          watchHrefOverride={href}
                          progress={pct}
                          overlayNote={note}
                          quickAdd={false}
                        />
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <Link
                            href={href}
                            className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white/80 transition hover:text-white"
                          >
                            <Play className="h-3.5 w-3.5 shrink-0 fill-white/80" aria-hidden="true" />
                            <span className="truncate">
                              {done
                                ? "Watch again"
                                : isTv
                                  ? `Resume S${entry.season_number ?? 1} E${entry.episode_number ?? 1}`
                                  : "Resume movie"}
                            </span>
                          </Link>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.title} from Continue Watching`}
                            data-testid="remove-continue"
                            onClick={() =>
                              removeFromContinue(
                                entry.media_type,
                                entry.id,
                                entry.season_number,
                                entry.episode_number
                              )
                            }
                            className="shrink-0 rounded-full p-1.5 text-white/40 transition hover:bg-red-400/10 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        {isTv && entry.episode_title ? (
                          <p className="mt-0.5 truncate text-[11px] text-white/40">{entry.episode_title}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <EmptyPanel
                icon={<Clock className="h-6 w-6" aria-hidden="true" />}
                title="Nothing in progress"
                text="Start watching any movie or episode and it will appear here so you can resume in one tap."
                testId="library-empty-continue"
              >
                <Link
                  href="/"
                  className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                >
                  Discover titles
                </Link>
              </EmptyPanel>
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            id="library-panel-history"
            aria-labelledby="library-tab-history"
            data-testid="library-panel-history"
          >
            {historyEntries.length ? (
              <>
                <p className="mb-4 text-sm text-white/45">
                  Episodes and movies you marked as watched ({historyEntries.length}).
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
                  {historyEntries.map((h) => (
                    <div key={h.key} className="v3-card-in" data-testid="history-item">
                      <PosterCard
                        item={h.item}
                        watchHrefOverride={h.href}
                        overlayNote={h.note}
                        quickAdd={false}
                      />
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-emerald-300/80">{h.note}</span>
                        <button
                          type="button"
                          onClick={() => markWatched(h.key, false)}
                          className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-medium text-white/55 transition hover:bg-white/10 hover:text-white"
                        >
                          Unmark
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyPanel
                icon={<History className="h-6 w-6" aria-hidden="true" />}
                title="No watch history yet"
                text="Mark episodes as watched on a TV show page, or finish a stream — everything you complete shows up here."
                testId="library-empty-history"
              >
                <Link
                  href="/browse/tv"
                  className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                >
                  Browse TV Shows
                </Link>
              </EmptyPanel>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyPanel({
  icon,
  title,
  text,
  children,
  testId,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="v3-glass mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl px-6 py-14 text-center"
      data-testid={testId}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06] text-amber-300">
        {icon}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-white/55">{text}</p>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">{children}</div>
    </div>
  );
}

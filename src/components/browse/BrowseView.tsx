"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Shuffle } from "lucide-react";
import { PosterCard } from "@/components/ui/PosterCard";
import { genreName } from "@/lib/constants";
import { cn, detailHref, itemYear, tmdbImage } from "@/lib/format";
import type { CatalogItem, MediaType } from "@/lib/types";

const PAGE_SIZE = 24;

const SORT_OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "rating", label: "Rating" },
  { value: "votes", label: "Votes" },
  { value: "newest", label: "Newest" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type TypeFilter = "all" | MediaType;

interface BrowseViewProps {
  heading: string;
  eyebrow?: string;
  subtitle?: string;
  items: CatalogItem[];
  initialSort?: string;
  initialGenre?: string;
  initialYear?: string;
  initialType?: string;
  showTypeFilter?: boolean;
  provider?: { name: string; slug: string; logo_path: string } | null;
}

function normalizeSort(raw?: string): SortValue {
  return SORT_OPTIONS.some((o) => o.value === raw) ? (raw as SortValue) : "popular";
}

function normalizeType(raw?: string): TypeFilter {
  return raw === "movie" || raw === "tv" ? raw : "all";
}

function yearOf(item: CatalogItem): string {
  const d = item.media_type === "tv" ? item.first_air_date : item.release_date;
  return d ? String(d).slice(0, 4) : "";
}

function dateOf(item: CatalogItem): string {
  return (item.media_type === "tv" ? item.first_air_date : item.release_date) || "";
}

export function BrowseView({
  heading,
  eyebrow = "Browse",
  subtitle,
  items,
  initialSort,
  initialGenre,
  initialYear,
  initialType,
  showTypeFilter = false,
  provider = null,
}: BrowseViewProps) {
  const router = useRouter();

  const genreChoices = useMemo(() => {
    const map = new Map<number, string>();
    for (const it of items) for (const gid of it.genre_ids || []) map.set(gid, genreName(gid));
    return [...map.entries()]
      .map(([id, name]) => ({ value: String(id), label: name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [items]);

  const yearChoices = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      const y = yearOf(it);
      if (y) set.add(y);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [items]);

  const [genre, setGenre] = useState<string>(() => {
    if (!initialGenre) return "all";
    return genreChoices.some((g) => g.value === initialGenre) ? initialGenre : "all";
  });
  const [year, setYear] = useState<string>(() => {
    if (!initialYear) return "all";
    return yearChoices.includes(initialYear) ? initialYear : "all";
  });
  const [sort, setSort] = useState<SortValue>(() => normalizeSort(initialSort));
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => normalizeType(initialType));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  /* name-based genre fallback so cross-type ids still match (e.g. Animation = 16) */
  const genreNameFilter = useMemo(() => {
    if (genre === "all") return null;
    const hit = genreChoices.find((g) => g.value === genre);
    return hit ? hit.label : null;
  }, [genre, genreChoices]);

  const filtered = useMemo(() => {
    const yearNum = genre === "all" ? null : Number(genre);
    let list = items.filter((item) => {
      if (showTypeFilter && typeFilter !== "all" && item.media_type !== typeFilter) return false;
      if (genre !== "all") {
        const byId = Number.isFinite(yearNum) && (item.genre_ids || []).includes(yearNum as number);
        const byName = genreNameFilter
          ? (item.genre_ids || []).some((gid) => genreName(gid) === genreNameFilter)
          : false;
        if (!byId && !byName) return false;
      }
      if (year !== "all" && yearOf(item) !== year) return false;
      return true;
    });
    list = list.slice();
    switch (sort) {
      case "rating":
        list.sort(
          (a, b) => (b.vote_average || 0) - (a.vote_average || 0) || (b.vote_count || 0) - (a.vote_count || 0)
        );
        break;
      case "votes":
        list.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
        break;
      case "newest":
        list.sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || (b.popularity || 0) - (a.popularity || 0));
        break;
      default:
        list.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }
    return list;
  }, [items, showTypeFilter, typeFilter, genre, genreNameFilter, year, sort]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [genre, year, sort, typeFilter]);

  const syncUrl = (next: { genre: string; year: string; sort: SortValue; typeFilter: TypeFilter }) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (next.sort !== "popular") params.set("sort", next.sort);
    if (next.genre !== "all") params.set("genre", next.genre);
    if (next.year !== "all") params.set("year", next.year);
    if (showTypeFilter && next.typeFilter !== "all") params.set("type", next.typeFilter);
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  };

  const update = (patch: Partial<{ genre: string; year: string; sort: SortValue; typeFilter: TypeFilter }>) => {
    const next = {
      genre: patch.genre ?? genre,
      year: patch.year ?? year,
      sort: patch.sort ?? sort,
      typeFilter: patch.typeFilter ?? typeFilter,
    };
    if (patch.genre !== undefined) setGenre(patch.genre);
    if (patch.year !== undefined) setYear(patch.year);
    if (patch.sort !== undefined) setSort(patch.sort);
    if (patch.typeFilter !== undefined) setTypeFilter(patch.typeFilter);
    syncUrl(next);
  };

  const resetFilters = () => update({ genre: "all", year: "all", sort: "popular", typeFilter: "all" });

  const surpriseMe = () => {
    if (!filtered.length) return;
    const pick = filtered[Math.floor(Math.random() * filtered.length)];
    router.push(detailHref(pick));
  };

  const visible = filtered.slice(0, visibleCount);
  const hasActiveFilters = genre !== "all" || year !== "all" || sort !== "popular" || (showTypeFilter && typeFilter !== "all");
  const shownCounts = useMemo(() => {
    const scope = items.filter((item) => {
      if (!showTypeFilter || typeFilter === "all") return true;
      return item.media_type === typeFilter;
    });
    return {
      all: scope.length,
      movie: scope.filter((i) => i.media_type === "movie").length,
      tv: scope.filter((i) => i.media_type === "tv").length,
    };
  }, [items, showTypeFilter, typeFilter]);

  const typeTabs: { value: TypeFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "movie", label: "Movies" },
    { value: "tv", label: "TV Shows" },
  ];

  return (
    <div data-testid="browse-page">
      {/* Header */}
      <div className="v3-gutter pb-2 pt-28 md:pt-32">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">{eyebrow}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {provider ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tmdbImage(provider.logo_path, "w154") || ""}
              alt={provider.name}
              className="h-14 w-14 rounded-2xl object-cover shadow-xl ring-1 ring-white/10 md:h-16 md:w-16"
            />
          ) : null}
          <h1 className="v3-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
            {heading}
          </h1>
        </div>
        {subtitle ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/55 md:text-base">{subtitle}</p> : null}
      </div>

      {/* Filter bar */}
      <div className="v3-gutter mt-6">
        <div className="v3-glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4 lg:flex-row lg:items-center">
          {showTypeFilter ? (
            <div
              role="tablist"
              aria-label="Media type"
              className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-black/25 p-1"
            >
              {typeTabs.map((tab) => {
                const active = typeFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`type-tab-${tab.value}`}
                    onClick={() => update({ typeFilter: tab.value })}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-[13px] font-medium transition",
                      active ? "bg-white text-black" : "text-white/65 hover:text-white"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
            <select
              aria-label="Filter by genre"
              data-testid="filter-genre"
              value={genre}
              onChange={(e) => update({ genre: e.target.value })}
              className="v3-select w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pl-3.5 text-sm font-medium text-white outline-none transition hover:bg-white/[0.08]"
            >
              <option value="all">All Genres</option>
              {genreChoices.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by year"
              data-testid="filter-year"
              value={year}
              onChange={(e) => update({ year: e.target.value })}
              className="v3-select w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pl-3.5 text-sm font-medium text-white outline-none transition hover:bg-white/[0.08]"
            >
              <option value="all">All Years</option>
              {yearChoices.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort results"
              data-testid="filter-sort"
              value={sort}
              onChange={(e) => update({ sort: e.target.value as SortValue })}
              className="v3-select col-span-2 w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pl-3.5 text-sm font-medium text-white outline-none transition hover:bg-white/[0.08] sm:col-span-1"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  Sort: {o.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            data-testid="surprise-me"
            onClick={surpriseMe}
            disabled={!filtered.length}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            Surprise me
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-white/50">
          <p data-testid="result-count" aria-live="polite">
            Showing <span className="font-medium text-white/80">{visible.length}</span> of{" "}
            <span className="font-medium text-white/80">{filtered.length}</span>{" "}
            {filtered.length === 1 ? "title" : "titles"}
            {showTypeFilter && typeFilter === "all" && items.some((i) => i.media_type === "movie") && items.some((i) => i.media_type === "tv")
              ? ` · ${shownCounts.movie} movies · ${shownCounts.tv} shows`
              : ""}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              data-testid="reset-filters"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {/* Grid */}
      <div className="v3-gutter mt-6 pb-10">
        {visible.length ? (
          <>
            <div
              className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6"
              data-testid="browse-grid"
            >
              {visible.map((item) => (
                <div key={`${item.media_type}-${item.id}`} className="v3-card-in">
                  <PosterCard item={item} />
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-col items-center gap-3">
              {visible.length < filtered.length ? (
                <button
                  type="button"
                  data-testid="load-more"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-7 py-3 text-sm font-semibold text-white backdrop-blur-xl transition hover:bg-white/15"
                >
                  Load more ({filtered.length - visible.length} remaining)
                </button>
              ) : (
                <p className="text-xs text-white/35">
                  You&apos;ve reached the end · {filtered.length} title{filtered.length === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="v3-glass mx-auto mt-4 flex max-w-md flex-col items-center gap-4 rounded-3xl px-6 py-12 text-center" data-testid="browse-empty">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.06] text-2xl" aria-hidden="true">
              🍿
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">No titles match your filters</h2>
              <p className="mt-1 text-sm text-white/55">Try a different genre, year or sort order.</p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

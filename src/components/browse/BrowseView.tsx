"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, CalendarDays, ChevronDown, Film, RotateCcw, Sparkles, Star, Users } from "lucide-react";
import { PosterCard } from "@/components/ui/PosterCard";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { cn, detailHref, tmdbImage } from "@/lib/format";
import type { CatalogItem, MediaType } from "@/lib/types";

const SORT_OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "rating", label: "Top Rated" },
  { value: "newest", label: "Newest" },
] as const;
const RATING_OPTIONS = [
  { value: "6", label: "6.0+" },
  { value: "7", label: "7.0+" },
  { value: "8", label: "8.0+" },
  { value: "9", label: "9.0+" },
];
const VOTE_OPTIONS = [
  { value: "100", label: "100+" },
  { value: "500", label: "500+" },
  { value: "1000", label: "1,000+" },
  { value: "5000", label: "5,000+" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type TypeFilter = MediaType;

interface BrowseViewProps {
  heading: string;
  eyebrow?: string;
  subtitle?: string;
  items: CatalogItem[];
  initialSort?: string;
  initialGenre?: string;
  initialYear?: string;
  initialType?: string;
  initialRating?: string;
  initialVotes?: string;
  initialTotalPages?: number;
  initialTotalResults?: number;
  showTypeFilter?: boolean;
  provider?: { provider_id?: number; name: string; slug: string; logo_path: string } | null;
}
function normalizeSort(raw?: string): SortValue {
  return SORT_OPTIONS.some((option) => option.value === raw) ? (raw as SortValue) : "popular";
}
function normalizeType(raw?: string): TypeFilter {
  return raw === "tv" ? "tv" : "movie";
}
function availableYears(): string[] {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: 47 }, (_, index) => String(currentYear - index));
}
function uniqueItems(items: CatalogItem[]): CatalogItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.media_type + ":" + item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function BrowseView({
  heading,
  eyebrow = "Browse",
  subtitle,
  items: initialItems,
  initialSort,
  initialGenre,
  initialYear,
  initialType,
  initialRating,
  initialVotes,
  initialTotalPages = 1,
  initialTotalResults,
  showTypeFilter = false,
  provider = null,
}: BrowseViewProps) {
  const router = useRouter();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const skipInitialFetchRef = useRef(true);
  const years = useMemo(availableYears, []);

  const [genre, setGenre] = useState(initialGenre || "all");
  const [year, setYear] = useState(initialYear || "all");
  const [sort, setSort] = useState<SortValue>(() => normalizeSort(initialSort));
  const [rating, setRating] = useState(initialRating || "all");
  const [votes, setVotes] = useState(initialVotes || "all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => normalizeType(initialType));
  const [results, setResults] = useState<CatalogItem[]>(initialItems);
  const [totalResults, setTotalResults] = useState(initialTotalResults ?? initialItems.length);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [surpriseItem, setSurpriseItem] = useState<CatalogItem | null>(null);
  const [surprising, setSurprising] = useState(false);

  const headingType = heading.toLowerCase();
  const mediaType = showTypeFilter ? typeFilter : headingType.includes("anime") ? "anime" : headingType.includes("tv") ? "tv" : "movie";
  const genreChoices = useMemo(() => {
    const source = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
    return source;
  }, [mediaType]);
  const buildQuery = useCallback((pageNumber: number) => {
    const params = new URLSearchParams({ mediaType, page: String(pageNumber), limit: "20", sort, region: "AL" });
    if (genre !== "all") params.set("genre", genre);
    if (year !== "all") params.set("year", year);
    if (rating !== "all") params.set("rating", rating);
    if (votes !== "all") params.set("votes", votes);
    if (provider?.provider_id) params.set("providerId", String(provider.provider_id));
    return params.toString();
  }, [mediaType, sort, genre, year, rating, votes, provider?.provider_id]);

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    const controller = new AbortController();
    let live = true;
    setLoading(true);
    window.dispatchEvent(new Event("flxtv:loading-start"));
    setLoadingMore(false);
    setError("");
    setSurpriseItem(null);
    setPage(1);
    setTotalPages(1);
    setResults([]);
    setTotalResults(0);
    fetch("/api/discover?" + buildQuery(1), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("The catalogue is temporarily unavailable.");
        return response.json() as Promise<{ results?: CatalogItem[]; total_pages?: number; total_results?: number }>;
      })
      .then((data) => {
        if (!live) return;
        const list = Array.isArray(data.results) ? data.results : [];
        setResults(uniqueItems(list));
        setTotalResults(Number(data.total_results) || list.length);
        setTotalPages(Math.max(1, Number(data.total_pages) || 1));
        setPage(1);
      })
      .catch((cause: unknown) => {
        if (!live || (cause instanceof DOMException && cause.name === "AbortError")) return;
        setError(cause instanceof Error ? cause.message : "The catalogue could not be loaded.");
      })
      .finally(() => {
        window.dispatchEvent(new Event("flxtv:loading-end"));
        if (live) setLoading(false);
      });
    return () => { live = false; controller.abort(); };
  }, [buildQuery]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    setError("");
    window.dispatchEvent(new Event("flxtv:loading-start"));
    try {
      const response = await fetch("/api/discover?" + buildQuery(page + 1));
      if (!response.ok) throw new Error("More titles could not be loaded. Scroll to retry.");
      const data = await response.json() as { results?: CatalogItem[]; total_pages?: number; total_results?: number };
      const next = Array.isArray(data.results) ? data.results : [];
      setResults((current) => uniqueItems([...current, ...next]));
      setTotalResults(Number(data.total_results) || totalResults);
      setTotalPages(Math.max(1, Number(data.total_pages) || totalPages));
      setPage((current) => current + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "More titles could not be loaded.");
    } finally {
      setLoadingMore(false);
      window.dispatchEvent(new Event("flxtv:loading-end"));
    }
  }, [loading, loadingMore, page, totalPages, buildQuery, totalResults]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || loading || loadingMore || page >= totalPages || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { rootMargin: "500px 0px 500px 0px", threshold: 0 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, loadingMore, page, totalPages, loadMore]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (sort !== "popular") params.set("sort", sort);
    if (genre !== "all") params.set("genre", genre);
    if (year !== "all") params.set("year", year);
    if (rating !== "all") params.set("rating", rating);
    if (votes !== "all") params.set("votes", votes);
    if (showTypeFilter && typeFilter !== "movie") params.set("type", typeFilter);
    const query = params.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : ""));
  }, [sort, genre, year, rating, votes, typeFilter, showTypeFilter]);

  const resetFilters = () => {
    setGenre("all");
    setYear("all");
    setSort("popular");
    setRating("all");
    setVotes("all");
    setSurpriseItem(null);
  };
  const hasActiveFilters = genre !== "all" || year !== "all" || sort !== "popular" || rating !== "all" || votes !== "all";
  const surpriseMe = async () => {
    if (loading || surprising) return;
    setSurprising(true);
    setSurpriseItem(null);
    setError("");
    window.dispatchEvent(new Event("flxtv:loading-start"));
    const fetchPool = async (minimumRating: number, minimumVotes: number, pageCount: number) => {
      const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
      const responses = await Promise.all(pages.map(async (pageNumber) => {
        const params = new URLSearchParams(buildQuery(pageNumber));
        params.set("sort", "rating");
        params.set("rating", String(Math.max(Number(rating) || 0, minimumRating)));
        params.set("votes", String(Math.max(Number(votes) || 0, minimumVotes)));
        const response = await fetch("/api/discover?" + params.toString());
        if (!response.ok) throw new Error("Could not find a surprise title. Try again.");
        return response.json() as Promise<{ results?: CatalogItem[] }>;
      }));
      return uniqueItems(responses.flatMap((response) => response.results || []));
    };
    try {
      let pool = await fetchPool(7, 250, 3);
      if (!pool.length) pool = await fetchPool(6.4, 75, 2);
      if (!pool.length) throw new Error("No suitable title found with these filters. Remove one filter and try again.");
      pool.sort((a, b) =>
        (b.vote_average || 0) - (a.vote_average || 0)
        || (b.vote_count || 0) - (a.vote_count || 0)
        || (b.popularity || 0) - (a.popularity || 0)
      );
      const shortlist = pool.slice(0, Math.min(12, pool.length));
      setSurpriseItem(shortlist[Math.floor(Math.random() * shortlist.length)]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not choose a title.");
    } finally {
      setSurprising(false);
      window.dispatchEvent(new Event("flxtv:loading-end"));
    }
  };
  const providerLogo = provider?.logo_path ? tmdbImage(provider.logo_path, "w154") : null;
  const tabs: { value: TypeFilter; label: string }[] = [
    { value: "movie", label: "Movies" },
    { value: "tv", label: "TV Shows" },
  ];

  return (
    <div data-testid="browse-page" className="bf-browse-page">
      <div className="bf-page-inner bf-catalog-inner">
        <div className="bf-page-kicker">{provider ? "STREAMING SERVICE" : mediaType === "tv" ? "TV SERIES" : "MOVIE COLLECTION"}</div>
        {provider ? (
          <div className="bf-provider-head">
            <span className="bf-provider-mark">
              {providerLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={providerLogo} alt="" />
              ) : provider.name.slice(0, 2).toUpperCase()}
            </span>
            <h1 className="bf-page-title">{heading}</h1>
          </div>
        ) : (
          <h1 className="bf-page-title">
            {mediaType === "tv" ? <>TV <span className="bf-accent">Shows</span></> : "Movies"}
          </h1>
        )}

        {showTypeFilter ? (
          <div className="bf-provider-tabs" role="tablist" aria-label="Media type">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={typeFilter === tab.value}
                data-testid={`type-tab-${tab.value}`}
                onClick={() => { setTypeFilter(tab.value); setSurpriseItem(null); }}
                className={cn("bf-provider-tab", typeFilter === tab.value && "active")}
              >{tab.label}</button>
            ))}
          </div>
        ) : null}

        <div className="bf-filterbar" aria-label="Browse filters">
          <button
            type="button"
            data-testid="surprise-me"
            onClick={surpriseMe}
            disabled={!results.length || loading || surprising}
            className={cn("bf-surprise-button", surprising && "is-active")}
          >
            <Sparkles className={cn("h-4 w-4", surprising && "animate-pulse")} aria-hidden="true" />
            <span>{surprising ? "Choosing…" : "Surprise Me"}</span>
          </button>

          <div className="bf-filter-controls" role="group" aria-label="Filter titles">
            <label className={cn("bf-filter-chip", genre !== "all" && "is-active")}>
              <Film aria-hidden="true" />
              <span>{genre === "all" ? "Genre" : genreChoices.find((item) => String(item.id) === genre)?.name || "Genre"}</span>
              <ChevronDown aria-hidden="true" />
              <select aria-label="Genre" data-testid="filter-genre" value={genre} onChange={(event) => setGenre(event.target.value)}>
                <option value="all">Genre</option>
                {genreChoices.map((item) => <option key={item.id} value={String(item.id)}>{item.name}</option>)}
              </select>
            </label>

            <label className={cn("bf-filter-chip", year !== "all" && "is-active")}>
              <CalendarDays aria-hidden="true" />
              <span>{year === "all" ? "Year" : year}</span>
              <ChevronDown aria-hidden="true" />
              <select aria-label="Year" data-testid="filter-year" value={year} onChange={(event) => setYear(event.target.value)}>
                <option value="all">Year</option>
                {years.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>

            <label className={cn("bf-filter-chip", sort !== "popular" && "is-active")}>
              <ArrowDownWideNarrow aria-hidden="true" />
              <span>{SORT_OPTIONS.find((option) => option.value === sort)?.label || "Popular"}</span>
              <ChevronDown aria-hidden="true" />
              <select aria-label="Sort by" data-testid="filter-sort" value={sort} onChange={(event) => setSort(event.target.value as SortValue)}>
                {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            <label className={cn("bf-filter-chip", rating !== "all" && "is-active")}>
              <Star aria-hidden="true" />
              <span>{rating === "all" ? "Rating" : rating + ".0+"}</span>
              <ChevronDown aria-hidden="true" />
              <select aria-label="Minimum rating" data-testid="filter-rating" value={rating} onChange={(event) => setRating(event.target.value)}>
                <option value="all">Rating</option>
                {RATING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            <label className={cn("bf-filter-chip", votes !== "all" && "is-active")}>
              <Users aria-hidden="true" />
              <span>{votes === "all" ? "Votes" : votes + "+"}</span>
              <ChevronDown aria-hidden="true" />
              <select aria-label="Minimum votes" data-testid="filter-votes" value={votes} onChange={(event) => setVotes(event.target.value)}>
                <option value="all">Votes</option>
                {VOTE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>

            {hasActiveFilters ? (
              <button type="button" data-testid="reset-filters" onClick={resetFilters} className="bf-reset-button">
                <RotateCcw aria-hidden="true" /> <span>Reset</span>
              </button>
            ) : null}
          </div>

          <span className="bf-result-count" data-testid="result-count" aria-live="polite">
            {loading ? "Loading…" : totalResults.toLocaleString("en-US") + " titles"}
          </span>
        </div>

        {error ? <p role="status" className="bf-browse-error">{error}</p> : null}
        {surpriseItem ? (
          <article className="bf-surprise-pick" data-testid="surprise-result">
            {tmdbImage(surpriseItem.poster_path, "w342") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tmdbImage(surpriseItem.poster_path, "w342") || ""} alt="" loading="lazy" />
            ) : null}
            <div className="bf-surprise-pick-copy">
              <span className="bf-surprise-pick-kicker">YOUR PICK</span>
              <strong className="bf-surprise-pick-title">{surpriseItem.title}</strong>
              <span className="bf-surprise-pick-meta">
                {[surpriseItem.media_type === "tv" ? "TV Series" : "Movie", (surpriseItem.release_date || surpriseItem.first_air_date || "").slice(0, 4), surpriseItem.vote_average ? "★ " + surpriseItem.vote_average.toFixed(1) : ""].filter(Boolean).join(" · ")}
              </span>
              {surpriseItem.overview ? <p>{surpriseItem.overview}</p> : null}
              <button type="button" className="bf-surprise-pick-open" onClick={() => {
                window.dispatchEvent(new Event("flxtv:navigation-start"));
                router.push(detailHref(surpriseItem));
              }}>Open title</button>
            </div>
          </article>
        ) : null}
        {results.length ? (
          <div className="bf-grid" data-testid="browse-grid">
            {results.map((item) => (
              <div key={`${item.media_type}-${item.id}`} className="bf-grid-card">
                <PosterCard item={item} />
              </div>
            ))}
          </div>
        ) : !loading ? (
          <div className="bf-empty" data-testid="browse-empty">No titles match these filters. Try changing a filter.</div>
        ) : <div className="bf-loading" role="status">Loading titles…</div>}
        <div ref={sentinelRef} id="bf-provider-scroll-sentinel" className="bf-provider-scroll-sentinel" aria-hidden="true" />
        {loadingMore ? <p className="bf-loading-more" role="status">Loading more titles…</p> : null}
        {!loading && !loadingMore && page >= totalPages && results.length ? <p className="bf-end-note">You&apos;ve reached the end.</p> : null}
      </div>
    </div>
  );
}

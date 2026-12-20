"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Shuffle } from "lucide-react";
import { PosterCard } from "@/components/ui/PosterCard";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { cn, detailHref, tmdbImage } from "@/lib/format";
import type { CatalogItem, MediaType } from "@/lib/types";

const SORT_OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "rating", label: "Rating" },
  { value: "votes", label: "Votes" },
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
  initialRating?: string;
  initialVotes?: string;
  showTypeFilter?: boolean;
  provider?: { provider_id?: number; name: string; slug: string; logo_path: string } | null;
}
function normalizeSort(raw?: string): SortValue {
  return SORT_OPTIONS.some((option) => option.value === raw) ? (raw as SortValue) : "popular";
}
function normalizeType(raw?: string): TypeFilter {
  return raw === "movie" || raw === "tv" ? raw : "all";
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
  showTypeFilter = false,
  provider = null,
}: BrowseViewProps) {
  const router = useRouter();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const genreChoices = useMemo(() => {
    const source = showTypeFilter
      ? [...MOVIE_GENRES, ...TV_GENRES]
      : heading.toLowerCase().includes("tv") ? TV_GENRES : MOVIE_GENRES;
    return source.filter((value, index, all) => all.findIndex((item) => item.id === value.id) === index);
  }, [heading, showTypeFilter]);
  const years = useMemo(availableYears, []);

  const [genre, setGenre] = useState(initialGenre || "all");
  const [year, setYear] = useState(initialYear || "all");
  const [sort, setSort] = useState<SortValue>(() => normalizeSort(initialSort));
  const [rating, setRating] = useState(initialRating || "all");
  const [votes, setVotes] = useState(initialVotes || "all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => normalizeType(initialType));
  const [results, setResults] = useState<CatalogItem[]>(initialItems);
  const [totalResults, setTotalResults] = useState(initialItems.length);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const mediaType = showTypeFilter ? typeFilter : heading.toLowerCase().includes("tv") ? "tv" : "movie";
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
    const controller = new AbortController();
    let live = true;
    setLoading(true);
    setLoadingMore(false);
    setError("");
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
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; controller.abort(); };
  }, [buildQuery]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    setError("");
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
    if (showTypeFilter && typeFilter !== "all") params.set("type", typeFilter);
    const query = params.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : ""));
  }, [sort, genre, year, rating, votes, typeFilter, showTypeFilter]);

  const resetFilters = () => {
    setGenre("all");
    setYear("all");
    setSort("popular");
    setRating("all");
    setVotes("all");
    setTypeFilter("all");
  };
  const hasActiveFilters = genre !== "all" || year !== "all" || sort !== "popular" || rating !== "all" || votes !== "all" || (showTypeFilter && typeFilter !== "all");
  const surpriseMe = () => {
    if (!results.length) return;
    router.push(detailHref(results[Math.floor(Math.random() * results.length)]));
  };
  const providerLogo = provider?.logo_path ? tmdbImage(provider.logo_path, "w154") : null;
  const tabs: { value: TypeFilter; label: string }[] = [
    { value: "all", label: "All" },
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
        ) : <h1 className="bf-page-title">{heading}</h1>}

        <div className="bf-filterbar" aria-label="Browse filters">
          {showTypeFilter ? (
            <div className="bf-provider-tabs" role="tablist" aria-label="Media type">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === tab.value}
                  data-testid={`type-tab-${tab.value}`}
                  onClick={() => setTypeFilter(tab.value)}
                  className={cn("bf-provider-tab", typeFilter === tab.value && "active")}
                >{tab.label}</button>
              ))}
            </div>
          ) : null}
          <button type="button" data-testid="surprise-me" onClick={surpriseMe} disabled={!results.length || loading} className="bf-filter-action">
            <Shuffle className="h-4 w-4" aria-hidden="true" /> <span>Surprise me</span>
          </button>
          <select aria-label="Genre" data-testid="filter-genre" className="bf-filter-select" value={genre} onChange={(event) => setGenre(event.target.value)}>
            <option value="all">Genre</option>
            {genreChoices.map((item) => <option key={item.id} value={String(item.id)}>{item.name}</option>)}
          </select>
          <select aria-label="Year" data-testid="filter-year" className="bf-filter-select" value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="all">Year</option>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Sort by" data-testid="filter-sort" className="bf-filter-select" value={sort} onChange={(event) => setSort(event.target.value as SortValue)}>
            {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select aria-label="Minimum rating" data-testid="filter-rating" className="bf-filter-select" value={rating} onChange={(event) => setRating(event.target.value)}>
            <option value="all">Rating</option>
            {RATING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select aria-label="Minimum votes" data-testid="filter-votes" className="bf-filter-select" value={votes} onChange={(event) => setVotes(event.target.value)}>
            <option value="all">Votes</option>
            {VOTE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          {hasActiveFilters ? (
            <button type="button" data-testid="reset-filters" onClick={resetFilters} className="bf-filter-action">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> <span>Reset</span>
            </button>
          ) : null}
          <span className="bf-result-count" data-testid="result-count" aria-live="polite">
            {loading ? "Loading…" : totalResults.toLocaleString("en-US") + " titles"}
          </span>
        </div>

        {error ? <p role="status" className="bf-browse-error">{error}</p> : null}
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

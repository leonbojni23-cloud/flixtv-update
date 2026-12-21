"use client";

import { useEffect, useState } from "react";
import { Clapperboard, RotateCcw, Search, Tv, X } from "lucide-react";
import { PosterCard } from "@/components/ui/PosterCard";
import { cn } from "@/lib/format";
import type { CatalogItem, MediaType } from "@/lib/types";

type TypeFilter = "all" | MediaType;

const QUICK_SEARCHES = ["Dune", "Avengers", "Spider-Man", "Tulsa King", "Superman", "Avatar"];

const TYPE_TABS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV Shows" },
];

export function SearchView({
  initialQuery = "",
  initialType = "all",
}: {
  initialQuery?: string;
  initialType?: string;
}) {
  const firstQuery = initialQuery.trim();
  const firstType: TypeFilter = initialType === "movie" || initialType === "tv" ? initialType : "all";

  const [input, setInput] = useState(firstQuery);
  const [query, setQuery] = useState(firstQuery);
  const [type, setType] = useState<TypeFilter>(firstType);
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(Boolean(firstQuery));
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  /* Debounce typing → query */
  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed === query) return;
    const t = window.setTimeout(() => setQuery(trimmed), 180);
    return () => window.clearTimeout(t);
  }, [input, query]);

  /* Keep the URL shareable (without triggering a navigation) */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (query) params.set("query", query);
    if (type !== "all") params.set("type", type);
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [query, type]);

  /* Fetch one fast first page. Avoid empty requests and keep current results while refreshing. */
  useEffect(() => {
    if (!query) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let live = true;
    setLoading(true);
    setError(null);
    window.dispatchEvent(new Event("flxtv:loading-start"));
    const params = new URLSearchParams({ query, type, limit: "20" });
    fetch(`/api/search?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as { results?: CatalogItem[] };
      })
      .then((data) => {
        if (live) setResults(Array.isArray(data.results) ? data.results : []);
      })
      .catch((err: unknown) => {
        if (!live || (err as { name?: string })?.name === "AbortError") return;
        setError("We couldn't load search results right now. Please try again.");
      })
      .finally(() => {
        window.dispatchEvent(new Event("flxtv:loading-end"));
        if (live) setLoading(false);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [query, type, retryTick]);

  const runQuickSearch = (term: string) => {
    setInput(term);
    setQuery(term);
  };

  const clearSearch = () => {
    setInput("");
    setQuery("");
  };

  return (
    <div className="v3-gutter pb-6 pt-28 md:pt-32" data-testid="search-page">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/90">Search</p>
      <h1 className="v3-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
        Find something to watch
      </h1>
      <p className="mt-3 max-w-2xl text-sm text-white/55 md:text-base">
        Search movies, TV shows and anime by title or keyword — results update as you type.
      </p>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(input.trim());
        }}
        className="mt-6 max-w-2xl"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/40"
            aria-hidden="true"
          />
          <input
            data-testid="search-input"
            type="search"
            name="query"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search movies, TV shows, anime..."
            aria-label="Search titles"
            autoComplete="off"
            spellCheck={false}
            className="h-14 w-full rounded-2xl border border-white/10 bg-white/[0.06] pl-12 pr-14 text-base text-white placeholder-white/35 shadow-[0_10px_40px_rgba(0,0,0,0.35)] outline-none backdrop-blur-2xl transition focus:border-amber-300/50 focus:bg-white/[0.08]"
          />
          {input ? (
            <button
              type="button"
              aria-label="Clear search"
              data-testid="search-clear"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.08] text-white/60 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Filter by media type"
          className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-1 backdrop-blur-xl"
        >
          {TYPE_TABS.map((tab) => {
            const active = type === tab.value;
            const Icon = tab.value === "movie" ? Clapperboard : tab.value === "tv" ? Tv : null;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`search-tab-${tab.value}`}
                onClick={() => setType(tab.value)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium transition",
                  active ? "bg-white text-black" : "text-white/65 hover:text-white"
                )}
              >
                {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {!input ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium uppercase tracking-wider text-white/40">Popular searches</span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              data-testid={`quick-search-${term.toLowerCase()}`}
              onClick={() => runQuickSearch(term)}
              className="rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-[13px] font-medium text-white/75 transition hover:border-white/20 hover:bg-white/10 hover:text-white"
            >
              {term}
            </button>
          ))}
        </div>
      ) : null}

      {/* Result summary */}
      <div className="mt-7 flex min-h-6 flex-wrap items-center justify-between gap-2 text-sm text-white/50">
        {loading ? (
          <p className="flex items-center gap-2" data-testid="search-status">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-amber-300" aria-hidden="true" />
            Searching…
          </p>
        ) : error ? (
          <p className="text-red-300" data-testid="search-status">
            {error}
          </p>
        ) : (
          <p data-testid="search-status" aria-live="polite">
            {query ? (
              <>
                <span className="font-medium text-white/80">{results.length}</span> result
                {results.length === 1 ? "" : "s"} for{" "}
                <span className="font-medium text-amber-200">&ldquo;{query}&rdquo;</span>
              </>
            ) : (
              <>
                Popular titles to get you started · <span className="font-medium text-white/80">{results.length}</span>{" "}
                {results.length === 1 ? "title" : "titles"}
              </>
            )}
          </p>
        )}
        {error ? (
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </button>
        ) : null}
      </div>

      {/* Results */}
      <div className="mt-5">
        {loading && !results.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="v3-shimmer aspect-[2/3] rounded-xl bg-white/[0.04]" aria-hidden="true" />
            ))}
          </div>
        ) : error ? (
          <div className="v3-glass mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
            <p className="text-2xl" aria-hidden="true">
              📡
            </p>
            <p className="text-sm text-white/70">{error}</p>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black transition hover:bg-white/90"
            >
              Try again
            </button>
          </div>
        ) : results.length ? (
          <div
            className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6 transition-opacity ${loading ? "opacity-55" : "opacity-100"}`}
            data-testid="search-grid"
            aria-busy={loading}
          >
            {results.map((item) => (
              <div key={`${item.media_type}-${item.id}`} className="v3-card-in">
                <PosterCard item={item} />
              </div>
            ))}
          </div>
        ) : (
          <div
            className="v3-glass mx-auto mt-2 flex max-w-lg flex-col items-center gap-4 rounded-3xl px-6 py-14 text-center"
            data-testid="search-empty"
          >
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.06] text-2xl"
              aria-hidden="true"
            >
              🔍
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">No results for &ldquo;{query}&rdquo;</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-white/55">
                Check the spelling or try a different keyword. You can also switch the media type filter above.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(type !== "all" ? ["all" as TypeFilter] : []).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  Search all types
                </button>
              ))}
              <button
                type="button"
                onClick={clearSearch}
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
              >
                Clear search
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

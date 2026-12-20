"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { MOVIE_GENRES } from "@/lib/constants";
import { detailHref, tmdbImage, watchHref } from "@/lib/format";
import type { CatalogItem, MediaType } from "@/lib/types";

type CatalogSection = {
  id: string;
  key: string;
  title: string;
  nav: string;
};

const MOVIE_SECTIONS: CatalogSection[] = [
  { id: "section-movie-trending", key: "trending", title: "Filma në trend", nav: "Në trend" },
  { id: "section-movie-popular", key: "popular", title: "Filma të njohur", nav: "Të njohur" },
  { id: "section-movie-top", key: "top", title: "Filmat më të vlerësuar", nav: "Më të vlerësuar" },
  { id: "section-movie-now", key: "now", title: "Në kinema", nav: "Në kinema" },
  { id: "section-movie-upcoming", key: "upcoming", title: "Së shpejti", nav: "Së shpejti" },
];

const TV_SECTIONS: CatalogSection[] = [
  { id: "section-show-trending", key: "trending", title: "Seriale në trend", nav: "Në trend" },
  { id: "section-show-popular", key: "popular", title: "Seriale të njohura", nav: "Të njohur" },
  { id: "section-show-top", key: "top", title: "Serialet më të vlerësuara", nav: "Më të vlerësuara" },
  { id: "section-show-airing", key: "airing", title: "Në transmetim aktualisht", nav: "Në transmetim" },
  { id: "section-show-today", key: "today", title: "Sot në televizion", nav: "Sot" },
  { id: "section-show-action-adventure", key: "action-adventure", title: "Aksion dhe aventurë Series", nav: "" },
  { id: "section-show-scifi-fantasy", key: "scifi-fantasy", title: "Fantashkencë dhe fantazi Series", nav: "" },
  { id: "section-show-crime-drama", key: "crime-drama", title: "Crime & Drama Series", nav: "" },
  { id: "section-show-comedy-romance", key: "comedy-romance", title: "Komedi dhe romancë Series", nav: "" },
  { id: "section-show-mystery-thriller", key: "mystery-thriller", title: "Mystery & Thriller Series", nav: "" },
];

const GENRE_MIXES: Record<number, number[]> = {
  28: [12, 878, 53, 80, 18, 14],
  12: [28, 14, 878, 10751, 16, 37],
  16: [10751, 12, 14, 35, 878, 10402],
  35: [10749, 28, 80, 18, 10751, 14, 16],
  80: [53, 18, 28, 9648, 35, 12],
  99: [36, 10402, 18, 10752, 10751],
  18: [10749, 80, 53, 36, 10752, 35],
  10751: [16, 35, 12, 14, 10749, 28],
  14: [12, 28, 10751, 10749, 878, 16],
  36: [18, 10752, 10749, 99, 28],
  27: [53, 9648, 80, 878, 18, 14],
  10402: [18, 10749, 35, 16, 99],
  9648: [53, 80, 18, 27, 878],
  10749: [35, 18, 14, 10402, 10751, 36],
  878: [28, 12, 53, 18, 14, 27],
  53: [28, 80, 9648, 27, 18, 878],
  10752: [28, 18, 36, 80, 12],
  37: [28, 12, 18, 36, 80, 10752],
};

const GENRE_LABELS = new Map<number, string>([
  [28, "Aksion"], [12, "Aventurë"], [16, "Animacion"], [35, "Komedi"],
  [80, "Krim"], [99, "Dokumentar"], [18, "Dramë"], [10751, "Familjar"],
  [14, "Fantazi"], [36, "Histori"], [27, "Horror"], [10402, "Muzikë"],
  [9648, "Mister"], [10749, "Romancë"], [878, "Fantashkencë"],
  [53, "Thriller"], [10752, "Luftë"], [37, "Western"],
]);
const PAGE_LIMIT = 10;

function uniqueWithPosters(items: CatalogItem[]): CatalogItem[] {
  const seen = new Set<number>();
  return items.filter((item) => {
    if (!item.poster_path || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function LegacyCatalogCard({ item, priority = false }: { item: CatalogItem; priority?: boolean }) {
  const image = tmdbImage(item.poster_path, "w342");
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  const rating = Number(item.vote_average) || 0;
  const details = detailHref(item);

  return (
    <article className="legacy-catalog-card" data-testid="catalog-poster-card" data-media-id={item.id} data-media-type={item.media_type}>
      <div className="legacy-catalog-art">
        <Link href={details} className="legacy-catalog-art-link" title={item.title} aria-label={item.title}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={item.title} loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined} />
          ) : (
            <span className="legacy-catalog-placeholder">FLIXTV</span>
          )}
        </Link>
        {rating > 0 ? (
          <span className="legacy-catalog-rating" aria-label={"Vlerësimi " + rating.toFixed(1)}>
            <span aria-hidden="true">★</span> {rating.toFixed(1)}
          </span>
        ) : null}
        <span className="legacy-catalog-hover">
          <Link href={watchHref(item)} className="legacy-catalog-play-link" aria-label={"Luaj " + item.title}>
            <span className="legacy-catalog-play"><Play size={21} fill="currentColor" aria-hidden="true" /></span>
          </Link>
        </span>
      </div>
      <Link href={details} className="legacy-catalog-title" title={item.title}>{item.title}</Link>
      <span className="legacy-catalog-year">{year}{item.media_type === "tv" ? " · TV" : ""}</span>
    </article>
  );
}

function CatalogRow({
  type,
  section,
  title,
  id,
  genreIds,
}: {
  type: MediaType;
  section?: string;
  title: string;
  id: string;
  genreIds?: number[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const genreKey = (genreIds || []).join(",");
  const rowKey = type + "|" + (section || "genre") + "|" + genreKey;
  const makeUrl = useCallback((pageNumber: number) => {
    if (genreKey) {
      const params = new URLSearchParams({
        mediaType: type,
        page: String(pageNumber),
        limit: "20",
        sort: "popular",
        region: "AL",
        genre: genreKey,
      });
      return "/api/discover?" + params.toString();
    }
    const params = new URLSearchParams({ type, section: section || "trending", page: String(pageNumber) });
    return "/api/catalog-row?" + params.toString();
  }, [type, section, genreKey]);

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setItems([]);
    setPage(0);
    setTotalPages(1);
    setLoading(true);
    setLoadingMore(false);
    setError("");

    fetch(makeUrl(1), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Nuk u ngarkuan titujt. Provo përsëri.");
        return response.json() as Promise<{ results?: CatalogItem[]; total_pages?: number }>;
      })
      .then((data) => {
        if (!live) return;
        const results = uniqueWithPosters(Array.isArray(data.results) ? data.results : []);
        setItems(results);
        setPage(1);
        setTotalPages(Math.max(1, Math.min(PAGE_LIMIT, Number(data.total_pages) || 1)));
      })
      .catch((cause: unknown) => {
        if (!live || (cause instanceof DOMException && cause.name === "AbortError")) return;
        setError(cause instanceof Error ? cause.message : "Nuk u ngarkuan titujt.");
      })
      .finally(() => { if (live) setLoading(false); });

    return () => {
      live = false;
      controller.abort();
    };
  }, [rowKey, makeUrl]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || page === 0 || page >= totalPages) return;
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetch(makeUrl(page + 1));
      if (!response.ok) throw new Error("Nuk u ngarkuan titujt e tjerë.");
      const data = await response.json() as { results?: CatalogItem[]; total_pages?: number };
      const nextItems = uniqueWithPosters(Array.isArray(data.results) ? data.results : []);
      setItems((current) => uniqueWithPosters([...current, ...nextItems]));
      setPage((current) => current + 1);
      setTotalPages(Math.max(1, Math.min(PAGE_LIMIT, Number(data.total_pages) || totalPages)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nuk u ngarkuan titujt e tjerë.");
    } finally {
      setLoadingMore(false);
    }
  }, [loading, loadingMore, page, totalPages, makeUrl]);

  useEffect(() => {
    const root = scrollerRef.current;
    const target = sentinelRef.current;
    if (!root || !target || loading || loadingMore || page === 0 || page >= totalPages || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { root, rootMargin: "0px 420px 0px 0px", threshold: 0 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [loading, loadingMore, page, totalPages, loadMore]);

  return (
    <section id={id} className="legacy-catalog-row-section">
      <div className="legacy-catalog-section-heading"><h2>{title}</h2></div>
      <div ref={scrollerRef} className="legacy-catalog-row" data-testid={id + "-row"}>
        {items.map((item, index) => <LegacyCatalogCard key={item.media_type + "-" + item.id} item={item} priority={index < 4 && page === 1} />)}
        {loading ? <span className="legacy-catalog-status">Po ngarkohen titujt…</span> : null}
        {!loading && !items.length && !error ? <span className="legacy-catalog-status">Nuk u gjetën tituj.</span> : null}
        {error ? <span className="legacy-catalog-status legacy-catalog-error">{error}</span> : null}
        {loadingMore ? <span className="legacy-catalog-more-status">Po ngarkohen më shumë…</span> : null}
        {page > 0 && page < totalPages ? <span ref={sentinelRef} className="legacy-catalog-sentinel" aria-hidden="true" /> : null}
      </div>
    </section>
  );
}

export function CatalogPage({ type }: { type: MediaType }) {
  const sections = useMemo(() => type === "movie" ? MOVIE_SECTIONS : TV_SECTIONS, [type]);
  const navSections = useMemo(() => sections.slice(0, 5), [sections]);
  const [selectedGenre, setSelectedGenre] = useState("");
  const [activeSection, setActiveSection] = useState(navSections[0]?.id || "");
  const genreId = Number(selectedGenre);
  const selectedGenreName = GENRE_LABELS.get(genreId) || "";

  useEffect(() => {
    if (selectedGenre || typeof IntersectionObserver === "undefined") return;
    const root = document.querySelector('[data-testid="app-scroll"]');
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target instanceof HTMLElement) setActiveSection(visible[0].target.id);
    }, { root, rootMargin: "-120px 0px -68% 0px", threshold: 0 });
    for (const section of navSections) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [type, selectedGenre, navSections]);

  useEffect(() => {
    if (!selectedGenre) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("legacy-genre-collections")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedGenre]);

  const heading = type === "movie"
    ? (selectedGenre ? selectedGenreName + " filma" : "Filma")
    : "Seriale";
  const overline = type === "movie" ? "EKRANI I MADH" : "SERIALE DHE HISTORI";

  const handleJump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const relatedGenres = selectedGenre
    ? [...new Set(GENRE_MIXES[genreId] || [])]
    : [];

  return (
    <div className="legacy-catalog-page" data-testid="catalog-page" data-catalog-type={type}>
      <header className="legacy-catalog-head">
        <div className="legacy-catalog-head-main">
          <div className="legacy-catalog-overline"><span className="legacy-catalog-live-dot" />{overline}</div>
          <h1>{heading}</h1>
        </div>
        <div className="legacy-catalog-head-side">
          <span className="legacy-catalog-index">FLIXTV&nbsp; / &nbsp;KOLEKSION</span>
          <span className="legacy-catalog-head-line" />
        </div>

        {!selectedGenre ? (
          <nav className="legacy-catalog-jump-nav" aria-label={type === "movie" ? "Movies categories" : "Kategoritë e serialeve"}>
            {navSections.map((section) => (
              <a
                key={section.id}
                href={"#" + section.id}
                className={activeSection === section.id ? "is-current" : ""}
                onClick={(event) => handleJump(event, section.id)}
              >
                {section.nav}
              </a>
            ))}
          </nav>
        ) : null}

        {type === "movie" ? (
          <div className="legacy-movie-genre-filter">
            <label htmlFor="movie-genre-select">
              <span className="legacy-genre-filter-icon" aria-hidden="true">☷</span>
              <span>Shfleto sipas zhanrit</span>
            </label>
            <select
              id="movie-genre-select"
              value={selectedGenre}
              onChange={(event) => setSelectedGenre(event.target.value)}
            >
              <option value="">Zgjidh një zhanër</option>
              {MOVIE_GENRES.map((genre) => (
                <option key={genre.id} value={String(genre.id)}>{GENRE_LABELS.get(genre.id) || genre.name}</option>
              ))}
            </select>
          </div>
        ) : null}
      </header>

      {!selectedGenre ? (
        sections.map((section) => (
          <CatalogRow
            key={section.id}
            type={type}
            section={section.key}
            title={section.title}
            id={section.id}
          />
        ))
      ) : (
        <div id="legacy-genre-collections" className="legacy-genre-collections" aria-live="polite">
          <CatalogRow
            key={"genre-" + selectedGenre}
            type="movie"
            title={selectedGenreName + " Movies"}
            id="legacy-genre-primary"
            genreIds={[genreId]}
          />
          {relatedGenres.map((secondary, index) => (
            <CatalogRow
              key={"genre-" + selectedGenre + "-" + secondary}
              type="movie"
              title={selectedGenreName + " + " + (GENRE_LABELS.get(secondary) || "Drama")}
              id={"legacy-genre-related-" + index}
              genreIds={[genreId, secondary]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

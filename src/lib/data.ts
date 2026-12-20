import seedJson from "@/data/seed.json";
import { PROVIDERS, MOVIE_GENRES, TV_GENRES, genreName, PROVIDER_BY_SLUG } from "./constants";
import { hashId } from "./format";
import type { CatalogItem, Episode, MediaType, SeedData, Season, TitleDetail } from "./types";

const seed = seedJson as unknown as SeedData;

/* ------------------------------------------------------------------ */
/* Catalog access                                                      */
/* ------------------------------------------------------------------ */

export function getRows(): Record<string, CatalogItem[]> {
  return seed.rows;
}

export function getRow(name: string): CatalogItem[] {
  return seed.rows[name] || [];
}

export function getCatalog(): CatalogItem[] {
  return seed.catalog;
}

export function getCatalogByType(type: MediaType): CatalogItem[] {
  return seed.catalog.filter((i) => i.media_type === type);
}

const ANIME_IDS = new Set(seed.rows.anime?.map((i) => `${i.media_type}:${i.id}`) || []);

export function isAnime(item: Pick<CatalogItem, "id" | "media_type">): boolean {
  return ANIME_IDS.has(`${item.media_type}:${item.id}`) || (seed.rows.anime || []).some((i) => i.id === item.id);
}

export function getAnimeCatalog(): CatalogItem[] {
  return seed.catalog.filter((i) => isAnime(i));
}

/** Mixed daily top 10 (movies + series), sorted by popularity, like the home "Top 10 today" row. */
export function getTopTen(): CatalogItem[] {
  const seen = new Set<string>();
  const mixed = [...getRow("trendingDayMovies"), ...getRow("trendingDayTv"), ...getRow("popularTv")].filter((i) => {
    const k = `${i.media_type}:${i.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return mixed.sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 10);
}

/** Popular this week — interleaved movies + series. */
export function getPopularThisWeek(): CatalogItem[] {
  const movies = getRow("popularMovies").slice(0, 10);
  const tv = getRow("popularTv").slice(0, 10);
  const out: CatalogItem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.max(movies.length, tv.length); i++) {
    for (const it of [movies[i], tv[i]]) {
      if (!it) continue;
      const k = `${it.media_type}:${it.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(it);
    }
  }
  return out;
}

export function getHeroItems(): Array<
  CatalogItem & { logo_path?: string | null; trailer_key?: string | null; genres?: { id: number; name: string }[] }
> {
  const picks: CatalogItem[] = [];
  const seen = new Set<number>();
  for (const it of getRow("trendingDayMovies")) {
    if (!it.backdrop_path || seen.has(it.id)) continue;
    seen.add(it.id);
    picks.push(it);
    if (picks.length >= 10) break;
  }
  if (picks.length < 5) {
    for (const it of getRow("trendingWeekMovies")) {
      if (!it.backdrop_path || seen.has(it.id)) continue;
      seen.add(it.id);
      picks.push(it);
      if (picks.length >= 10) break;
    }
  }
  return picks.map((it) => {
    const d = seed.details[`${it.media_type}:${it.id}`];
    return {
      ...it,
      logo_path: d?.logo_path || null,
      trailer_key: d?.trailerKey || d?.videos?.[0]?.key || null,
      genres: d?.genres?.length ? d.genres : it.genre_ids.map((id) => ({ id, name: genreName(id) })),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Details                                                             */
/* ------------------------------------------------------------------ */

function synthesizeEpisodes(season: Season, detail: Partial<TitleDetail>): Episode[] {
  const count = Math.min(Math.max(season.episode_count || 0, 1), 40);
  const runtime = detail.episode_run_time?.[0] || 45;
  return Array.from({ length: count }, (_, i) => ({
    episode_number: i + 1,
    season_number: season.season_number,
    name: `Episode ${i + 1}`,
    overview: "",
    runtime,
    still_path: null,
    air_date: null,
    vote_average: 0,
  }));
}

function fallbackDetail(type: MediaType, id: number): TitleDetail | null {
  const item =
    seed.catalog.find((i) => i.media_type === type && i.id === id) ||
    seed.catalog.find((i) => i.id === id);
  if (!item) return null;
  const genres = item.genre_ids.map((gid) => ({ id: gid, name: genreName(gid) }));
  const seasons: Season[] =
    type === "tv"
      ? [
          {
            season_number: 1,
            name: "Season 1",
            episode_count: 1,
            episodes: [
              {
                episode_number: 1,
                season_number: 1,
                name: "Episode 1",
                overview: item.overview,
                runtime: 45,
                still_path: null,
                air_date: item.first_air_date || null,
                vote_average: item.vote_average,
              },
            ],
          },
        ]
      : [];
  return {
    ...item,
    kind: type,
    genres,
    credits: { cast: [], crew: [] },
    videos: [],
    trailerKey: null,
    logo_path: null,
    certification: null,
    seasons,
    info: [],
    facts: [],
  };
}

export function getDetail(type: MediaType, id: number): TitleDetail | null {
  const key = `${type}:${id}`;
  const found = seed.details[key];
  if (!found) return fallbackDetail(type, id);
  const detail: TitleDetail = {
    ...found,
    kind: type,
    media_type: type,
    credits: found.credits || { cast: [], crew: [] },
    videos: found.videos || [],
    genres: found.genres || [],
    seasons: (found.seasons || [])
      .slice()
      .sort((a, b) => a.season_number - b.season_number)
      .map((s) => ({
        ...s,
        episodes: s.episodes && s.episodes.length ? s.episodes : synthesizeEpisodes(s, found),
      })),
  };
  return detail;
}

export function getDetailKey(type: MediaType, id: number): string {
  return `${type}:${id}`;
}

export function getSeason(detail: TitleDetail, seasonNumber: number): Season | null {
  if (detail.kind !== "tv") return null;
  return (
    detail.seasons.find((s) => s.season_number === seasonNumber) ||
    detail.seasons.find((s) => s.season_number === 1) ||
    detail.seasons[0] ||
    null
  );
}

export function getEpisode(detail: TitleDetail, seasonNumber: number, episodeNumber: number): Episode | null {
  const season = getSeason(detail, seasonNumber);
  if (!season) return null;
  return season.episodes.find((e) => e.episode_number === episodeNumber) || season.episodes[0] || null;
}

/* ------------------------------------------------------------------ */
/* Similar titles                                                      */
/* ------------------------------------------------------------------ */

export function getSimilar(type: MediaType, id: number, limit = 12): CatalogItem[] {
  const detail = getDetail(type, id);
  if (!detail) return [];
  const genreSet = new Set(detail.genres.map((g) => g.name));
  const pool = seed.catalog.filter((i) => i.media_type === type && i.id !== id);
  const scored = pool.map((item) => {
    let overlap = 0;
    for (const gid of item.genre_ids) {
      for (const g of detail.genres) if (g.id === gid) overlap++;
    }
    const genreNameOverlap = item.genre_ids.map(genreName).filter((n) => genreSet.has(n)).length;
    const score = Math.max(overlap, genreNameOverlap) * 100 + Math.log10((item.popularity || 1) + 1) * 12;
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score || (b.item.popularity || 0) - (a.item.popularity || 0));
  return scored.slice(0, limit).map((s) => s.item);
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export interface SearchResult extends CatalogItem {
  _score?: number;
}

export function searchCatalog(query: string, type?: MediaType | "all", limit = 80): SearchResult[] {
  const q = (query || "").trim().toLowerCase();
  const pool = seed.catalog.filter((i) => !type || type === "all" || i.media_type === type);
  if (!q) {
    return pool
      .slice()
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, limit);
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  const results: SearchResult[] = [];
  for (const item of pool) {
    const title = item.title.toLowerCase();
    const original = (item.original_title || "").toLowerCase();
    const overview = (item.overview || "").toLowerCase();
    const haystack = `${title} ${original} ${overview}`;
    if (!tokens.every((t) => haystack.includes(t))) continue;
    let score = 0;
    for (const t of tokens) {
      if (title === q) score += 240;
      else if (title.startsWith(t)) score += 90;
      else if (title.includes(t)) score += 60;
      if (original.includes(t)) score += 25;
      if (overview.includes(t)) score += 6;
    }
    // whole-phrase bonus
    if (title.includes(q)) score += 60;
    score += Math.log10((item.popularity || 1) + 1) * 8;
    results.push({ ...item, _score: score });
  }
  results.sort((a, b) => (b._score || 0) - (a._score || 0));
  return results.slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Misc API payloads                                                   */
/* ------------------------------------------------------------------ */

export function getPreview(type: MediaType, id: number) {
  const detail = getDetail(type, id);
  if (!detail) return null;
  return {
    trailerKey: detail.trailerKey || detail.videos?.find((v) => v.type === "Trailer")?.key || detail.videos?.[0]?.key || null,
    logoPath: detail.logo_path || null,
    runtime: detail.runtime || detail.episode_run_time?.[0] || null,
    backdropPath: detail.backdrop_path || null,
    title: detail.title,
  };
}

export function getGenresPayload() {
  return { movie: MOVIE_GENRES, tv: TV_GENRES };
}

export function getGenresForType(type: MediaType): { id: number; name: string }[] {
  return type === "movie" ? MOVIE_GENRES : TV_GENRES;
}

/* ------------------------------------------------------------------ */
/* Providers                                                           */
/* ------------------------------------------------------------------ */

function providerIndices(id: number): [number, number] {
  const a = hashId(id, 1) % PROVIDERS.length;
  let b = hashId(id, 7) % PROVIDERS.length;
  if (b === a) b = (b + 3) % PROVIDERS.length;
  return [a, b];
}

export function getProviderCatalog(slug: string, type?: MediaType | "all"): CatalogItem[] {
  const idx = PROVIDERS.findIndex((p) => p.slug === slug);
  if (idx < 0) return [];
  return seed.catalog
    .filter((i) => {
      const [a, b] = providerIndices(i.id);
      if (a !== idx && b !== idx) return false;
      return !type || type === "all" || i.media_type === type;
    })
    .sort((x, y) => (y.popularity || 0) - (x.popularity || 0));
}

export function getProvider(slug: string) {
  return PROVIDER_BY_SLUG[slug] || null;
}

/* ------------------------------------------------------------------ */
/* Build info / stats                                                  */
/* ------------------------------------------------------------------ */

const BUILD_TIME = process.env.BUILD_TIME || new Date().toISOString();

export function getBuildInfo() {
  return {
    buildTime: String(new Date(BUILD_TIME).getTime()),
    buildDate: new Date(BUILD_TIME).toISOString(),
    version: "1.0.0",
  };
}

export function getStats() {
  const movies = seed.catalog.filter((i) => i.media_type === "movie").length;
  const tv = seed.catalog.filter((i) => i.media_type === "tv").length;
  return {
    total: seed.catalog.length,
    movies,
    tv,
    anime: getAnimeCatalog().length,
    details: Object.keys(seed.details).length,
    generatedAt: seed.generatedAt,
  };
}

export function getAllDetailPaths(): Array<{ type: MediaType; id: number; slug: string; title: string }> {
  const items: Array<{ type: MediaType; id: number; slug: string; title: string }> = [];
  const seen = new Set<string>();
  for (const key of Object.keys(seed.details)) {
    const d = seed.details[key];
    if (!d) continue;
    const k = `${d.media_type}:${d.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    items.push({ type: d.media_type, id: d.id, slug: slugifyTitle(d.title), title: d.title });
  }
  return items;
}

function slugifyTitle(s: string): string {
  return (
    String(s || "title")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "title"
  );
}

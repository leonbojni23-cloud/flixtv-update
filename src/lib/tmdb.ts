import type { CatalogItem, Episode, MediaType, Provider, Season, TitleDetail } from "./types";
import { MOVIE_GENRES, TV_GENRES, PROVIDERS } from "./constants";

type Raw = Record<string, any>;
type Page<T> = { page: number; results: T[]; total_pages: number; total_results: number };

const API = "https://api.themoviedb.org/3";
const LANGUAGE = process.env.TMDB_LANGUAGE || "en-US";
const CACHE_SECONDS = 300;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function numeric(value: unknown): number {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}
function nullablePath(value: unknown): string | null {
  return typeof value === "string" && value.length ? value : null;
}
function genreMap(type: MediaType): Map<number, string> {
  return new Map((type === "movie" ? MOVIE_GENRES : TV_GENRES).map((g) => [g.id, g.name]));
}

async function tmdbFetch<T>(path: string, params: Record<string, string | number | boolean | undefined> = {}, revalidate = CACHE_SECONDS): Promise<T> {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) throw new Error("TMDB_API_KEY is not configured on the server.");
  const url = new URL(API + "/" + path.replace(/^\/+/, ""));
  url.searchParams.set("api_key", key);
  url.searchParams.set("language", LANGUAGE);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(name, String(value));
  }
  const response = await fetch(url.toString(), { next: { revalidate } });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error("TMDB request failed (" + response.status + "): " + message.slice(0, 180));
  }
  return response.json() as Promise<T>;
}

export function toCatalogItem(raw: Raw, forcedType?: MediaType): CatalogItem | null {
  const typeValue = forcedType || (raw.media_type === "tv" ? "tv" : raw.media_type === "movie" ? "movie" : undefined);
  if (!typeValue || !Number.isInteger(Number(raw.id)) || Number(raw.id) <= 0) return null;
  const title = text(typeValue === "tv" ? raw.name || raw.original_name : raw.title || raw.original_title);
  if (!title) return null;
  return {
    id: Number(raw.id),
    media_type: typeValue,
    title,
    original_title: text(typeValue === "tv" ? raw.original_name : raw.original_title) || undefined,
    overview: text(raw.overview),
    poster_path: nullablePath(raw.poster_path),
    backdrop_path: nullablePath(raw.backdrop_path),
    release_date: typeValue === "movie" ? nullablePath(raw.release_date) : null,
    first_air_date: typeValue === "tv" ? nullablePath(raw.first_air_date) : null,
    vote_average: numeric(raw.vote_average),
    vote_count: numeric(raw.vote_count),
    popularity: numeric(raw.popularity),
    genre_ids: Array.isArray(raw.genre_ids) ? raw.genre_ids.map(Number).filter(Number.isFinite) : [],
    original_language: text(raw.original_language),
    adult: Boolean(raw.adult),
  };
}

function mapPage(raw: Raw, type: MediaType): Page<CatalogItem> {
  const results = (Array.isArray(raw.results) ? raw.results : [])
    .map((item: Raw) => toCatalogItem(item, type))
    .filter((item: CatalogItem | null): item is CatalogItem => Boolean(item));
  return {
    page: numeric(raw.page) || 1,
    results,
    total_pages: numeric(raw.total_pages) || 1,
    total_results: numeric(raw.total_results) || results.length,
  };
}

function sortValue(sort: string | undefined): string {
  if (sort === "rating") return "vote_average.desc";
  if (sort === "votes") return "vote_count.desc";
  if (sort === "newest") return "primary_release_date.desc";
  return "popularity.desc";
}

export async function getDiscoverPage(options: {
  mediaType?: "movie" | "tv" | "anime" | "all";
  page?: number;
  limit?: number;
  sort?: string;
  genre?: string;
  year?: string;
  providerId?: number;
  region?: string;
  rating?: string;
  votes?: string;
} = {}): Promise<Page<CatalogItem>> {
  const type = options.mediaType || "movie";
  const page = Math.min(500, Math.max(1, Math.floor(options.page || 1)));
  const common = {
    page,
    sort_by: sortValue(options.sort),
    include_adult: false,
    ...(options.genre ? { with_genres: options.genre } : {}),
    ...(options.rating ? { "vote_average.gte": options.rating } : {}),
    ...(options.votes ? { "vote_count.gte": options.votes } : {}),
    ...(options.providerId ? {
      with_watch_providers: options.providerId,
      watch_region: options.region || "AL",
      with_watch_monetization_types: "flatrate|free|ads",
    } : {}),
  };
  if (type === "all") {
    const [movies, shows] = await Promise.all([
      tmdbFetch<Raw>("discover/movie", { ...common, sort_by: options.sort === "newest" ? "primary_release_date.desc" : sortValue(options.sort), ...(options.year ? { primary_release_year: options.year } : {}) }),
      tmdbFetch<Raw>("discover/tv", { ...common, sort_by: options.sort === "newest" ? "first_air_date.desc" : sortValue(options.sort), ...(options.year ? { first_air_date_year: options.year } : {}) }),
    ]);
    const merged = [
      ...mapPage(movies, "movie").results,
      ...mapPage(shows, "tv").results,
    ];
    if (options.sort === "rating") merged.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0) || (b.vote_count || 0) - (a.vote_count || 0));
    else if (options.sort === "votes") merged.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
    else if (options.sort === "newest") merged.sort((a, b) => {
      const ad = a.media_type === "tv" ? a.first_air_date || "" : a.release_date || "";
      const bd = b.media_type === "tv" ? b.first_air_date || "" : b.release_date || "";
      return bd.localeCompare(ad) || (b.popularity || 0) - (a.popularity || 0);
    });
    else merged.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return { page, results: merged, total_pages: Math.max(numeric(movies.total_pages), numeric(shows.total_pages), 1), total_results: numeric(movies.total_results) + numeric(shows.total_results) };
  }
  const actualType: MediaType = type === "anime" ? "tv" : type;
  const params: Record<string, string | number | boolean | undefined> = {
    ...common,
    sort_by: type === "anime" ? "popularity.desc" : (options.sort === "newest" && actualType === "tv" ? "first_air_date.desc" : sortValue(options.sort)),
    ...(options.year ? (actualType === "tv" ? { first_air_date_year: options.year } : { primary_release_year: options.year }) : {}),
    ...(type === "anime" ? { with_genres: options.genre || "16", with_original_language: "ja" } : {}),
  };
  const raw = await tmdbFetch<Raw>("discover/" + actualType, params);
  return mapPage(raw, actualType);
}

export async function getCatalogRowPage(type: MediaType, section: string, requestedPage = 1): Promise<Page<CatalogItem>> {
  const page = Math.min(10, Math.max(1, Math.floor(Number(requestedPage) || 1)));
  const routes: Record<MediaType, Record<string, { path: string; params?: Record<string, string | number | boolean | undefined> }>> = {
    movie: {
      trending: { path: "trending/movie/week" },
      popular: { path: "movie/popular" },
      top: { path: "movie/top_rated" },
      now: { path: "movie/now_playing" },
      upcoming: { path: "movie/upcoming" },
    },
    tv: {
      trending: { path: "trending/tv/week" },
      popular: { path: "tv/popular" },
      top: { path: "tv/top_rated" },
      airing: { path: "tv/on_the_air" },
      today: { path: "tv/airing_today" },
      "action-adventure": { path: "discover/tv", params: { with_genres: "10759", sort_by: "popularity.desc", include_adult: false } },
      "scifi-fantasy": { path: "discover/tv", params: { with_genres: "10765", sort_by: "popularity.desc", include_adult: false } },
      "crime-drama": { path: "discover/tv", params: { with_genres: "80,18", sort_by: "popularity.desc", include_adult: false } },
      "comedy-romance": { path: "discover/tv", params: { with_genres: "35,10749", sort_by: "popularity.desc", include_adult: false } },
      "mystery-thriller": { path: "discover/tv", params: { with_genres: "9648,53", sort_by: "popularity.desc", include_adult: false } },
    },
  };
  const route = routes[type]?.[section];
  if (!route) throw new Error("Unsupported catalogue section.");
  const raw = await tmdbFetch<Raw>(route.path, { page, ...(route.params || {}) });
  return mapPage(raw, type);
}

export async function getBrowseItems(type: "movie" | "tv" | "anime" | "all", pages = 4): Promise<CatalogItem[]> {
  const pageNumbers = Array.from({ length: Math.max(1, Math.min(4, pages)) }, (_, index) => index + 1);
  const pageResults = await Promise.all(pageNumbers.map((page) => getDiscoverPage({ mediaType: type, page, limit: 20 })));
  const items = pageResults.flatMap((page) => page.results);
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.media_type + ":" + item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function searchTMDB(query: string, type: MediaType | "all" = "all", limit = 60): Promise<CatalogItem[]> {
  const term = query.trim();
  if (!term) return [];
  const pages = Math.max(1, Math.min(5, Math.ceil(limit / 20)));
  const pageCalls = Array.from({ length: pages }, (_, index) => index + 1);
  const fetchType = async (media: MediaType) => {
    const responses = await Promise.all(pageCalls.map((page) => tmdbFetch<Raw>("search/" + media, {
      query: term, page, include_adult: false,
    }, 60)));
    return responses.flatMap((response) => mapPage(response, media).results);
  };
  if (type === "movie" || type === "tv") {
    return (await fetchType(type)).slice(0, limit);
  }
  const rawPages = await Promise.all(pageCalls.map((page) => tmdbFetch<Raw>("search/multi", {
    query: term, page, include_adult: false,
  }, 60)));
  return rawPages.flatMap((response) => (Array.isArray(response.results) ? response.results : [])
    .filter((item: Raw) => item.media_type === "movie" || item.media_type === "tv")
    .map((item: Raw) => toCatalogItem(item))
    .filter((item: CatalogItem | null): item is CatalogItem => Boolean(item)))
    .slice(0, limit);
}

export async function getTrendingItems(type: MediaType, window: "day" | "week" = "day", limit = 20): Promise<CatalogItem[]> {
  const raw = await tmdbFetch<Raw>("trending/" + type + "/" + window, { page: 1 });
  return mapPage(raw, type).results.slice(0, limit);
}

export async function getTrendingAll(window: "day" | "week" = "week", limit = 40): Promise<CatalogItem[]> {
  const raw = await tmdbFetch<Raw>("trending/all/" + window, { page: 1 });
  return (Array.isArray(raw.results) ? raw.results : [])
    .filter((item: Raw) => item.media_type === "movie" || item.media_type === "tv")
    .map((item: Raw) => toCatalogItem(item))
    .filter((item: CatalogItem | null): item is CatalogItem => Boolean(item))
    .slice(0, limit);
}

export async function getPopularItems(type: MediaType, limit = 20): Promise<CatalogItem[]> {
  const raw = await tmdbFetch<Raw>(type + "/popular", { page: 1 });
  return mapPage(raw, type).results.slice(0, limit);
}

export async function getTopRatedItems(type: MediaType, limit = 20): Promise<CatalogItem[]> {
  const raw = await tmdbFetch<Raw>(type + "/top_rated", { page: 1 });
  return mapPage(raw, type).results.slice(0, limit);
}

export async function getSimilarItems(type: MediaType, id: number, limit = 20): Promise<CatalogItem[]> {
  const raw = await tmdbFetch<Raw>(type + "/" + id + "/similar", { page: 1 });
  return mapPage(raw, type).results.slice(0, limit);
}

function mapEpisode(raw: Raw, seasonNumber: number): Episode {
  return {
    episode_number: numeric(raw.episode_number),
    season_number: numeric(raw.season_number) || seasonNumber,
    name: text(raw.name) || ("Episode " + raw.episode_number),
    overview: text(raw.overview),
    runtime: raw.runtime == null ? null : numeric(raw.runtime),
    still_path: nullablePath(raw.still_path),
    air_date: nullablePath(raw.air_date),
    vote_average: numeric(raw.vote_average),
  };
}

export async function getTitleDetail(type: MediaType, id: number): Promise<TitleDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const append = type === "movie" ? "credits,videos,images,release_dates" : "aggregate_credits,videos,images,content_ratings";
  const raw = await tmdbFetch<Raw>(type + "/" + id, { append_to_response: append }, 3600).catch(() => null);
  if (!raw || !raw.id) return null;
  const map = genreMap(type);
  const seasonSummaries: Raw[] = type === "tv" && Array.isArray(raw.seasons) ? raw.seasons : [];
  const selectedSeasons: Raw[] = seasonSummaries.length > 16
    ? [seasonSummaries.find((season) => numeric(season.season_number) === 1) || null, ...seasonSummaries.filter((season) => numeric(season.season_number) !== 1).slice(-15)]
        .filter((season): season is Raw => Boolean(season))
    : seasonSummaries;
  const seasons: Season[] = type === "tv"
    ? await Promise.all(selectedSeasons.map(async (summary: Raw) => {
        const number = numeric(summary.season_number);
        const seasonRaw = await tmdbFetch<Raw>("tv/" + id + "/season/" + number, {}, 3600).catch(() => summary);
        const episodes = (Array.isArray(seasonRaw.episodes) ? seasonRaw.episodes : []).map((episode: Raw) => mapEpisode(episode, number));
        return {
          season_number: number,
          name: text(seasonRaw.name) || text(summary.name) || (number === 0 ? "Specials" : "Season " + number),
          episode_count: numeric(seasonRaw.episodes?.length) || numeric(summary.episode_count),
          air_date: nullablePath(seasonRaw.air_date || summary.air_date),
          poster_path: nullablePath(seasonRaw.poster_path || summary.poster_path),
          overview: text(seasonRaw.overview || summary.overview),
          episodes,
        };
      }))
    : [];

  const castRaw: Raw[] = raw.credits?.cast || raw.aggregate_credits?.cast || [];
  const crewRaw: Raw[] = raw.credits?.crew || raw.aggregate_credits?.crew || [];
  const cast = castRaw.slice(0, 40).map((person: Raw, index: number) => ({
    id: numeric(person.id),
    name: text(person.name),
    character: text(person.character || person.roles?.[0]?.character),
    profile_path: nullablePath(person.profile_path),
    order: numeric(person.order) || index,
  }));
  const crew = crewRaw.map((person: Raw) => ({
    id: numeric(person.id),
    name: text(person.name),
    job: text(person.job || person.jobs?.[0]?.job),
    department: text(person.department || person.known_for_department),
    profile_path: nullablePath(person.profile_path),
  }));
  const videosRaw: Raw[] = raw.videos?.results || [];
  const videos = videosRaw.filter((video: Raw) => video.site === "YouTube" && video.key).map((video: Raw) => ({
    key: text(video.key),
    name: text(video.name),
    type: text(video.type),
    site: text(video.site),
    official: Boolean(video.official),
    published_at: nullablePath(video.published_at),
  }));
  const logos: Raw[] = raw.images?.logos || [];
  const logo = logos.find((item) => item.iso_639_1 === "en") || logos[0];
  let certification: string | null = null;
  if (type === "movie") {
    const releaseRows: Raw[] = raw.release_dates?.results || [];
    const preferred = releaseRows.find((row) => row.iso_3166_1 === (process.env.TMDB_WATCH_REGION || "US")) || releaseRows.find((row) => row.iso_3166_1 === "US");
    certification = preferred?.release_dates?.find((row: Raw) => row.certification)?.certification || null;
  } else {
    const ratingRows: Raw[] = raw.content_ratings?.results || [];
    const preferred = ratingRows.find((row) => row.iso_3166_1 === (process.env.TMDB_WATCH_REGION || "US")) || ratingRows.find((row) => row.iso_3166_1 === "US");
    certification = preferred?.rating || null;
  }
  const genres = Array.isArray(raw.genres) && raw.genres.length
    ? raw.genres.map((genre: Raw) => ({ id: numeric(genre.id), name: text(genre.name) }))
    : (raw.genre_ids || []).map((genreId: number) => ({ id: Number(genreId), name: map.get(Number(genreId)) || "Drama" }));
  const title = text(type === "tv" ? raw.name : raw.title) || "Untitled";
  const detail: TitleDetail = {
    kind: type,
    id: numeric(raw.id),
    media_type: type,
    title,
    original_title: text(type === "tv" ? raw.original_name : raw.original_title) || undefined,
    overview: text(raw.overview),
    tagline: text(raw.tagline) || undefined,
    poster_path: nullablePath(raw.poster_path),
    backdrop_path: nullablePath(raw.backdrop_path),
    logo_path: nullablePath(logo?.file_path),
    release_date: type === "movie" ? nullablePath(raw.release_date) : null,
    first_air_date: type === "tv" ? nullablePath(raw.first_air_date) : null,
    last_air_date: type === "tv" ? nullablePath(raw.last_air_date) : null,
    vote_average: numeric(raw.vote_average),
    vote_count: numeric(raw.vote_count),
    popularity: numeric(raw.popularity),
    runtime: raw.runtime == null ? null : numeric(raw.runtime),
    episode_run_time: Array.isArray(raw.episode_run_time) ? raw.episode_run_time.map(numeric) : [],
    status: text(raw.status),
    original_language: text(raw.original_language),
    genres,
    certification,
    trailerKey: videos.find((video) => video.type === "Trailer" && video.official)?.key || videos.find((video) => video.type === "Trailer")?.key || null,
    companies: (raw.production_companies || []).map((company: Raw) => ({
      id: numeric(company.id), name: text(company.name), logo_path: nullablePath(company.logo_path),
    })),
    credits: { cast, crew },
    videos,
    created_by: (raw.created_by || []).map((person: Raw) => ({
      id: numeric(person.id), name: text(person.name), profile_path: nullablePath(person.profile_path),
    })),
    number_of_seasons: type === "tv" ? numeric(raw.number_of_seasons) : null,
    number_of_episodes: type === "tv" ? numeric(raw.number_of_episodes) : null,
    seasons,
    belongs_to_collection: raw.belongs_to_collection ? {
      id: numeric(raw.belongs_to_collection.id), name: text(raw.belongs_to_collection.name),
    } : null,
    info: [],
  };
  return detail;
}

export async function getGenreLists(): Promise<{ movie: { id: number; name: string }[]; tv: { id: number; name: string }[] }> {
  const [movies, shows] = await Promise.all([
    tmdbFetch<Raw>("genre/movie/list", {}, 86400),
    tmdbFetch<Raw>("genre/tv/list", {}, 86400),
  ]);
  return {
    movie: Array.isArray(movies.genres) ? movies.genres : MOVIE_GENRES,
    tv: Array.isArray(shows.genres) ? shows.genres : TV_GENRES,
  };
}

function providerSlug(name: string): string {
  const normalized = name.toLowerCase().replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (normalized.includes("netflix")) return "netflix";
  if (normalized.includes("hbo") || normalized === "max") return "max";
  if (normalized.includes("disney")) return "disney-plus";
  if (normalized.includes("prime") || normalized.includes("amazon")) return "prime-video";
  if (normalized.includes("hulu")) return "hulu";
  if (normalized.includes("apple")) return "apple-tv";
  if (normalized.includes("paramount")) return "paramount-plus";
  if (normalized.includes("peacock")) return "peacock";
  if (normalized.includes("crunchyroll")) return "crunchyroll";
  return normalized;
}

export async function getWatchProviders(region = "AL"): Promise<Provider[]> {
  try {
    const [movieList, tvList] = await Promise.all([
      tmdbFetch<Raw>("watch/providers/movie", { watch_region: region }, 86400),
      tmdbFetch<Raw>("watch/providers/tv", { watch_region: region }, 86400),
    ]);
    const byId = new Map<number, Provider & { priority: number }>();
    for (const response of [movieList, tvList]) {
      for (const raw of Array.isArray(response.results) ? response.results : []) {
        const id = numeric(raw.provider_id);
        const name = text(raw.provider_name);
        if (!id || !name || /^justwatch/i.test(name)) continue;
        const existing = byId.get(id);
        if (existing) existing.priority = Math.min(existing.priority, typeof raw.display_priority === "number" ? numeric(raw.display_priority) : 999);
        else {
          const fallback = PROVIDERS.find((candidate) => candidate.provider_id === id);
          byId.set(id, {
            provider_id: id,
            slug: providerSlug(name),
            name,
            logo_path: nullablePath(raw.logo_path) || fallback?.logo_path || "",
            color: fallback?.color || "#536174",
            priority: typeof raw.display_priority === "number" ? numeric(raw.display_priority) : 999,
          });
        }
      }
    }
    const preferred = ["netflix", "max", "disney-plus", "prime-video", "hulu", "apple-tv", "paramount-plus", "peacock", "crunchyroll"];
    const providers = Array.from(byId.values()).sort((a, b) => {
      const ai = preferred.indexOf(a.slug), bi = preferred.indexOf(b.slug);
      return (ai < 0 ? 90 : ai) - (bi < 0 ? 90 : bi) || a.priority - b.priority || a.name.localeCompare(b.name);
    }).slice(0, 20);
    return providers.length ? providers.map(({ priority: _priority, ...provider }) => provider) : PROVIDERS;
  } catch (error) {
    console.warn("[TMDB] Region-specific provider list unavailable; using curated fallback.", error);
    return PROVIDERS;
  }
}

export async function getProvider(slug: string): Promise<Provider | null> {
  const providers = await getWatchProviders("AL");
  const normalized = slug === "disney" ? "disney-plus"
    : slug === "prime" ? "prime-video"
    : slug === "apple" ? "apple-tv"
    : slug === "paramount" ? "paramount-plus"
    : slug;
  return providers.find((provider) => provider.slug === normalized)
    || PROVIDERS.find((provider) => provider.slug === slug)
    || null;
}

export async function getProviderCatalog(slug: string): Promise<CatalogItem[]> {
  const provider = await getProvider(slug);
  if (!provider?.provider_id) return [];
  const responses = await Promise.all([
    getDiscoverPage({ mediaType: "movie", page: 1, providerId: provider.provider_id, region: "AL" }),
    getDiscoverPage({ mediaType: "tv", page: 1, providerId: provider.provider_id, region: "AL" }),
  ]);
  return responses.flatMap((page) => page.results)
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 40);
}

export async function getAnimeCatalog(): Promise<CatalogItem[]> {
  return getBrowseItems("anime", 4);
}

export async function getHomeData() {
  const [
    trendingMovies, trendingSeries, trendingWeek,
    popularMovies, popularSeries, topRatedMovies, topRatedSeries, anime, providers,
  ] = await Promise.all([
    getTrendingItems("movie", "day", 20),
    getTrendingItems("tv", "day", 20),
    getTrendingAll("week", 40),
    getPopularItems("movie", 20),
    getPopularItems("tv", 20),
    getTopRatedItems("movie", 20),
    getTopRatedItems("tv", 20),
    getAnimeCatalog(),
    getWatchProviders("AL"),
  ]);
  const unique = (items: CatalogItem[]) => {
    const seen = new Set<string>();
    return items.filter((item) => {
      const key = item.media_type + ":" + item.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const heroItems = unique([...trendingMovies, ...trendingSeries])
    .filter((item) => Boolean(item.backdrop_path))
    .slice(0, 8);
  const heroSlides = await Promise.all(heroItems.map(async (item) => {
    const append = item.media_type === "movie" ? "images,videos,release_dates" : "images,videos,content_ratings";
    const metadata = await tmdbFetch<Raw>(item.media_type + "/" + item.id, { append_to_response: append }, 3600).catch(() => null);
    const logos: Raw[] = Array.isArray(metadata?.images?.logos) ? metadata.images.logos : [];
    const logo = logos
      .filter((candidate: Raw) => typeof candidate.file_path === "string" && candidate.file_path)
      .sort((a: Raw, b: Raw) => {
        const score = (candidate: Raw) =>
          (candidate.iso_639_1 === "en" ? 300 : candidate.iso_639_1 === null ? 200 : 100)
          + numeric(candidate.vote_average) * 2 + Math.min(numeric(candidate.width), 4000) / 4000;
        return score(b) - score(a);
      })[0];
    const videos: Raw[] = Array.isArray(metadata?.videos?.results) ? metadata.videos.results : [];
    const youtubeVideos = videos.filter((video: Raw) => video.site === "YouTube" && video.key);
    const trailer = youtubeVideos.find((video: Raw) => video.type === "Trailer" && video.official)
      || youtubeVideos.find((video: Raw) => video.type === "Trailer")
      || youtubeVideos.find((video: Raw) => video.type === "Teaser");
    const region = process.env.TMDB_WATCH_REGION || "US";
    let certification: string | null = null;
    if (item.media_type === "movie") {
      const rows: Raw[] = metadata?.release_dates?.results || [];
      const selected = rows.find((row: Raw) => row.iso_3166_1 === region)
        || rows.find((row: Raw) => row.iso_3166_1 === "US")
        || rows.find((row: Raw) => row.iso_3166_1 === "AL") || rows[0];
      certification = selected?.release_dates?.find((release: Raw) => release.certification)?.certification || null;
    } else {
      const rows: Raw[] = metadata?.content_ratings?.results || [];
      const selected = rows.find((row: Raw) => row.iso_3166_1 === region)
        || rows.find((row: Raw) => row.iso_3166_1 === "US")
        || rows.find((row: Raw) => row.iso_3166_1 === "AL") || rows[0];
      certification = selected?.rating || null;
    }
    const genres = Array.isArray(metadata?.genres) && metadata.genres.length
      ? metadata.genres.map((genre: Raw) => ({ id: numeric(genre.id), name: text(genre.name) }))
      : item.genre_ids.map((id) => ({ id, name: genreMap(item.media_type).get(id) || "Drama" }));
    const episodeRuntime = Array.isArray(metadata?.episode_run_time)
      ? metadata.episode_run_time.find((value: unknown) => numeric(value) > 0)
      : null;
    return {
      ...item,
      logo_path: nullablePath(logo?.file_path),
      trailer_key: nullablePath(trailer?.key),
      certification,
      runtime: item.media_type === "movie"
        ? (metadata?.runtime == null ? null : numeric(metadata.runtime))
        : (episodeRuntime == null ? null : numeric(episodeRuntime)),
      genres,
    };
  }));
  const topTen = unique(trendingWeek).slice(0, 10);
  const popularThisWeek = unique(trendingWeek).slice(0, 20);
  return { heroSlides, topTen, trendingMovies, trendingSeries, popularThisWeek, topRatedMovies, topRatedSeries, popularMovies, popularSeries, anime, providers };
}

export async function getMediaLookup(items: Array<{ type: MediaType; id: number }>): Promise<CatalogItem[]> {
  const unique = items.filter((item, index, all) => all.findIndex((candidate) => candidate.type === item.type && candidate.id === item.id) === index).slice(0, 40);
  const results = await Promise.all(unique.map(async (item) => {
    try {
      const raw = await tmdbFetch<Raw>(item.type + "/" + item.id, {}, 3600);
      return toCatalogItem(raw, item.type);
    } catch {
      return null;
    }
  }));
  return results.filter((item): item is CatalogItem => Boolean(item));
}

export async function getMediaPreview(type: MediaType, id: number) {
  const detail = await getTitleDetail(type, id);
  if (!detail) return null;
  return {
    trailerKey: detail.trailerKey,
    logoPath: detail.logo_path,
    runtime: detail.runtime || detail.episode_run_time?.[0] || null,
    backdropPath: detail.backdrop_path,
    title: detail.title,
  };
}

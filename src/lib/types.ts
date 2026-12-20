export type MediaType = "movie" | "tv";

export interface CatalogItem {
  id: number;
  media_type: MediaType;
  title: string;
  original_title?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  vote_average: number;
  vote_count?: number;
  popularity?: number;
  genre_ids: number[];
  original_language?: string;
  adult?: boolean;
}

export interface CastMember {
  id: number;
  name: string;
  character?: string;
  profile_path?: string | null;
  order?: number;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
  department?: string;
  profile_path?: string | null;
}

export interface VideoItem {
  key: string;
  name: string;
  type: string;
  site: string;
  official?: boolean;
  published_at?: string | null;
}

export interface Episode {
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  runtime?: number | null;
  still_path?: string | null;
  air_date?: string | null;
  vote_average?: number;
}

export interface Season {
  season_number: number;
  name: string;
  episode_count: number;
  air_date?: string | null;
  poster_path?: string | null;
  overview?: string;
  episodes: Episode[];
}

export interface InfoFact {
  label: string;
  value: string;
}

export interface TitleDetail {
  kind: MediaType;
  id: number;
  media_type: MediaType;
  title: string;
  original_title?: string;
  overview: string;
  tagline?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  logo_path?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  last_air_date?: string | null;
  vote_average: number;
  vote_count?: number;
  popularity?: number;
  runtime?: number | null;
  episode_run_time?: number[];
  status?: string;
  original_language?: string;
  genres: { id: number; name: string }[];
  certification?: string | null;
  trailerKey?: string | null;
  companies?: { id: number; name: string; logo_path?: string | null }[];
  credits: { cast: CastMember[]; crew: CrewMember[] };
  videos: VideoItem[];
  facts?: string[];
  info?: InfoFact[];
  created_by?: { id: number; name: string; profile_path?: string | null }[];
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  seasons: Season[];
  belongs_to_collection?: { id: number; name: string } | null;
}

export interface Provider {
  provider_id?: number;
  slug: string;
  name: string;
  logo_path: string;
  color: string;
}

export interface SeedData {
  generatedAt: string;
  source: string;
  rows: Record<string, CatalogItem[]>;
  catalog: CatalogItem[];
  heroKeys: string[];
  details: Record<string, TitleDetail>;
}

/* ---- local library entries (localStorage) ---- */

export interface StoredItem {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  vote_average: number;
  release_date?: string | null;
  first_air_date?: string | null;
  addedAt?: string;
}

export interface ContinueEntry extends StoredItem {
  backdrop_path?: string | null;
  progress: number; // seconds watched
  duration: number; // total seconds
  source_index?: number;
  source_name?: string;
  season_number?: number;
  episode_number?: number;
  episode_title?: string;
  last_watched: string;
}

export interface Settings {
  trailers: boolean;
  imageLogos: boolean;
  spoilerFree: boolean;
  reduceMotion: boolean;
  autoplayNext: boolean;
  subtitles: boolean;
  subtitleLanguage: string;
  ads: boolean;
}

export type SettingsKey = keyof Settings;

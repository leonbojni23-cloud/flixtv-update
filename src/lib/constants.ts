import type { Provider } from "./types";

/* Streaming services shown in "Browse by service" (same set/order as the reference site). */
export const PROVIDERS: Provider[] = [
  { provider_id: 8, slug: "netflix", name: "Netflix", logo_path: "/rK1KljqmbvO9HQa1PBFLILWah72.png", color: "#e50914" },
  { provider_id: 1899, slug: "max", name: "HBO Max", logo_path: "/skypuy7SXuugIQeYg0IglmzoKaS.png", color: "#3d2bff" },
  { provider_id: 337, slug: "disney", name: "Disney+", logo_path: "/5eZ872CghnHFLB1j8grszbrx0dx.png", color: "#0f3bd8" },
  { provider_id: 9, slug: "prime", name: "Prime Video", logo_path: "/gMZdpavHmxFNnLpMHwVxfqeux2g.png", color: "#00a8e1" },
  { provider_id: 15, slug: "hulu", name: "Hulu", logo_path: "/44uAnmSqvA4yBOdbPWN8YgQHjWm.png", color: "#1ce783" },
  { provider_id: 350, slug: "apple", name: "Apple TV", logo_path: "/9icYBfYFcwgCbky5VdGUIKJ4C5i.png", color: "#6b7280" },
  { provider_id: 531, slug: "paramount", name: "Paramount+", logo_path: "/4N4BMd0Mm0kHAmF7RZgL5lW3cwc.png", color: "#0064ff" },
  { provider_id: 386, slug: "peacock", name: "Peacock", logo_path: "/a1UIdq5BrkcAxnxcUhFsNbXnxeu.png", color: "#f5b800" },
  { provider_id: 283, slug: "crunchyroll", name: "Crunchyroll", logo_path: "/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png", color: "#f47521" },
];

export const PROVIDER_BY_SLUG: Record<string, Provider> = Object.fromEntries(
  PROVIDERS.map((p) => [p.slug, p])
);

export const MOVIE_GENRES: { id: number; name: string }[] = [
  { id: 28, name: "Action" },
  { id: 12, name: "Adventure" },
  { id: 16, name: "Animation" },
  { id: 35, name: "Comedy" },
  { id: 80, name: "Crime" },
  { id: 99, name: "Documentary" },
  { id: 18, name: "Drama" },
  { id: 10751, name: "Family" },
  { id: 14, name: "Fantasy" },
  { id: 36, name: "History" },
  { id: 27, name: "Horror" },
  { id: 10402, name: "Music" },
  { id: 9648, name: "Mystery" },
  { id: 10749, name: "Romance" },
  { id: 878, name: "Science Fiction" },
  { id: 10770, name: "TV Movie" },
  { id: 53, name: "Thriller" },
  { id: 10752, name: "War" },
  { id: 37, name: "Western" },
];

export const TV_GENRES: { id: number; name: string }[] = [
  { id: 10759, name: "Action & Adventure" },
  { id: 16, name: "Animation" },
  { id: 35, name: "Comedy" },
  { id: 80, name: "Crime" },
  { id: 99, name: "Documentary" },
  { id: 18, name: "Drama" },
  { id: 10751, name: "Family" },
  { id: 10762, name: "Kids" },
  { id: 9648, name: "Mystery" },
  { id: 10763, name: "News" },
  { id: 10764, name: "Reality" },
  { id: 10765, name: "Sci-Fi & Fantasy" },
  { id: 10766, name: "Soap" },
  { id: 10767, name: "Talk" },
  { id: 10768, name: "War & Politics" },
  { id: 37, name: "Western" },
];

const GENRE_MAP: Record<number, string> = {};
for (const g of [...MOVIE_GENRES, ...TV_GENRES]) GENRE_MAP[g.id] = g.name;

export function genreName(id: number): string {
  return GENRE_MAP[id] || "Drama";
}

export function genreNames(ids: number[] | undefined, limit = 3): string[] {
  return (ids || []).map(genreName).filter((v, i, a) => a.indexOf(v) === i).slice(0, limit);
}

export const APP_NAME = "BoredFlix";
export const SITE_URL = "https://boredflix.to";
export const BRAND = {
  logo: "/brand/logo.svg",
  playBadge: "/brand/google-play-badge.svg",
  favicon: "/brand/favicon.svg",
};

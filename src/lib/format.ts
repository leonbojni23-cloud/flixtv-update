import type { CatalogItem, MediaType, TitleDetail } from "./types";
import { genreName } from "./constants";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function slugify(s: string): string {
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

export function tmdbImage(path: string | null | undefined, size = "w500"): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function itemTitle(item: Pick<CatalogItem, "title">): string {
  return item.title || "Untitled";
}

export function itemYear(item: Pick<CatalogItem, "release_date" | "first_air_date" | "media_type">): string {
  const d = item.media_type === "tv" ? item.first_air_date : item.release_date;
  return d ? String(d).slice(0, 4) : "TBA";
}

export function itemDate(item: Pick<CatalogItem, "release_date" | "first_air_date" | "media_type">): string | null {
  return (item.media_type === "tv" ? item.first_air_date : item.release_date) || null;
}

export function detailHref(item: { id: number; media_type: MediaType; title: string }): string {
  return `/${item.media_type}/${item.id}/${slugify(item.title)}`;
}

export function watchHref(item: { id: number; media_type: MediaType }, opts?: { season?: number; episode?: number }): string {
  if (item.media_type === "tv") {
    const s = opts?.season ?? 1;
    const e = opts?.episode ?? 1;
    return `/watch/tv/${item.id}?season=${s}&episode=${e}`;
  }
  return `/watch/movie/${item.id}`;
}

export function formatRuntime(min: number | null | undefined): string {
  if (!min || min <= 0) return "";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export function formatRuntimeLong(min: number | null | undefined): string {
  if (!min || min <= 0) return "";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h <= 0) return `${m} minutes`;
  if (m <= 0) return `${h} hour${h === 1 ? "" : "s"}`;
  return `${h} hour${h === 1 ? "" : "s"} ${m} minutes`;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "TBA";
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

export function rating(v: number | null | undefined): string {
  return (Number(v) || 0).toFixed(1);
}

export function languageName(code: string | null | undefined): string {
  if (!code) return "English";
  try {
    const names = new Intl.DisplayNames(["en"], { type: "language" });
    return names.of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** Deterministic 0..n-1 hash from a numeric id. */
export function hashId(id: number, salt = 0): number {
  const x = Math.sin(id * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.abs(Math.floor(x * 1000));
}

export function detailGenres(detail: Pick<TitleDetail, "genres">): string[] {
  return detail.genres.map((g) => g.name);
}

export function genreListFromIds(ids: number[] | undefined): string[] {
  return (ids || []).map(genreName);
}

export function yearFromDate(d: string | null | undefined): string {
  return d ? String(d).slice(0, 4) : "TBA";
}

/** Rough certification guess for demo when the detail payload lacks one. */
export function fallbackCertification(detail: Pick<TitleDetail, "kind" | "genres" | "certification">): string {
  if (detail.certification) return detail.certification;
  return detail.kind === "tv" ? "TV-14" : "PG-13";
}

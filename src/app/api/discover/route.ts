import { NextResponse, type NextRequest } from "next/server";
import { getCatalog, getCatalogByType, getRow } from "@/lib/data";
import type { CatalogItem } from "@/lib/types";

export const dynamic = "force-dynamic";

function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = parseInt(value || "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function dateOf(item: CatalogItem): string {
  return (item.media_type === "tv" ? item.first_air_date : item.release_date) || "";
}

/** GET /api/discover?mediaType=movie|tv|anime&page=1&limit=20&with_genres=28,12&sort=popular|rating|newest|votes */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mediaType = sp.get("mediaType") || "movie";
  const page = clampInt(sp.get("page"), 1, 1, 500);
  const limit = clampInt(sp.get("limit"), 20, 1, 50);
  const sort = sp.get("sort") || "popular";
  const withGenres = (sp.get("with_genres") || sp.get("genre") || "")
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));

  let pool: CatalogItem[];
  if (mediaType === "anime") pool = getRow("anime");
  else if (mediaType === "tv") pool = getCatalogByType("tv");
  else if (mediaType === "movie") pool = getCatalogByType("movie");
  else pool = getCatalog();

  if (withGenres.length) {
    pool = pool.filter((item) => item.genre_ids.some((g) => withGenres.includes(g)));
  }

  const sorted = pool.slice();
  if (sort === "rating") sorted.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
  else if (sort === "votes") sorted.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
  else if (sort === "newest") sorted.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  else sorted.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const results = sorted.slice(start, start + limit);

  return NextResponse.json(
    { page, total_pages: totalPages, total_results: total, results },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
  );
}

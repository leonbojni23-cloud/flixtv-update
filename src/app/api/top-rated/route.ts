import { NextResponse, type NextRequest } from "next/server";
import { getRow } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/top-rated?mediaType=movie|tv&limit=20 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mediaType = sp.get("mediaType") === "tv" ? "tv" : "movie";
  const rawLimit = parseInt(sp.get("limit") || "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20;

  const items = getRow(mediaType === "tv" ? "topRatedTv" : "topRatedMovies").slice(0, limit);
  return NextResponse.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}

import { NextResponse, type NextRequest } from "next/server";
import { getRow } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/trending?timeWindow=day|week&mediaType=movie|tv&limit=20 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const timeWindow = sp.get("timeWindow") === "week" ? "week" : "day";
  const mediaType = sp.get("mediaType") === "tv" ? "tv" : "movie";
  const rawLimit = parseInt(sp.get("limit") || "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20;

  const key = `trending${timeWindow === "week" ? "Week" : "Day"}${mediaType === "tv" ? "Tv" : "Movies"}`;
  const items = getRow(key).slice(0, limit);
  return NextResponse.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}

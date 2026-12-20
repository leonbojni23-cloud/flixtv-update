import { NextResponse, type NextRequest } from "next/server";
import { getTrendingItems } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const window = sp.get("timeWindow") === "week" ? "week" : "day";
  const type = sp.get("mediaType") === "tv" ? "tv" : "movie";
  const parsedLimit = Number.parseInt(sp.get("limit") || "20", 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 50) : 20;
  try {
    const items = await getTrendingItems(type, window, limit);
    return NextResponse.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } catch (error) {
    console.error("[TMDB] Trending request failed:", error);
    return NextResponse.json({ error: "TMDB trending data is temporarily unavailable." }, { status: 503 });
  }
}

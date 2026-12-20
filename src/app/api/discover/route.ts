import { NextResponse, type NextRequest } from "next/server";
import { getDiscoverPage } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

function boundedInt(value: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawType = sp.get("mediaType") || sp.get("type") || "movie";
  const mediaType = rawType === "tv" || rawType === "anime" || rawType === "all" ? rawType : "movie";
  const page = boundedInt(sp.get("page"), 1, 1, 500);
  const limit = boundedInt(sp.get("limit"), 20, 1, 50);
  const sort = sp.get("sort") || "popular";
  const genre = sp.get("with_genres") || sp.get("genre") || undefined;
  const year = sp.get("year") || undefined;
  const rating = sp.get("rating") || undefined;
  const votes = sp.get("votes") || undefined;
  const providerRaw = sp.get("providerId");
  const providerId = providerRaw ? boundedInt(providerRaw, 0, 1, 100000) : undefined;
  const region = sp.get("region") || "AL";
  try {
    const result = await getDiscoverPage({ mediaType, page, limit, sort, genre, year, rating, votes, providerId, region });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    console.error("[TMDB] Discover request failed:", error);
    return NextResponse.json({ error: "TMDB discovery is temporarily unavailable." }, { status: 503 });
  }
}

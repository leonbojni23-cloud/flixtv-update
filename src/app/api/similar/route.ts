import { NextResponse, type NextRequest } from "next/server";
import { getSimilarItems } from "@/lib/tmdb";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type: MediaType = sp.get("mediaType") === "tv" || sp.get("type") === "tv" ? "tv" : "movie";
  const id = Number.parseInt(sp.get("id") || "", 10);
  const parsedLimit = Number.parseInt(sp.get("limit") || "20", 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 40) : 20;
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "A valid TMDB ID is required." }, { status: 400 });
  }
  try {
    const results = await getSimilarItems(type, id, limit);
    return NextResponse.json({ results, total: results.length }, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
    });
  } catch (error) {
    console.error("[TMDB] Similar titles request failed:", error);
    return NextResponse.json({ error: "TMDB similar titles are temporarily unavailable." }, { status: 503 });
  }
}

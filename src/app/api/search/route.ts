import { NextResponse, type NextRequest } from "next/server";
import { searchTMDB } from "@/lib/tmdb";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const query = (sp.get("query") ?? sp.get("q") ?? "").trim().slice(0, 120);
  const rawType = sp.get("type") || sp.get("mediaType") || "all";
  const type: MediaType | "all" = rawType === "movie" || rawType === "tv" ? rawType : "all";
  const parsedLimit = Number.parseInt(sp.get("limit") || "60", 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 60;
  if (!query) return NextResponse.json({ query, type, total: 0, results: [] });
  try {
    const results = await searchTMDB(query, type, limit);
    return NextResponse.json({ query, type, total: results.length, results }, {
      headers: { "Cache-Control": "public, max-age=30, s-maxage=60" },
    });
  } catch (error) {
    console.error("[TMDB] Search request failed:", error);
    return NextResponse.json({ error: "TMDB search is temporarily unavailable.", results: [] }, { status: 503 });
  }
}

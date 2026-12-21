import { NextResponse } from "next/server";
import { getTvSeasonDetail } from "@/lib/tmdb";

interface RouteContext {
  params: Promise<{ id: string; seasonNumber: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: RouteContext) {
  const { id: rawId, seasonNumber: rawSeason } = await context.params;
  const id = Number(rawId);
  const seasonNumber = Number(rawSeason);

  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(seasonNumber) || seasonNumber < 0) {
    return NextResponse.json({ error: "Invalid TV show or season." }, { status: 400 });
  }

  try {
    const season = await getTvSeasonDetail(id, seasonNumber);
    if (!season) return NextResponse.json({ error: "Season not found." }, { status: 404 });
    return NextResponse.json({ season }, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("[TMDB] Season request failed:", error);
    return NextResponse.json({ error: "Season details are temporarily unavailable." }, { status: 503 });
  }
}

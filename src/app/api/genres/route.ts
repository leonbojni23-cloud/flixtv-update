import { NextResponse } from "next/server";
import { getGenreLists } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const genres = await getGenreLists();
    return NextResponse.json(genres, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch (error) {
    console.error("[TMDB] Genre request failed:", error);
    return NextResponse.json({ error: "TMDB genres are temporarily unavailable." }, { status: 503 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { getMediaPreview } from "@/lib/tmdb";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type: MediaType = sp.get("type") === "tv" || sp.get("mediaType") === "tv" ? "tv" : "movie";
  const id = Number.parseInt(sp.get("id") || "", 10);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "A valid TMDB ID is required." }, { status: 400 });
  }
  try {
    const preview = await getMediaPreview(type, id);
    if (!preview) return NextResponse.json({ error: "Title not found on TMDB." }, { status: 404 });
    return NextResponse.json(preview, { headers: { "Cache-Control": "public, max-age=120, s-maxage=600" } });
  } catch (error) {
    console.error("[TMDB] Preview request failed:", error);
    return NextResponse.json({ error: "TMDB preview is temporarily unavailable." }, { status: 503 });
  }
}

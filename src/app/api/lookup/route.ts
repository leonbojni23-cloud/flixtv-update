import { NextResponse, type NextRequest } from "next/server";
import { getMediaLookup } from "@/lib/tmdb";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("ids") || "").split(",").slice(0, 40);
  const ids: Array<{ type: MediaType; id: number }> = [];
  for (const entry of raw) {
    const [type, value] = entry.split(":");
    const id = Number.parseInt(value || "", 10);
    if ((type === "movie" || type === "tv") && Number.isInteger(id) && id > 0) ids.push({ type, id });
  }
  if (!ids.length) return NextResponse.json({ results: [] });
  try {
    const results = await getMediaLookup(ids);
    return NextResponse.json({ results }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (error) {
    console.error("[TMDB] Library lookup failed:", error);
    return NextResponse.json({ error: "TMDB lookup is temporarily unavailable.", results: [] }, { status: 503 });
  }
}

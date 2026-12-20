import { NextResponse, type NextRequest } from "next/server";
import { getSimilar } from "@/lib/data";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET /api/similar?mediaType=movie&id=1003596&limit=20 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const typeParam = sp.get("mediaType") || sp.get("type") || "movie";
  const type: MediaType = typeParam === "tv" ? "tv" : "movie";
  const id = parseInt(sp.get("id") || "", 10);
  const rawLimit = parseInt(sp.get("limit") || "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 40) : 20;

  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: "A numeric id query parameter is required." }, { status: 400 });
  }
  const results = getSimilar(type, id, limit);
  return NextResponse.json(
    { results, total: results.length },
    { headers: { "Cache-Control": "public, max-age=60" } }
  );
}

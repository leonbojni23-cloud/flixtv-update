import { NextResponse, type NextRequest } from "next/server";
import { searchCatalog } from "@/lib/data";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET /api/search?query=dune&type=all|movie|tv&limit=60 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const query = (sp.get("query") ?? sp.get("q") ?? "").trim();
  const typeParam = sp.get("type") || sp.get("mediaType") || "all";
  const type: MediaType | "all" = typeParam === "movie" || typeParam === "tv" ? typeParam : "all";
  const rawLimit = parseInt(sp.get("limit") || "60", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 60;

  const results = searchCatalog(query, type, limit);
  return NextResponse.json(
    { query, type, total: results.length, results },
    { headers: { "Cache-Control": "public, max-age=30" } }
  );
}

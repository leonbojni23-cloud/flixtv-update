import { NextResponse, type NextRequest } from "next/server";
import { getCatalogRowPage } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

function boundedPage(value: string | null): number {
  const page = Number.parseInt(value || "1", 10);
  return Number.isFinite(page) ? Math.min(10, Math.max(1, page)) : 1;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const type = params.get("type") === "tv" ? "tv" : "movie";
  const section = params.get("section") || "trending";
  try {
    const result = await getCatalogRowPage(type, section, boundedPage(params.get("page")));
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    console.error("[TMDB] Catalogue row request failed:", error);
    return NextResponse.json({ error: "Katalogu nuk mund të ngarkohet për momentin." }, { status: 503 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { getPreview } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/media/preview?type=movie&id=1003596 → { trailerKey, logoPath, runtime, backdropPath, title } */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const typeParam = sp.get("type") || sp.get("mediaType") || "movie";
  const type = typeParam === "tv" ? "tv" : "movie";
  const id = parseInt(sp.get("id") || "", 10);

  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: "A numeric id query parameter is required." }, { status: 400 });
  }
  const preview = getPreview(type, id);
  if (!preview) {
    return NextResponse.json({ error: "Title not found in the local catalog." }, { status: 404 });
  }
  return NextResponse.json(preview, { headers: { "Cache-Control": "public, max-age=120" } });
}

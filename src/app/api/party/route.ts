import { NextResponse } from "next/server";
import { getMediaLookup } from "@/lib/tmdb";
import { createPartyRoom } from "@/lib/party-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { id?: unknown; host?: unknown };
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Zgjidh një film të vlefshëm nga rezultatet e kërkimit." }, { status: 400 });
    }

    const [movie] = await getMediaLookup([{ type: "movie", id }]);
    if (!movie || movie.media_type !== "movie") {
      return NextResponse.json({ error: "Filmi i zgjedhur nuk u gjet në katalog." }, { status: 404 });
    }

    const created = await createPartyRoom({
      id: movie.id,
      title: movie.title,
      poster_path: movie.poster_path,
      host: typeof body.host === "string" ? body.host : "Host",
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("[Party] Room creation failed:", error);
    return NextResponse.json({ error: "Room-i nuk mund të krijohet tani. Provo përsëri." }, { status: 503 });
  }
}

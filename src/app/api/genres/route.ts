import { NextResponse } from "next/server";
import { getGenresPayload } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/genres → { movie: [{id,name}], tv: [{id,name}] } */
export async function GET() {
  return NextResponse.json(getGenresPayload(), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}

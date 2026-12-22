import { NextResponse } from "next/server";
import { getPartyRoom, normalizeRoomCode } from "@/lib/party-store";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: RouteContext) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) {
    return NextResponse.json({ error: "Kodi i room-it nuk është i vlefshëm." }, { status: 400 });
  }

  try {
    const room = await getPartyRoom(code);
    if (!room.room) return NextResponse.json({ error: "Ky room nuk ekziston ose ka skaduar." }, { status: 404 });
    return NextResponse.json({ ...room, serverTime: Date.now() }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[Party] Room lookup failed:", error);
    return NextResponse.json({ error: "Room-i nuk mund të hapet tani." }, { status: 503 });
  }
}

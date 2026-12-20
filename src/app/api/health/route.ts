import { NextResponse } from "next/server";
import { getBuildInfo } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const tmdbConfigured = Boolean(process.env.TMDB_API_KEY?.trim());
  return NextResponse.json(
    {
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      version: getBuildInfo().version,
      integrations: { tmdb: tmdbConfigured ? "configured" : "missing", playback: "BingeAPI" },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

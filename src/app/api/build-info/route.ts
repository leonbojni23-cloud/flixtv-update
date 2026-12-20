import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) || "tmdb-live",
      buildDate: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

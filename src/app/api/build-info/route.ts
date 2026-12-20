import { NextResponse } from "next/server";
import { getBuildInfo } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/build-info → { buildTime, buildDate, version } */
export async function GET() {
  return NextResponse.json(getBuildInfo(), { headers: { "Cache-Control": "no-store" } });
}

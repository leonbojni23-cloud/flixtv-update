import { NextResponse } from "next/server";
import { getBuildInfo, getStats } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/health → service + catalog health snapshot */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      version: getBuildInfo().version,
      catalog: getStats(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

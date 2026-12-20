import type { Metadata } from "next";
import { PartyRoom } from "@/components/party/PartyRoom";
import { formatPartyCode, normalizePartyCode } from "@/lib/parties";

interface PageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const normalized = normalizePartyCode(code);
  const label = normalized ? formatPartyCode(normalized) : "Room";
  return {
    title: { absolute: `Watch Party ${label} — Watch Together | BoredFlix` },
    description: `Join the BoredFlix watch party room ${label} and watch together in sync with live chat.`,
    robots: { index: false, follow: false },
  };
}

export default async function PartyRoomPage({ params }: PageProps) {
  const { code } = await params;
  return <PartyRoom code={code} />;
}

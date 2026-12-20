import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WatchPlayer } from "@/components/watch/WatchPlayer";
import { getDetail, getSimilar } from "@/lib/data";

interface PageProps {
  params: Promise<{ id: string }>;
}

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const num = parseId(id);
  const detail = num ? getDetail("movie", num) : null;
  if (!detail) {
    return {
      title: { absolute: "Movie Not Found | BoredFlix" },
      robots: { index: false, follow: false },
    };
  }
  const year = detail.release_date ? ` (${detail.release_date.slice(0, 4)})` : "";
  return {
    title: { absolute: `Watch ${detail.title}${year} Online Free | BoredFlix` },
    description: `Stream ${detail.title}${year} online free in HD on BoredFlix. ${detail.overview.slice(0, 140)}`.trim(),
    alternates: { canonical: `/watch/movie/${detail.id}` },
    robots: { index: false, follow: true },
  };
}

export default async function WatchMoviePage({ params }: PageProps) {
  const { id } = await params;
  const num = parseId(id);
  if (!num) notFound();
  const detail = getDetail("movie", num);
  if (!detail) notFound();
  const similar = getSimilar("movie", detail.id, 8);

  return <WatchPlayer detail={detail} initialSeason={1} initialEpisode={1} similar={similar} />;
}

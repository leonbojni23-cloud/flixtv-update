import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WatchPlayer } from "@/components/watch/WatchPlayer";
import { getSimilarItems, getTitleDetail } from "@/lib/tmdb";

interface PageProps {
  params: Promise<{ id: string }>;
}

function parseId(raw: string): number | null {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseId(id);
  const detail = numericId ? await getTitleDetail("movie", numericId) : null;
  if (!detail) return { title: { absolute: "Movie Not Found | BoredFlix" }, robots: { index: false, follow: false } };
  const year = detail.release_date ? " (" + detail.release_date.slice(0, 4) + ")" : "";
  return {
    title: { absolute: "Watch " + detail.title + year + " Online Free | BoredFlix" },
    description: ("Stream " + detail.title + year + " online free in HD on BoredFlix. " + detail.overview.slice(0, 140)).trim(),
    alternates: { canonical: "/watch/movie/" + detail.id },
    robots: { index: false, follow: true },
  };
}

export default async function WatchMoviePage({ params }: PageProps) {
  const { id } = await params;
  const numericId = parseId(id);
  if (!numericId) notFound();
  const detail = await getTitleDetail("movie", numericId);
  if (!detail) notFound();
  const similar = await getSimilarItems("movie", detail.id, 8);
  return <WatchPlayer detail={detail} initialSeason={1} initialEpisode={1} similar={similar} />;
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WatchPlayer } from "@/components/watch/WatchPlayer";
import { getSimilarItems, getTitleDetail } from "@/lib/tmdb";
import type { TitleDetail } from "@/lib/types";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ season?: string; episode?: string }>;
}

function parseId(raw: string): number | null {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function resolveEpisode(detail: TitleDetail, params: { season?: string; episode?: string }) {
  const requestedSeason = parseId(String(params.season || "")) ?? 1;
  const selectedSeason = detail.seasons.find((season) => season.season_number === requestedSeason)
    || detail.seasons.find((season) => season.season_number === 1)
    || detail.seasons[0];
  const seasonNumber = selectedSeason?.season_number ?? 1;
  const requestedEpisode = parseId(String(params.episode || "")) ?? 1;
  const selectedEpisode = selectedSeason?.episodes.find((episode) => episode.episode_number === requestedEpisode)
    || selectedSeason?.episodes[0];
  return {
    season: seasonNumber,
    episode: selectedEpisode?.episode_number ?? 1,
    episodeName: selectedEpisode?.name ?? null,
  };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const numericId = parseId(id);
  const detail = numericId ? await getTitleDetail("tv", numericId) : null;
  if (!detail) return { title: { absolute: "TV Show Not Found | BoredFlix" }, robots: { index: false, follow: false } };
  const episode = resolveEpisode(detail, search);
  const name = "Watch " + detail.title + " Season " + episode.season + " Episode " + episode.episode + " Online Free | BoredFlix";
  return {
    title: { absolute: name },
    description: ("Stream " + detail.title + " S" + episode.season + " E" + episode.episode + (episode.episodeName ? " \"" + episode.episodeName + "\"" : "") + " online free in HD on BoredFlix. " + detail.overview.slice(0, 120)).trim(),
    alternates: { canonical: "/watch/tv/" + detail.id + "?season=" + episode.season + "&episode=" + episode.episode },
    robots: { index: false, follow: true },
  };
}

export default async function WatchTvPage({ params, searchParams }: PageProps) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const numericId = parseId(id);
  if (!numericId) notFound();
  const detail = await getTitleDetail("tv", numericId);
  if (!detail) notFound();
  const episode = resolveEpisode(detail, search);
  const similar = await getSimilarItems("tv", detail.id, 8);
  return <WatchPlayer detail={detail} initialSeason={episode.season} initialEpisode={episode.episode} similar={similar} />;
}

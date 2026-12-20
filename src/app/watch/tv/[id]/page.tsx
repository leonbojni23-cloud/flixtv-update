import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WatchPlayer } from "@/components/watch/WatchPlayer";
import { getDetail, getSeason, getSimilar } from "@/lib/data";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ season?: string; episode?: string }>;
}

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

interface ResolvedEpisode {
  season: number;
  episode: number;
  episodeName: string | null;
  seasonCount: number;
}

function resolveEpisode(
  detail: NonNullable<ReturnType<typeof getDetail>>,
  sp: { season?: string; episode?: string }
): ResolvedEpisode {
  const wantSeason = parseId(String(sp.season ?? "")) ?? 1;
  const season = getSeason(detail, wantSeason);
  const seasonNumber = season?.season_number ?? 1;
  const episodes = season?.episodes || [];
  const wantEpisode = parseId(String(sp.episode ?? "")) ?? 1;
  const ep = episodes.find((e) => e.episode_number === wantEpisode) || episodes[0] || null;
  return {
    season: seasonNumber,
    episode: ep?.episode_number ?? 1,
    episodeName: ep?.name ?? null,
    seasonCount: detail.seasons.length || detail.number_of_seasons || 1,
  };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const num = parseId(id);
  const detail = num ? getDetail("tv", num) : null;
  if (!detail) {
    return {
      title: { absolute: "TV Show Not Found | BoredFlix" },
      robots: { index: false, follow: false },
    };
  }
  const ep = resolveEpisode(detail, sp);
  return {
    title: {
      absolute: `Watch ${detail.title} Season ${ep.season} Episode ${ep.episode} Online Free | BoredFlix`,
    },
    description: `Stream ${detail.title} S${ep.season} E${ep.episode}${
      ep.episodeName ? ` "${ep.episodeName}"` : ""
    } online free in HD on BoredFlix. ${detail.overview.slice(0, 120)}`.trim(),
    alternates: { canonical: `/watch/tv/${detail.id}?season=${ep.season}&episode=${ep.episode}` },
    robots: { index: false, follow: true },
  };
}

export default async function WatchTvPage({ params, searchParams }: PageProps) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const num = parseId(id);
  if (!num) notFound();
  const detail = getDetail("tv", num);
  if (!detail) notFound();
  const ep = resolveEpisode(detail, sp);
  const similar = getSimilar("tv", detail.id, 8);

  return (
    <WatchPlayer
      detail={detail}
      initialSeason={ep.season}
      initialEpisode={ep.episode}
      similar={similar}
    />
  );
}

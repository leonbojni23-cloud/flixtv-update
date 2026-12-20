import type { Metadata } from "next";
import { LibraryView } from "@/components/library/LibraryView";
import { getCatalog } from "@/lib/data";
import type { PosterItem } from "@/components/ui/PosterCard";

export const metadata: Metadata = {
  title: { absolute: "My Library — Watchlist & Continue Watching | BoredFlix" },
  description: "Your BoredFlix watchlist, continue watching and viewing history, stored privately in your browser.",
  alternates: { canonical: "/library" },
  robots: { index: false, follow: true },
};

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function LibraryPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const lookup: PosterItem[] = getCatalog().map((i) => ({
    id: i.id,
    media_type: i.media_type,
    title: i.title,
    poster_path: i.poster_path,
    vote_average: i.vote_average,
    release_date: i.release_date ?? null,
    first_air_date: i.first_air_date ?? null,
  }));

  return <LibraryView lookup={lookup} initialTab={sp.tab} />;
}

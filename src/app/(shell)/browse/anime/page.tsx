import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getDiscoverPage } from "@/lib/tmdb";

export const metadata: Metadata = {
  title: { absolute: "Watch Anime Online Free in HD | FLIXTV" },
  description: "Browse and watch popular anime series online free. Discover trending and top-rated anime on FLIXTV.",
  alternates: { canonical: "/browse/anime" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string }>;
}

export default async function BrowseAnimePage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const initialPage = await getDiscoverPage({
    mediaType: "anime",
    page: 1,
    sort: sp.sort,
    genre: sp.genre,
    year: sp.year,
    region: "AL",
  });
  return (
    <BrowseView
      key={(sp.sort || "") + "|" + (sp.genre || "") + "|" + (sp.year || "")}
      eyebrow="Browse"
      heading="Anime"
      subtitle="Popular anime series — from global hits to hidden gems. Filter by genre or year to find your next obsession."
      items={initialPage.results}
      initialTotalPages={initialPage.total_pages}
      initialTotalResults={initialPage.total_results}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
    />
  );
}

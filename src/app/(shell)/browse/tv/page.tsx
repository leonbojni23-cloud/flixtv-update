import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getDiscoverPage } from "@/lib/tmdb";

export const metadata: Metadata = {
  title: { absolute: "Watch TV Shows Online Free in HD | FLIXTV" },
  description: "Browse and watch TV shows online free in HD. Filter series by genre, year and rating and start streaming on FLIXTV.",
  alternates: { canonical: "/browse/tv" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string; rating?: string; votes?: string }>;
}

export default async function BrowseTvPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const initialPage = await getDiscoverPage({
    mediaType: "tv",
    page: 1,
    sort: sp.sort,
    genre: sp.genre,
    year: sp.year,
    rating: sp.rating,
    votes: sp.votes,
    region: "AL",
  });
  return (
    <BrowseView
      key={(sp.sort || "") + "|" + (sp.genre || "") + "|" + (sp.year || "") + "|" + (sp.rating || "") + "|" + (sp.votes || "")}
      eyebrow="Browse"
      heading="TV Shows"
      subtitle="Binge-worthy series, limited events and returning favorites — find your next show and start watching."
      items={initialPage.results}
      initialTotalPages={initialPage.total_pages}
      initialTotalResults={initialPage.total_results}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
      initialRating={sp.rating}
      initialVotes={sp.votes}
    />
  );
}

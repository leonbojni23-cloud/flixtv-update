import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getDiscoverPage } from "@/lib/tmdb";

export const metadata: Metadata = {
  title: { absolute: "Watch Movies Online Free in HD | FLIXTV" },
  description: "Browse and watch movies online free in HD. Filter by genre, year and rating to find your next favorite film on FLIXTV.",
  alternates: { canonical: "/browse/movies" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string; rating?: string; votes?: string }>;
}

export default async function BrowseMoviesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const initialPage = await getDiscoverPage({
    mediaType: "movie",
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
      heading="Movies"
      subtitle="Blockbusters, thrillers, sci-fi and more — filter the collection and start streaming in one click."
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

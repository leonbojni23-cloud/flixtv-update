import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getCatalogByType } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: "Watch Movies Online Free in HD | BoredFlix" },
  description:
    "Browse and watch movies online free in HD. Filter by genre, year and rating to find your next favorite film on BoredFlix.",
  alternates: { canonical: "/browse/movies" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string }>;
}

export default async function BrowseMoviesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const items = getCatalogByType("movie")
    .slice()
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  return (
    <BrowseView
      key={`${sp.sort || ""}|${sp.genre || ""}|${sp.year || ""}`}
      eyebrow="Browse"
      heading="Movies"
      subtitle="Blockbusters, thrillers, sci-fi and more — filter the collection and start streaming in one click."
      items={items}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
    />
  );
}

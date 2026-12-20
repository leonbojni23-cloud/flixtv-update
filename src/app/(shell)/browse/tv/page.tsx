import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getBrowseItems } from "@/lib/tmdb";

export const metadata: Metadata = {
  title: { absolute: "Watch TV Shows Online Free in HD | BoredFlix" },
  description: "Browse and watch TV shows online free in HD. Filter series by genre, year and rating and start streaming on BoredFlix.",
  alternates: { canonical: "/browse/tv" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string; rating?: string; votes?: string }>;
}

export default async function BrowseTvPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const items = await getBrowseItems("tv", 1);
  return (
    <BrowseView
      key={(sp.sort || "") + "|" + (sp.genre || "") + "|" + (sp.year || "") + "|" + (sp.rating || "") + "|" + (sp.votes || "")}
      eyebrow="Browse"
      heading="TV Shows"
      subtitle="Binge-worthy series, limited events and returning favorites — find your next show and start watching."
      items={items}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
      initialRating={sp.rating}
      initialVotes={sp.votes}
    />
  );
}

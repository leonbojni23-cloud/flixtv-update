import type { Metadata } from "next";
import { BrowseView } from "@/components/browse/BrowseView";
import { getAnimeCatalog } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: "Watch Anime Online Free in HD | BoredFlix" },
  description:
    "Browse and watch popular anime series online free. Discover trending and top-rated anime on BoredFlix.",
  alternates: { canonical: "/browse/anime" },
};

interface PageProps {
  searchParams: Promise<{ sort?: string; genre?: string; year?: string }>;
}

export default async function BrowseAnimePage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const items = getAnimeCatalog()
    .slice()
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  return (
    <BrowseView
      key={`${sp.sort || ""}|${sp.genre || ""}|${sp.year || ""}`}
      eyebrow="Browse"
      heading="Anime"
      subtitle="Hand-picked anime series — from global hits to hidden gems. Filter by genre or year to find your next obsession."
      items={items}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
    />
  );
}

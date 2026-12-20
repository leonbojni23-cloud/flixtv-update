import type { Metadata } from "next";
import { SearchView } from "@/components/search/SearchView";

export const metadata: Metadata = {
  title: { absolute: "Search Movies & TV Shows | BoredFlix" },
  description: "Search the BoredFlix catalog for movies, TV shows and anime to stream free online.",
  alternates: { canonical: "/search" },
  robots: { index: false, follow: true },
};

interface PageProps {
  searchParams: Promise<{ query?: string; q?: string; type?: string }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const initialQuery = sp.query ?? sp.q ?? "";
  return <SearchView initialQuery={initialQuery} initialType={sp.type ?? "all"} />;
}

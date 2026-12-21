import type { Metadata } from "next";
import { LibraryView } from "@/components/library/LibraryView";

export const metadata: Metadata = {
  title: { absolute: "My Library — Watchlist & Continue Watching | FLIXTV" },
  description: "Your FLIXTV watchlist, continue watching and viewing history, stored privately in your browser.",
  alternates: { canonical: "/library" },
  robots: { index: false, follow: true },
};

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function LibraryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return <LibraryView lookup={[]} initialTab={params.tab} />;
}

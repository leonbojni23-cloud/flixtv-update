import type { Metadata } from "next";
import { CatalogPage } from "@/components/browse/CatalogPage";

export const metadata: Metadata = {
  title: { absolute: "Watch TV Shows Online Free in HD | FLIXTV" },
  description: "Explore trending, popular, top-rated and currently airing TV series on FLIXTV.",
  alternates: { canonical: "/browse/tv" },
};

export default function BrowseTvPage() {
  return <CatalogPage type="tv" />;
}

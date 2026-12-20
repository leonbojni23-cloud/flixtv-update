import type { Metadata } from "next";
import { CatalogPage } from "@/components/browse/CatalogPage";

export const metadata: Metadata = {
  title: { absolute: "Watch Movies Online Free in HD | FLIXTV" },
  description: "Browse movies by genre and explore trending, popular, top-rated, theatrical and upcoming releases on FLIXTV.",
  alternates: { canonical: "/browse/movies" },
};

export default function BrowseMoviesPage() {
  return <CatalogPage type="movie" />;
}

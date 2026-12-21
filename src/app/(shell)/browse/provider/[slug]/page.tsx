import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseView } from "@/components/browse/BrowseView";
import { getDiscoverPage, getProvider } from "@/lib/tmdb";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; genre?: string; year?: string; type?: string; rating?: string; votes?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const provider = await getProvider(slug);
  if (!provider) return { title: { absolute: "Service Not Found | FLIXTV" } };
  const title = "Watch " + provider.name + " Movies & Shows Online | FLIXTV";
  return {
    title: { absolute: title },
    description: "Browse movies and TV shows streaming on " + provider.name + ". Filter by genre, year and rating.",
    alternates: { canonical: "/browse/provider/" + provider.slug },
  };
}

export default async function ProviderPage({ params, searchParams }: PageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const provider = await getProvider(slug);
  if (!provider) notFound();
  const mediaType = sp.type === "tv" ? "tv" : "movie";
  const initialPage = await getDiscoverPage({
    mediaType,
    page: 1,
    sort: sp.sort,
    genre: sp.genre,
    year: sp.year,
    rating: sp.rating,
    votes: sp.votes,
    providerId: provider.provider_id,
    region: "AL",
  });
  return (
    <BrowseView
      key={provider.slug + "|" + (sp.sort || "") + "|" + (sp.genre || "") + "|" + (sp.year || "") + "|" + (sp.type || "") + "|" + (sp.rating || "") + "|" + (sp.votes || "")}
      eyebrow="Browse by service"
      heading={provider.name}
      subtitle={"Movies and TV shows available on " + provider.name + ". Use the tabs to switch between movies and TV shows, or narrow the list with the filters below."}
      items={initialPage.results}
      initialTotalPages={initialPage.total_pages}
      initialTotalResults={initialPage.total_results}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
      initialType={mediaType}
      initialRating={sp.rating}
      initialVotes={sp.votes}
      showTypeFilter
      provider={{ provider_id: provider.provider_id, name: provider.name, slug: provider.slug, logo_path: provider.logo_path }}
    />
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrowseView } from "@/components/browse/BrowseView";
import { getProvider, getProviderCatalog } from "@/lib/data";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; genre?: string; year?: string; type?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const provider = getProvider(slug);
  if (!provider) return { title: { absolute: "Service Not Found | BoredFlix" } };
  const title = `Watch ${provider.name} Movies & Shows Online Free | BoredFlix`;
  return {
    title: { absolute: title },
    description: `Browse movies and TV shows streaming on ${provider.name}. Filter by genre, year and rating and start watching free on BoredFlix.`,
    alternates: { canonical: `/browse/provider/${provider.slug}` },
  };
}

export default async function ProviderPage({ params, searchParams }: PageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const provider = getProvider(slug);
  if (!provider) notFound();

  const items = getProviderCatalog(slug);

  return (
    <BrowseView
      key={`${provider.slug}|${sp.sort || ""}|${sp.genre || ""}|${sp.year || ""}|${sp.type || ""}`}
      eyebrow="Browse by service"
      heading={provider.name}
      subtitle={`Movies and TV shows streaming on ${provider.name}. Use the tabs to switch between movies and TV shows, or narrow the list with the filters below.`}
      items={items}
      initialSort={sp.sort}
      initialGenre={sp.genre}
      initialYear={sp.year}
      initialType={sp.type}
      showTypeFilter
      provider={{ name: provider.name, slug: provider.slug, logo_path: provider.logo_path }}
    />
  );
}

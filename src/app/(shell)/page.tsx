import type { Metadata } from "next";
import { getHomeData } from "@/lib/tmdb";
import { SITE_URL } from "@/lib/constants";
import { JsonLd } from "@/components/ui/JsonLd";
import { Hero, type HeroSlide } from "@/components/home/Hero";
import { ContinueWatchingRow } from "@/components/home/ContinueWatchingRow";
import { ProviderRow } from "@/components/home/ProviderRow";
import { TopTenRow } from "@/components/home/TopTenRow";
import { PosterRow } from "@/components/home/PosterRow";

export const metadata: Metadata = {
  title: { absolute: "Watch Free Movies & TV Shows Online | BoredFlix" },
  description: "Watch free movies and TV shows online. Stream thousands of HD titles with no sign up required.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const {
    heroSlides, topTen, trendingMovies, trendingSeries, popularThisWeek,
    topRatedMovies, topRatedSeries, popularMovies, popularSeries, anime, providers,
  } = await getHomeData();

  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "BoredFlix",
    url: SITE_URL,
    description: "Watch free movies and TV shows online. Stream thousands of HD titles with no sign up required.",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: SITE_URL + "/search?query={search_term_string}" },
      "query-input": "required name=search_term_string",
    },
  };
  const orgLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "BoredFlix",
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: SITE_URL + "/brand/logo.svg" },
    sameAs: [],
  };

  return (
    <>
      <JsonLd data={[websiteLd, orgLd]} />
      <div className="pb-6">
        <Hero slides={heroSlides as HeroSlide[]} />
        <div className="relative -mt-[12vh] md:-mt-[14vh]">
          <ProviderRow providers={providers} />
          <TopTenRow items={topTen} />
          <ContinueWatchingRow />
          <PosterRow title="Trending Movies" href="/browse/movies" items={trendingMovies} testId="row-trending-movies" />
          <PosterRow title="Trending Series" href="/browse/tv" items={trendingSeries} testId="row-trending-series" />
          <PosterRow title="Popular this week" items={popularThisWeek} testId="row-popular-week" />
          <PosterRow title="Top Rated Movies" href="/browse/movies?sort=rating" items={topRatedMovies} testId="row-top-rated-movies" />
          <PosterRow title="Top Rated Series" href="/browse/tv?sort=rating" items={topRatedSeries} testId="row-top-rated-series" />
          <PosterRow title="Popular Movies" href="/browse/movies" items={popularMovies} testId="row-popular-movies" />
          <PosterRow title="Popular Series" href="/browse/tv" items={popularSeries} testId="row-popular-series" />
          <PosterRow title="Popular Anime" href="/browse/anime" items={anime} testId="row-popular-anime" />
        </div>
      </div>
    </>
  );
}

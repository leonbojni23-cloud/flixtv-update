import type { Metadata } from "next";
import { getDetail, getHeroItems, getPopularThisWeek, getRow, getTopTen } from "@/lib/data";
import { SITE_URL } from "@/lib/constants";
import { JsonLd } from "@/components/ui/JsonLd";
import { Hero, type HeroSlide } from "@/components/home/Hero";
import { ContinueWatchingRow } from "@/components/home/ContinueWatchingRow";
import { ProviderRow } from "@/components/home/ProviderRow";
import { TopTenRow } from "@/components/home/TopTenRow";
import { PosterRow } from "@/components/home/PosterRow";

export const metadata: Metadata = {
  title: { absolute: "Watch Free Movies & TV Shows Online | BoredFlix" },
  description:
    "Watch free movies and TV shows online. Stream thousands of HD titles with no sign up required.",
  alternates: { canonical: "/" },
};

function buildHeroSlides(): HeroSlide[] {
  return getHeroItems().map((it) => {
    const d = getDetail(it.media_type, it.id);
    return {
      id: it.id,
      media_type: it.media_type,
      title: it.title,
      overview: it.overview || d?.overview || "",
      backdrop_path: it.backdrop_path,
      poster_path: it.poster_path,
      logo_path: d?.logo_path ?? it.logo_path ?? null,
      vote_average: it.vote_average,
      vote_count: it.vote_count ?? 0,
      release_date: d?.release_date ?? it.release_date ?? null,
      first_air_date: d?.first_air_date ?? it.first_air_date ?? null,
      genres: (d?.genres?.length ? d.genres : it.genres || []).slice(0, 3),
      trailer_key:
        d?.trailerKey || it.trailer_key || d?.videos?.find((v) => v.type === "Trailer")?.key || null,
      certification: d?.certification ?? null,
      runtime: d?.runtime ?? d?.episode_run_time?.[0] ?? null,
    };
  });
}

export default function HomePage() {
  const heroSlides = buildHeroSlides();
  const topTen = getTopTen();
  const trendingMovies = getRow("trendingDayMovies");
  const trendingSeries = getRow("trendingDayTv");
  const popularThisWeek = getPopularThisWeek();
  const topRatedMovies = getRow("topRatedMovies");
  const topRatedSeries = getRow("topRatedTv");
  const popularMovies = getRow("popularMovies");
  const popularSeries = getRow("popularTv");
  const anime = getRow("anime");

  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "BoredFlix",
    url: SITE_URL,
    description: "Watch free movies and TV shows online. Stream thousands of HD titles with no sign up required.",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?query={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
  const orgLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "BoredFlix",
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/brand/logo.svg` },
    sameAs: [],
  };

  return (
    <>
      <JsonLd data={[websiteLd, orgLd]} />
      <div className="pb-6">
        <Hero slides={heroSlides} />
        <div className="relative -mt-[12vh] md:-mt-[14vh]">
          <ProviderRow />
          <TopTenRow items={topTen} />
          <ContinueWatchingRow />
          <PosterRow title="Trending Movies" href="/browse/movies" items={trendingMovies} testId="row-trending-movies" />
          <PosterRow title="Trending Series" href="/browse/tv" items={trendingSeries} testId="row-trending-series" />
          <PosterRow title="Popular this week" items={popularThisWeek} testId="row-popular-week" />
          <PosterRow
            title="Top Rated Movies"
            href="/browse/movies?sort=rating"
            items={topRatedMovies}
            testId="row-top-rated-movies"
          />
          <PosterRow
            title="Top Rated Series"
            href="/browse/tv?sort=rating"
            items={topRatedSeries}
            testId="row-top-rated-series"
          />
          <PosterRow title="Popular Movies" href="/browse/movies" items={popularMovies} testId="row-popular-movies" />
          <PosterRow title="Popular Series" href="/browse/tv" items={popularSeries} testId="row-popular-series" />
          <PosterRow title="Popular Anime" href="/browse/anime" items={anime} testId="row-popular-anime" />
        </div>
      </div>
    </>
  );
}

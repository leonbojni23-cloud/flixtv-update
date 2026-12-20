import type { Metadata } from "next";
import { SITE_URL } from "./constants";
import { buildFaqEntries } from "./faq";
import { detailHref, tmdbImage, yearFromDate } from "./format";
import type { TitleDetail } from "./types";

export function detailMetadata(detail: TitleDetail): Metadata {
  const isTv = detail.kind === "tv";
  const year = yearFromDate(isTv ? detail.first_air_date : detail.release_date);
  const title = `${detail.title} (${year}) ${isTv ? "TV Series" : "Movie"} | Watch Online Free | BoredFlix`;
  const overview = (detail.overview || `${detail.title} (${year})`).replace(/\s+/g, " ").trim();
  const description = `Watch ${detail.title} (${year}) online free - ${overview}`.slice(0, 300);
  const path = detailHref(detail);
  const image = tmdbImage(detail.backdrop_path || detail.poster_path, "w1280");

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      type: isTv ? "video.tv_show" : "video.movie",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export function detailJsonLd(detail: TitleDetail): Record<string, unknown>[] {
  const isTv = detail.kind === "tv";
  const path = detailHref(detail);
  const url = `${SITE_URL}${path}`;
  const year = String((isTv ? detail.first_air_date : detail.release_date) || "").slice(0, 4);
  const directors = detail.credits.crew
    .filter((c) => c.job === "Director")
    .map((c) => ({ "@type": "Person", name: c.name }));
  const creators = (detail.created_by || []).map((c) => ({ "@type": "Person", name: c.name }));
  const actors = detail.credits.cast.slice(0, 10).map((c) => ({
    "@type": "Person",
    name: c.name,
    ...(c.character ? { characterName: c.character } : {}),
  }));

  const main: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": isTv ? "TVSeries" : "Movie",
    name: detail.title,
    url,
    description: detail.overview,
    image: tmdbImage(detail.poster_path, "w500") || undefined,
    genre: detail.genres.map((g) => g.name),
    ...(isTv && creators.length ? { creator: creators } : {}),
    ...(directors.length ? { director: directors } : {}),
    actor: actors,
    productionCompany: (detail.companies || []).map((c) => ({ "@type": "Organization", name: c.name })),
  };
  if (year) main.datePublished = isTv ? detail.first_air_date : detail.release_date;
  if (detail.vote_count) {
    main.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(detail.vote_average || 0).toFixed(1),
      bestRating: "10",
      worstRating: "0",
      ratingCount: detail.vote_count,
    };
  }
  if (isTv) {
    main.numberOfSeasons = detail.number_of_seasons || detail.seasons.length || undefined;
    main.numberOfEpisodes =
      detail.number_of_episodes ||
      detail.seasons.reduce((n, s) => n + (s.episode_count || s.episodes.length), 0) ||
      undefined;
  } else if (detail.runtime) {
    main.duration = `PT${Math.floor(detail.runtime / 60)}H${detail.runtime % 60}M`;
  }

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: isTv ? "TV Shows" : "Movies",
        item: `${SITE_URL}/browse/${isTv ? "tv" : "movies"}`,
      },
      { "@type": "ListItem", position: 3, name: detail.title, item: url },
    ],
  };

  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: buildFaqEntries(detail).map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };

  return [main, breadcrumb, faq];
}

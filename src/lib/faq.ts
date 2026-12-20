import type { TitleDetail } from "./types";
import { fallbackCertification, formatRuntimeLong, rating } from "./format";

export interface FaqEntry {
  question: string;
  answer: string;
}

function joinNames(names: string[]): string {
  const list = names.filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** Builds the detail-page FAQ (same questions the reference site renders). */
export function buildFaqEntries(detail: TitleDetail): FaqEntry[] {
  const title = detail.title;
  const isTv = detail.kind === "tv";
  const year = String((isTv ? detail.first_air_date : detail.release_date) || "").slice(0, 4) || "2026";
  const cert = fallbackCertification(detail);
  const directors = detail.credits.crew.filter((c) => c.job === "Director").map((c) => c.name);
  const creators = (detail.created_by || []).map((c) => c.name);
  const cast = detail.credits.cast.slice(0, 5).map((c) => c.name);
  const entries: FaqEntry[] = [];

  entries.push({
    question: `Where can I watch ${title} online for free?`,
    answer: `You can watch ${title} online for free on BoredFlix. We offer high-quality streaming in HD with no registration required, on desktop, mobile and TV.`,
  });

  entries.push({
    question: `What is ${title} about?`,
    answer: detail.overview || `${title} is available to stream free on BoredFlix.`,
  });

  if (isTv) {
    const seasons = detail.seasons.length || detail.number_of_seasons || 1;
    const episodes =
      detail.seasons.reduce((n, s) => n + (s.episode_count || s.episodes.length), 0) ||
      detail.number_of_episodes ||
      0;
    entries.push({
      question: `How many seasons of ${title} are there?`,
      answer: `${title} has ${seasons} season${seasons === 1 ? "" : "s"}${
        episodes ? ` with ${episodes} episodes in total` : ""
      }. You can stream every season free on BoredFlix.`,
    });

    entries.push({
      question: `Who created ${title}?`,
      answer: creators.length
        ? `${title} was created by ${joinNames(creators)}.`
        : `${title} is a television series streaming free on BoredFlix.`,
    });
  } else {
    entries.push({
      question: `How long is ${title}?`,
      answer: `${title} has a runtime of ${formatRuntimeLong(detail.runtime) || "about 2 hours"}.`,
    });

    entries.push({
      question: `Who directed ${title}?`,
      answer: directors.length
        ? `${title} was directed by ${joinNames(directors)}.`
        : `${title} was directed by an acclaimed filmmaking team.`,
    });
  }

  entries.push({
    question: `When did ${title} come out?`,
    answer: isTv
      ? `${title} first aired in ${year}. You can stream it free on BoredFlix.`
      : `${title} was released in ${year}. You can stream it free on BoredFlix.`,
  });

  entries.push({
    question: `What is the age rating of ${title}?`,
    answer: `${title} is rated ${cert}.`,
  });

  entries.push({
    question: `Who stars in ${title}?`,
    answer: cast.length
      ? `${title} stars ${joinNames(cast)}.`
      : `You can meet the full cast of ${title} on its BoredFlix page.`,
  });

  entries.push({
    question: `Is ${title} worth watching?`,
    answer: `${title} holds an average viewer rating of ${rating(detail.vote_average)}/10${
      detail.vote_count ? ` from ${detail.vote_count} votes` : ""
    } on TMDB. You can watch it free on BoredFlix and decide for yourself.`,
  });

  entries.push({
    question: `Do I need an account to watch ${title}?`,
    answer: `No. ${title} can be streamed on BoredFlix without an account, a subscription or a credit card. Creating a free account only adds a watchlist and continue-watching across devices.`,
  });

  return entries;
}

import type { MediaType } from "./types";

export function buildBingeApiUrl(options: {
  mediaType: MediaType;
  id: number;
  season?: number;
  episode?: number;
  subtitleLanguage?: string;
  autoplayNext?: boolean;
}): string {
  const id = Number(options.id);
  if (!Number.isInteger(id) || id <= 0) throw new Error("A valid TMDB title ID is required.");
  const params = new URLSearchParams();
  params.set("autoplay", "1");
  params.set("theme", "dark");
  params.set("color", "e50936");
  params.set("bg", "08090d");
  params.set("sub_lang", /^(albanian|shqip|sq)$/i.test(options.subtitleLanguage || "") ? "alb" : "en");
  params.set("autonext", options.autoplayNext === false ? "0" : "1");
  params.set("right_click", "0");
  if (options.mediaType === "tv") {
    const season = Number(options.season || 1);
    const episode = Number(options.episode || 1);
    if (!Number.isInteger(season) || season < 0 || !Number.isInteger(episode) || episode < 1) {
      throw new Error("A valid season and episode are required for a TV show.");
    }
    return "https://bingeapi.st/embed/tv/" + id + "/" + season + "/" + episode + "?" + params.toString();
  }
  return "https://bingeapi.st/embed/movie/" + id + "?" + params.toString();
}

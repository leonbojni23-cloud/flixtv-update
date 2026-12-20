import type { MediaType } from "./types";

/** BingeAPI embed URL for the main movie and TV playback experience. */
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

/**
 * Legacy source reserved only for the Watch Party prototype.
 * The normal movie/TV player does not use this source; it uses BingeAPI above.
 * Watch Party is still a local BroadcastChannel prototype and will be migrated separately.
 */
export interface StreamSource {
  id: string;
  name: string;
  url: string;
  kind: "hls" | "mp4";
  quality: string;
  note: string;
}

export function getSources(_options: {
  mediaType: MediaType;
  id: number;
  season?: number;
  episode?: number;
  ultra4k?: boolean;
}): StreamSource[] {
  return [{
    id: "party-demo",
    name: "Party demo",
    url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    kind: "hls",
    quality: "1080p",
    note: "Temporary Watch Party demo source",
  }];
}

export const DEMO_STREAM_NOTE =
  "Watch Party remains a local prototype; movie and TV playback use BingeAPI.";

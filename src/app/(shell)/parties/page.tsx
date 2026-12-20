import type { Metadata } from "next";
import { PartiesView, type PartySuggestion } from "@/components/parties/PartiesView";
import { getRow } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: "Watch Parties — Watch Together Online Free | BoredFlix" },
  description:
    "Start a BoredFlix watch party, share a room code with friends and chat while your movie or show plays in sync.",
  alternates: { canonical: "/parties" },
};

export default function PartiesPage() {
  const movieSuggestions: PartySuggestion[] = getRow("popularMovies")
    .slice(0, 24)
    .map((m) => ({ id: m.id, media_type: m.media_type, title: m.title, poster_path: m.poster_path }));
  const tvSuggestions: PartySuggestion[] = getRow("popularTv")
    .slice(0, 24)
    .map((m) => ({ id: m.id, media_type: m.media_type, title: m.title, poster_path: m.poster_path }));

  const seen = new Set<string>();
  const suggestions = [...movieSuggestions, ...tvSuggestions].filter((s) => {
    const k = `${s.media_type}:${s.title.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return <PartiesView suggestions={suggestions} />;
}

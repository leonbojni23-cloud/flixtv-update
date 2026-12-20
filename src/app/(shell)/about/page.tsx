import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clapperboard,
  Compass,
  EyeOff,
  Info,
  Layers,
  MonitorPlay,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/pages/PageHero";
import { getStats } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: "About BoredFlix — Free Movie & TV Streaming | BoredFlix" },
  description:
    "Learn about BoredFlix: a clean, fast way to discover and stream movies, TV shows and anime. This site is an educational clone with demo streams and local-only data.",
  alternates: { canonical: "/about" },
};

const FEATURES = [
  {
    icon: Compass,
    title: "Discovery that feels effortless",
    text: "Trending movies, popular series, top-rated picks and anime are organized into clean rows with a hero spotlight so there is always something to press play on.",
  },
  {
    icon: MonitorPlay,
    title: "A player built for watching",
    text: "Adaptive HLS and MP4 playback, multiple demo servers, a 4K demo stream, subtitles, picture-in-picture, keyboard shortcuts and automatic resume.",
  },
  {
    icon: Users,
    title: "Watch parties",
    text: "Create a room, share a 6-character code and stay in sync with friends while chatting next to the video. In this clone, sync runs between tabs on one device.",
  },
  {
    icon: Tv,
    title: "IPTV companion (demo)",
    text: "The free IPTV line page generates a sample activation code for the ZapMate player to show how a companion app flow would look. No real channels are provided.",
  },
  {
    icon: EyeOff,
    title: "No account required",
    text: "Your list, watch history and settings live in your browser. There is no sign-up wall and no email required — an optional local demo profile just labels your library.",
  },
  {
    icon: ShieldCheck,
    title: "Quiet by design",
    text: "No popunders, no redirects and no shady third-party embeds. This clone loads only public demo streams and public metadata.",
  },
];

const STACK = [
  { label: "Framework", value: "Next.js 16 (App Router)" },
  { label: "UI", value: "React 19 + Tailwind CSS v4" },
  { label: "Playback", value: "hls.js + native HTML5 video" },
  { label: "Metadata", value: "TMDB public catalog data" },
  { label: "Demo video", value: "Mux test streams · Blender open movies" },
  { label: "Storage", value: "Browser localStorage only" },
];

export default function AboutPage() {
  const stats = getStats();
  const statCards = [
    { label: "Titles in catalog", value: stats.total },
    { label: "Movies", value: stats.movies },
    { label: "TV shows", value: stats.tv },
    { label: "Anime picks", value: stats.anime },
  ];

  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="about-page">
      <PageHero
        eyebrow="About BoredFlix"
        icon={<Info className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Built for people who just want"
        accent="something good to watch."
        intro={
          <p>
            BoredFlix is a streaming discovery experience: a cinematic home page, rich title pages, powerful
            browse and search tools, and a modern player — all without forcing you to create an account.
          </p>
        }
        meta="Educational clone · not affiliated with any streaming service"
      />

      {/* Stats */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Catalog statistics">
        {statCards.map((s) => (
          <div key={s.label} className="v3-glass rounded-2xl p-5">
            <p className="v3-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {s.value.toLocaleString("en-US")}
            </p>
            <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/40">{s.label}</p>
          </div>
        ))}
      </section>

      {/* What you can do */}
      <section className="mt-14" aria-labelledby="about-features">
        <div className="mb-5 flex items-center gap-3">
          <h2
            id="about-features"
            className="text-xs font-semibold uppercase tracking-widest text-zinc-500"
          >
            What you can do here
          </h2>
          <span className="h-px flex-1 bg-white/[0.06]" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article key={f.title} className="v3-glass rounded-3xl p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">{f.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How it works + stack */}
      <section className="mt-12 grid gap-5 lg:grid-cols-[1.25fr_1fr]" aria-labelledby="about-how">
        <div className="v3-glass rounded-3xl p-6 md:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="about-how" className="v3-display text-xl font-extrabold tracking-tight text-white md:text-2xl">
              How this clone works
            </h2>
          </div>
          <div className="mt-5 space-y-3.5 text-sm leading-relaxed text-white/60">
            <p>
              This project is a faithful re-creation of a streaming discovery site, rebuilt from scratch as a
              learning exercise. Layout, navigation, rows, detail pages, the player and watch parties follow the
              original experience closely, while the implementation is entirely new code.
            </p>
            <p>
              <span className="font-semibold text-white/85">Catalog and artwork.</span> Titles, posters, backdrops,
              logos and descriptions come from public TMDB metadata. All names, images and marks belong to their
              respective owners.
            </p>
            <p>
              <span className="font-semibold text-white/85">Playback.</span> The real site embedded third-party
              streaming iframes. For legal and safety reasons, this clone does not. Every title plays the same set
              of public demo streams (Mux test streams, W3C-hosted Blender open movies and the Unified Streaming 4K
              demo), so the player, server switcher, 4K toggle, resume progress and watch parties all work with
              content that is free to test with.
            </p>
            <p>
              <span className="font-semibold text-white/85">Accounts and sync.</span> Signing in and watch-party
              chat are local demos stored in your browser (localStorage and BroadcastChannel). No credentials are
              sent anywhere.
            </p>
            <p>
              <span className="font-semibold text-white/85">Brand and ads.</span> The logo and icons were redrawn as
              original SVGs, and the original site&apos;s popunder ad script was deliberately left out.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/browse/movies"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-400 px-5 text-sm font-semibold text-black transition hover:bg-amber-300"
            >
              <Clapperboard className="h-4 w-4" aria-hidden="true" />
              Browse movies
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/parties"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white transition hover:bg-white/12"
            >
              <Sparkles className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
              Try a watch party
            </Link>
          </div>
        </div>

        <div className="v3-glass rounded-3xl p-6 md:p-8">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Under the hood</h2>
          <dl className="mt-4 divide-y divide-white/[0.06]">
            {STACK.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-white/45">{row.label}</dt>
                <dd className="text-right text-sm font-medium text-white/85">{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 rounded-2xl border border-white/[0.06] bg-white/[0.025] px-4 py-3 text-xs leading-relaxed text-white/40">
            This page is informational only. The clone does not host, upload or distribute any copyrighted video
            files.
          </p>
        </div>
      </section>
    </div>
  );
}

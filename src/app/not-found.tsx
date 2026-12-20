import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Clapperboard, Compass, Home, Search, Tv } from "lucide-react";

export const metadata: Metadata = {
  title: { absolute: "Page Not Found (404) | BoredFlix" },
  description: "The page you were looking for doesn't exist. Head back to BoredFlix to keep browsing.",
  robots: { index: false, follow: true },
};

const QUICK_LINKS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/browse/movies", label: "Movies", icon: Clapperboard },
  { href: "/browse/tv", label: "TV Shows", icon: Tv },
  { href: "/search", label: "Search", icon: Search },
];

export default function NotFound() {
  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#05060b] px-5 py-16 text-white"
      data-testid="not-found"
    >
      {/* Ambient background */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_20%_15%,rgba(251,191,36,0.16),transparent_60%),radial-gradient(55%_55%_at_85%_80%,rgba(168,85,247,0.18),transparent_60%),radial-gradient(45%_45%_at_60%_35%,rgba(59,130,246,0.1),transparent_65%)]"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl text-center">
        <Link href="/" aria-label="BoredFlix home" className="inline-flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.svg" alt="BoredFlix" width={220} height={51} className="h-10 w-auto" />
        </Link>

        <p className="v3-display mt-10 bg-linear-to-b from-white via-white/80 to-white/10 bg-clip-text text-[7.5rem] font-black leading-none tracking-tighter text-transparent sm:text-[11rem]">
          404
        </p>
        <h1 className="v3-display mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          This scene doesn&apos;t exist.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/55 sm:text-base">
          The page you were looking for may have been moved, removed, or never made it past the cutting room
          floor. Let&apos;s get you back to something worth watching.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-amber-400 px-6 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:bg-amber-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <Link
            href="/browse/movies"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 text-sm font-semibold text-white transition hover:bg-white/12"
          >
            <Compass className="h-4 w-4 text-amber-300" aria-hidden="true" />
            Browse movies
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-2.5 sm:grid-cols-4" data-testid="not-found-links">
          {QUICK_LINKS.map((l) => {
            const Icon = l.icon;
            return (
              <Link
                key={l.href}
                href={l.href}
                className="v3-glass flex flex-col items-center gap-2 rounded-2xl px-3 py-4 text-xs font-medium text-white/70 transition hover:bg-white/[0.1] hover:text-white"
              >
                <Icon className="h-4 w-4 text-amber-300" aria-hidden="true" />
                {l.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

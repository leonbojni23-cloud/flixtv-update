import Link from "next/link";
import { MonitorPlay } from "lucide-react";

const BROWSE_LINKS = [
  { href: "/browse/movies", label: "Movies" },
  { href: "/browse/tv", label: "TV Shows" },
  { href: "/browse/anime", label: "Anime" },
  { href: "/library", label: "My Library" },
  { href: "/search", label: "Search" },
];

const INFO_LINKS = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/contact", label: "Contact Us" },
];

export function Footer() {
  return (
    <footer className="relative z-10 mt-10 border-t border-white/[0.06] bg-[#070910]/80 backdrop-blur-xl">
      <div className="v3-gutter grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2" aria-label="BoredFlix home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo.svg" alt="BoredFlix" width={220} height={51} className="h-9 w-auto" />
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/50">
            Your destination for discovering movies and TV shows. Stream, explore and enjoy — built as an
            educational clone with a demo catalog and legal demo streams.
          </p>
          <p className="mt-5 max-w-sm text-xs leading-relaxed text-white/35">
            Important notice: this project does not host or store any media files. All titles, posters and
            metadata belong to their respective owners and are provided via TMDB. Playback uses public demo
            streams only.
          </p>
        </div>
        <FooterCol title="Browse" links={BROWSE_LINKS} />
        <FooterCol title="Information" links={INFO_LINKS} />
        <div>
          <h3 className="text-sm font-semibold text-white">Watch together</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/55">
            <li>
              <Link href="/parties" className="transition hover:text-white">
                Watch parties
              </Link>
            </li>
            <li>
              <Link href="/lines" className="transition hover:text-white">
                Free IPTV line
              </Link>
            </li>
            <li>
              <Link href="/settings" className="transition hover:text-white">
                Settings
              </Link>
            </li>
          </ul>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-xs font-medium text-amber-200">
            <MonitorPlay className="h-3.5 w-3.5" /> No account required
          </div>
        </div>
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="v3-gutter flex flex-col items-start justify-between gap-2 py-5 text-xs text-white/35 sm:flex-row sm:items-center">
          <p>© 2026 BoredFlix Clone. All rights reserved.</p>
          <p>
            Educational clone · v1.0.0 · <span className="text-white/50">Made for movie lovers</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm text-white/55">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="transition hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

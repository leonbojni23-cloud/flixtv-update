import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Database, Globe2, Lock, Mail, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/pages/PageHero";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy | BoredFlix" },
  description:
    "How BoredFlix handles data. This educational clone keeps your library, settings and watch-party chat in your browser and never sends personal data to a server.",
  alternates: { canonical: "/privacy" },
};

const STORAGE_ITEMS: { key: string; label: string; purpose: string }[] = [
  { key: "bf_settings", label: "Settings", purpose: "Trailers, image logos, spoiler-free mode, reduce motion, autoplay, subtitles, ad preference." },
  { key: "watchlist", label: "My List", purpose: "Titles you saved to watch later." },
  { key: "continueWatching", label: "Continue watching", purpose: "Playback positions, durations and the demo server you used." },
  { key: "lp:pos:*", label: "Playback markers", purpose: "Lightweight resume timestamps for each movie or episode." },
  { key: "watchedHistory", label: "Watch history", purpose: "Episodes and movies you marked or finished watching." },
  { key: "boredflix_user · boredflix_token", label: "Demo profile", purpose: "The optional local-only display name and email you type on the Settings page." },
  { key: "bf_parties · bf_party_name · bf-party-chat-*", label: "Watch parties", purpose: "Rooms you created, your chat nickname and recent room chat." },
  { key: "bf_demo_line", label: "IPTV demo line", purpose: "The sample activation code generated on the IPTV page." },
  { key: "bf_banner_dismissed", label: "Banner preference", purpose: "Remembers that you closed the top announcement banner." },
];

const SECTIONS = [
  {
    id: "overview",
    title: "1. Overview",
    body: (
      <>
        <p>
          BoredFlix (this site, the &ldquo;clone&rdquo;) is an educational re-creation of a movie and TV discovery
          experience. We designed it so that you can use every feature without handing over personal information.
          There is no backend account system, no analytics pipeline and no advertising network in this project.
        </p>
        <p>
          This policy explains what is stored in your browser, what third parties may see when your browser loads
          public images or demo videos, and the choices you have.
        </p>
      </>
    ),
  },
  {
    id: "local-data",
    title: "2. Data stored in your browser",
    body: (
      <>
        <p>
          Features such as My List, Continue Watching, watch history, settings, watch-party chat and the demo IPTV
          line rely on <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[12px] text-amber-200">localStorage</code>.
          This information stays on your device, is readable only by this site in your browser and is not
          transmitted to us.
        </p>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-4 py-3 font-semibold">Key</th>
                <th className="px-4 py-3 font-semibold">What it is</th>
                <th className="px-4 py-3 font-semibold">Why it exists</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {STORAGE_ITEMS.map((row) => (
                <tr key={row.key} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-amber-200/90">{row.key}</td>
                  <td className="px-4 py-3 font-medium text-white/80">{row.label}</td>
                  <td className="px-4 py-3 text-white/50">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          You can erase everything at any time from{" "}
          <Link href="/settings" className="font-medium text-amber-300 underline-offset-2 hover:underline">
            Settings → Data &amp; privacy
          </Link>
          , or by clearing site data in your browser.
        </p>
      </>
    ),
  },
  {
    id: "not-collected",
    title: "3. What we do not collect",
    body: (
      <ul className="list-disc space-y-2 pl-5 marker:text-amber-300/70">
        <li>No real accounts, passwords or payment details — the sign-in form is a local demo.</li>
        <li>No advertising identifiers, tracking pixels, popunders or redirect scripts.</li>
        <li>No server-side profiles of your watchlist, history or watch-party messages.</li>
        <li>No selling or sharing of personal information with data brokers.</li>
      </ul>
    ),
  },
  {
    id: "third-parties",
    title: "4. Third-party requests",
    body: (
      <>
        <p>
          To display artwork and play demo videos, your browser makes direct requests to third parties. Those
          requests necessarily reveal your IP address and basic device information (such as browser type) to the
          provider, as with any website:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-amber-300/70">
          <li>
            <span className="font-medium text-white/80">TMDB image CDN (image.tmdb.org)</span> — posters, backdrops,
            logos and cast photos.
          </li>
          <li>
            <span className="font-medium text-white/80">Google Fonts</span> — the Inter, Montserrat and Outfit web
            fonts used by the interface.
          </li>
          <li>
            <span className="font-medium text-white/80">Demo video hosts</span> — Mux test streams, W3C media
            servers and Unified Streaming, which deliver the public test videos used by the player.
          </li>
          <li>
            <span className="font-medium text-white/80">YouTube (youtube-nocookie.com)</span> — only loaded when
            you choose to open a trailer.
          </li>
        </ul>
        <p className="mt-3">
          We do not control these providers&apos; privacy practices. Please review their policies for details.
        </p>
      </>
    ),
  },
  {
    id: "parties",
    title: "5. Watch-party sync and chat",
    body: (
      <p>
        Watch-party rooms use your browser&apos;s <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[12px] text-amber-200">BroadcastChannel</code>{" "}
        API to exchange playback events and chat messages between tabs or windows on the same device. Messages are
        kept in localStorage so the room feels persistent. Nothing is sent over the internet. In a production
        deployment you would replace this with an authenticated realtime service and update this policy
        accordingly.
      </p>
    ),
  },
  {
    id: "children",
    title: "6. Children&apos;s privacy",
    body: (
      <p>
        The service is not directed to children under 13. Because we do not knowingly collect personal information
        from anyone, we do not knowingly collect it from children either. If you believe a child has submitted
        personal details somewhere on this site, contact us and we will help you remove them.
      </p>
    ),
  },
  {
    id: "changes",
    title: "7. Changes to this policy",
    body: (
      <p>
        We may update this policy as the project evolves. Material changes will be reflected by a new effective
        date on this page. Continuing to use the site after an update means you accept the revised policy.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="privacy-page">
      <PageHero
        eyebrow="Privacy Policy"
        icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Your library stays"
        accent="in your browser."
        intro={
          <p>
            BoredFlix is built privacy-first. No accounts on a server, no trackers, no ad networks. This page
            explains exactly what is stored locally and which third parties load when you browse or press play.
          </p>
        }
        meta="Effective date: January 1, 2026 · Applies to this educational clone"
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <nav className="v3-glass sticky top-24 rounded-3xl p-4" aria-label="On this page">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-widest text-white/35">On this page</p>
            <ul className="mt-2 space-y-0.5">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block rounded-xl px-3 py-2 text-[13px] text-white/60 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-emerald-200/80">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              No data leaves this device except requests for public images, fonts and demo videos.
            </div>
          </nav>
        </aside>

        <div className="space-y-4">
          {SECTIONS.map((s, idx) => (
            <section key={s.id} id={s.id} className="v3-glass scroll-mt-24 rounded-3xl p-6 md:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                  {idx === 0 ? (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  ) : idx === 1 ? (
                    <Database className="h-4 w-4" aria-hidden="true" />
                  ) : idx === 3 ? (
                    <Globe2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <h2 className="v3-display text-lg font-extrabold tracking-tight text-white md:text-xl">
                  {s.id === "children" ? "6. Children\u2019s privacy" : s.title}
                </h2>
              </div>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-white/60">{s.body}</div>
            </section>
          ))}

          <section className="v3-glass flex flex-col items-start justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center md:p-8">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-white">Questions about privacy?</h2>
                <p className="mt-1 text-sm text-white/50">
                  We&apos;re happy to explain how the demo works or help you clear stored data.
                </p>
              </div>
            </div>
            <Link
              href="/contact"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition hover:bg-white/90"
            >
              Contact us <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

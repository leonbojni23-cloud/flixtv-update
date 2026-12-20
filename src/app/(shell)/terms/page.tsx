import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Scale, ShieldAlert } from "lucide-react";
import { PageHero } from "@/components/pages/PageHero";

export const metadata: Metadata = {
  title: { absolute: "Terms of Service | BoredFlix" },
  description:
    "Terms of Service for BoredFlix. Understand the rules for using this educational streaming clone, including demo streams, local-only accounts and acceptable use.",
  alternates: { canonical: "/terms" },
};

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "acceptance",
    title: "1. Acceptance of these terms",
    body: (
      <p>
        By accessing or using BoredFlix (the &ldquo;Service&rdquo;), you agree to be bound by these Terms of
        Service. If you do not agree with any part of these terms, please do not use the Service. This project is
        an educational, non-commercial clone and is not affiliated with, endorsed by or connected to any streaming
        platform, studio or rights holder.
      </p>
    ),
  },
  {
    id: "service",
    title: "2. What the Service is",
    body: (
      <>
        <p>
          BoredFlix lets you browse a catalog of movies and TV shows, search and filter titles, keep a personal
          library in your browser, watch demo videos in a custom player, try watch-party rooms and generate a
          sample IPTV line code.
        </p>
        <p>
          The Service does not host, upload or distribute any copyrighted films, series or channels. All playback
          uses public test streams (Mux test streams, W3C-hosted Blender open movies and the Unified Streaming 4K
          demo). The same demo video is shown regardless of which title you select.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "3. Accounts and local data",
    body: (
      <p>
        You do not need an account to use the Service. The optional sign-in form is a local demo that stores a
        display name and email in your browser only. You are responsible for the device and browser where you use
        the Service, and for any information you choose to type into local features such as watch-party chat.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "4. Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <ul className="mt-2 list-disc space-y-2 pl-5 marker:text-amber-300/70">
          <li>use the Service for any unlawful purpose or in violation of these terms;</li>
          <li>attempt to disrupt, overload, scrape or reverse-bypass the Service or its hosting;</li>
          <li>upload or transmit malicious code, spam or abusive content through any interactive feature;</li>
          <li>misrepresent the Service as an official product of any studio, network or streaming brand; or</li>
          <li>remove or alter copyright, trademark or attribution notices.</li>
        </ul>
      </>
    ),
  },
  {
    id: "third-party",
    title: "5. Third-party content and links",
    body: (
      <p>
        Catalog metadata, posters, backdrops and logos are sourced from TMDB and belong to their respective
        owners. Demo videos are provided by third parties under their own terms. The Service may link to external
        websites or apps; we are not responsible for their content, availability or privacy practices.
      </p>
    ),
  },
  {
    id: "ip",
    title: "6. Intellectual property",
    body: (
      <p>
        The BoredFlix name, logo and interface in this clone are original re-creations created for educational
        purposes. Third-party titles, artwork, trademarks and video samples remain the property of their
        respective owners. Nothing in these terms grants you any right to use third-party content beyond what is
        permitted by its owner.
      </p>
    ),
  },
  {
    id: "disclaimer",
    title: "7. Disclaimer of warranties",
    body: (
      <p>
        The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any
        kind, whether express or implied, including merchantability, fitness for a particular purpose and
        non-infringement. Demo streams depend on external hosts and may be slow, unavailable or geo-restricted.
        We do not warrant uninterrupted or error-free operation.
      </p>
    ),
  },
  {
    id: "liability",
    title: "8. Limitation of liability",
    body: (
      <p>
        To the fullest extent permitted by law, the maintainers of this project will not be liable for any
        indirect, incidental, special, consequential or punitive damages, or any loss of data, arising from your
        use of or inability to use the Service. Because your library is stored in your browser, clearing browser
        data will erase it permanently.
      </p>
    ),
  },
  {
    id: "changes",
    title: "9. Changes to the Service and these terms",
    body: (
      <p>
        We may modify, suspend or discontinue any part of the Service at any time, and may update these terms. If
        we make material changes, we will update the effective date on this page. Your continued use of the
        Service after changes take effect constitutes acceptance of the revised terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "10. Contact",
    body: (
      <p>
        Questions about these terms? Reach out through the{" "}
        <Link href="/contact" className="font-medium text-amber-300 underline-offset-2 hover:underline">
          contact page
        </Link>{" "}
        and we&apos;ll get back to you.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="terms-page">
      <PageHero
        eyebrow="Terms of Service"
        icon={<Scale className="h-3.5 w-3.5" aria-hidden="true" />}
        title="The ground rules,"
        accent="in plain English."
        intro={
          <p>
            BoredFlix is a free, educational streaming demo. These terms explain what the Service is, how demo
            streams and local data work, and what we expect from each other while you use it.
          </p>
        }
        meta="Effective date: January 1, 2026 · Educational clone, not affiliated with any streaming brand"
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
          </nav>
        </aside>

        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-3xl border border-amber-300/20 bg-amber-300/[0.06] p-5 text-sm leading-relaxed text-amber-100/80">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <p>
              <span className="font-semibold text-amber-200">Demo notice:</span> every title in this clone plays
              the same public demo stream. No copyrighted movies, series or live TV channels are provided, and no
              real accounts or payments exist.
            </p>
          </div>

          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="v3-glass scroll-mt-24 rounded-3xl p-6 md:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fuchsia-400/15 text-fuchsia-300">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="v3-display text-lg font-extrabold tracking-tight text-white md:text-xl">{s.title}</h2>
              </div>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-white/60">{s.body}</div>
            </section>
          ))}

          <div className="v3-glass flex flex-col items-start justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center md:p-8">
            <div>
              <h2 className="text-base font-semibold text-white">Ready to explore?</h2>
              <p className="mt-1 text-sm text-white/50">Jump into the catalog or check how we handle your data.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/privacy"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white transition hover:bg-white/12"
              >
                Privacy Policy
              </Link>
              <Link
                href="/browse/movies"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-400 px-5 text-sm font-semibold text-black transition hover:bg-amber-300"
              >
                Browse movies <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

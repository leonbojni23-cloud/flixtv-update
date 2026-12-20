import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { ContactForm } from "@/components/pages/ContactForm";
import { PageHero } from "@/components/pages/PageHero";

export const metadata: Metadata = {
  title: { absolute: "Contact Us | BoredFlix" },
  description:
    "Get in touch with the BoredFlix team. Report a bug, share feedback or ask a question about this educational streaming clone.",
  alternates: { canonical: "/contact" },
};

const INFO_CARDS = [
  {
    icon: MessageCircle,
    title: "Feedback & bug reports",
    text: "Spotted a broken layout, a confusing label or a player glitch? Tell us what device and browser you used and what you expected to happen.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy & data requests",
    text: "Your library and profile are stored in your browser only. Clear them any time from Settings → Data & privacy — no request needed.",
  },
  {
    icon: Clock,
    title: "Response time",
    text: "This is a demo clone maintained alongside other projects, so replies are best-effort. The FAQ below and the Settings page answer most questions instantly.",
  },
];

const QUICK_LINKS = [
  { href: "/about", label: "About this clone" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/settings", label: "Settings & data controls" },
  { href: "/parties", label: "Watch parties" },
  { href: "/lines", label: "Free IPTV line (demo)" },
];

export default function ContactPage() {
  return (
    <div className="v3-gutter pb-8 pt-28 md:pt-32" data-testid="contact-page">
      <PageHero
        eyebrow="Contact Us"
        icon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />}
        title="We'd love to hear"
        accent="what you think."
        intro={
          <p>
            Whether something isn&apos;t working, an idea could make BoredFlix better, or you just want to say hi —
            drop us a note. For this clone, messages are saved locally as a demo and never leave your browser.
          </p>
        }
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px]">
        <ContactForm />

        <div className="space-y-4">
          {INFO_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <section key={card.title} className="v3-glass rounded-3xl p-5 md:p-6">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-fuchsia-400/15 text-fuchsia-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-white">{card.title}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/55">{card.text}</p>
                  </div>
                </div>
              </section>
            );
          })}

          <section className="v3-glass rounded-3xl p-5 md:p-6" aria-labelledby="contact-quick-links">
            <h2 id="contact-quick-links" className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Helpful links
            </h2>
            <ul className="mt-3 grid gap-1">
              {QUICK_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    {l.label}
                    <ArrowRight
                      className="h-3.5 w-3.5 text-white/25 transition group-hover:translate-x-0.5 group-hover:text-amber-300"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

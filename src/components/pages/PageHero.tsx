import type { ReactNode } from "react";

/**
 * Shared header block for static/info pages (About, Privacy, Terms, Contact).
 * Server-friendly: no client hooks, purely presentational.
 */
export function PageHero({
  eyebrow,
  title,
  accent,
  intro,
  icon,
  meta,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  intro: ReactNode;
  icon?: ReactNode;
  meta?: string;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-[32px] border border-white/[0.08] bg-[radial-gradient(110%_120%_at_0%_0%,rgba(251,191,36,0.18),transparent_55%),radial-gradient(100%_100%_at_100%_100%,rgba(168,85,247,0.16),transparent_55%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-9 md:p-12"
      data-testid="page-hero"
    >
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
          {icon}
          {eyebrow}
        </span>
        <h1 className="v3-display mt-5 text-3xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl md:text-6xl">
          {title}
          {accent ? (
            <>
              {" "}
              <span className="bg-linear-to-r from-amber-200 via-amber-300 to-fuchsia-300 bg-clip-text text-transparent">
                {accent}
              </span>
            </>
          ) : null}
        </h1>
        <div className="mt-5 max-w-2xl text-sm leading-relaxed text-white/65 md:text-base">{intro}</div>
        {meta ? <p className="mt-4 text-xs text-white/35">{meta}</p> : null}
      </div>
    </section>
  );
}

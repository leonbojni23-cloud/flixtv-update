"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSettings } from "@/components/AppProviders";
import { cn } from "@/lib/format";

interface RowProps {
  title?: string;
  /** When set the heading becomes a link (with a chevron), like the live rows. */
  href?: string;
  children: ReactNode;
  /** Tailwind gap classes for the inner scroller. */
  scrollerClassName?: string;
  className?: string;
  testId?: string;
  /** Custom header content rendered to the right of the heading. */
  accessory?: ReactNode;
}

/**
 * Horizontal content row — same geometry as the reference site:
 * hover-revealed round arrows, snap scroller, generous bottom padding so
 * hover-scaled posters are not clipped.
 */
export function Row({ title, href, children, scrollerClassName, className, testId, accessory }: RowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { settings, hydrated } = useSettings();

  const scrollByDir = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const reduce =
      (hydrated && settings.reduceMotion) ||
      (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const amount = Math.max(el.clientWidth * 0.8, 320);
    el.scrollBy({ left: dir * amount, behavior: reduce ? "auto" : "smooth" });
  };

  const heading = title ? (
    <h2 className="text-lg font-semibold tracking-tight text-white md:text-[22px]">{title}</h2>
  ) : null;

  return (
    <section className={cn("group/row relative py-4 md:py-5", className)} data-testid={testId}>
      {title ? (
        <div className="v3-gutter mb-1 flex items-center justify-between gap-4 md:mb-2">
          {href ? (
            <Link className="flex items-center gap-1 transition-opacity hover:opacity-80" href={href}>
              {heading}
              <ChevronRight className="h-5 w-5 text-white/60" aria-hidden="true" />
            </Link>
          ) : (
            heading
          )}
          {accessory}
        </div>
      ) : null}
      <div className="relative">
        <button
          type="button"
          aria-label={title ? `Scroll ${title} left` : "Scroll left"}
          onClick={() => scrollByDir(-1)}
          className="absolute left-1 top-1/2 z-30 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/45 text-white opacity-0 backdrop-blur-xl transition hover:bg-black/70 group-hover/row:opacity-100 md:flex"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div
          ref={scrollerRef}
          data-testid={testId ? `${testId}-scroller` : undefined}
          className={cn(
            "v3-scroller v3-gutter flex overflow-x-auto pb-10 pt-3 -mb-4",
            scrollerClassName ?? "gap-4 md:gap-5"
          )}
        >
          {children}
        </div>
        <button
          type="button"
          aria-label={title ? `Scroll ${title} right` : "Scroll right"}
          onClick={() => scrollByDir(1)}
          className="absolute right-1 top-1/2 z-30 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/45 text-white opacity-0 backdrop-blur-xl transition hover:bg-black/70 group-hover/row:opacity-100 md:flex"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

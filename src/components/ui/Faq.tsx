"use client";

import { useCallback, useState } from "react";

/**
 * Generic FAQ accordion (mirrors the reference detail page accordion:
 * rounded glass cards, single-open behaviour, animated grid rows).
 */
export interface FaqEntry {
  question: string;
  answer: string;
}

export function Faq({
  entries,
  heading = "Frequently Asked Questions",
  defaultOpen = 0,
}: {
  entries: FaqEntry[];
  heading?: string;
  defaultOpen?: number | null;
}) {
  // One open item at a time; clicking the open item closes it.
  const [open, setOpen] = useState<number | null>(defaultOpen);
  const toggle = useCallback(
    (i: number) => {
      setOpen((prev) => (prev === i ? null : i));
    },
    [setOpen]
  );

  return (
    <section
      className="mx-auto max-w-[1400px] px-4 pb-16 pt-10 sm:px-6"
      aria-labelledby="detail-faq-heading"
      data-testid="faq-section"
    >
      <div className="border-t border-white/[0.05] pt-10">
        <h2
          id="detail-faq-heading"
          className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-zinc-500"
        >
          <span>{heading}</span>
          <span className="h-px flex-1 bg-white/[0.05]" />
        </h2>
        <div className="space-y-2">
          {entries.map((entry, i) => {
            const isOpen = open === i;
            return (
              <div
                key={entry.question}
                className={
                  "overflow-hidden rounded-xl border transition-colors duration-150 " +
                  (isOpen
                    ? "border-white/[0.10] bg-white/[0.05]"
                    : "border-white/[0.05] bg-white/[0.02] hover:border-white/[0.08] hover:bg-white/[0.03]")
                }
                data-testid="faq-item"
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  aria-expanded={isOpen}
                  onClick={() => toggle(i)}
                >
                  <span
                    className={
                      "text-sm font-medium leading-snug transition-colors " +
                      (isOpen ? "text-white" : "text-zinc-300")
                    }
                  >
                    {entry.question}
                  </span>
                  <span
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all duration-200 " +
                      (isOpen ? "bg-white/[0.12] text-white" : "bg-white/[0.05] text-zinc-500")
                    }
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={"h-3.5 w-3.5 transition-transform duration-200 " + (isOpen ? "rotate-45" : "")}
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                </button>
                <div
                  className={
                    "grid transition-[grid-template-rows] duration-200 ease-out " +
                    (isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
                  }
                  aria-hidden={!isOpen}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-white/[0.06] px-5 py-4">
                      <p className="text-sm leading-relaxed text-zinc-400">{entry.answer}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}


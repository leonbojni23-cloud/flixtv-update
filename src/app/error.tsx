"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error in the console for debugging.
    console.error("BoredFlix error boundary:", error);
  }, [error]);

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#05060b] px-5 py-16 text-white"
      data-testid="error-page"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_50%_at_25%_20%,rgba(248,113,113,0.14),transparent_60%),radial-gradient(50%_50%_at_80%_80%,rgba(168,85,247,0.16),transparent_60%)]"
        aria-hidden="true"
      />
      <div className="v3-glass relative w-full max-w-lg rounded-3xl p-7 text-center md:p-10">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-400/15 text-red-300">
          <TriangleAlert className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="v3-display mt-5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Something interrupted the show.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-white/55">
          An unexpected error occurred while rendering this page. Try again — if it keeps happening, head back
          home and pick up where you left off.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-[11px] text-white/30">Error reference: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            data-testid="error-retry"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-amber-400 px-6 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(251,191,36,0.25)] transition hover:bg-amber-300"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 text-sm font-semibold text-white transition hover:bg-white/12"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

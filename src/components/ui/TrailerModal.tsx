"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

/**
 * Lightweight YouTube trailer modal (privacy-friendly nocookie embed).
 * Closes on Escape, backdrop click or the X button.
 */
export function TrailerModal({
  trailerKey,
  title,
  onClose,
}: {
  trailerKey: string | null;
  title?: string;
  onClose: () => void;
}) {
  const open = Boolean(trailerKey);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!trailerKey) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `Trailer: ${title}` : "Trailer"}
      data-testid="trailer-modal"
      className="v3-fade-in fixed inset-0 z-[400] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close trailer"
        onClick={onClose}
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <div
        className="v3-pop relative w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-black shadow-[0_30px_120px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="aspect-video w-full">
          <iframe
            key={trailerKey}
            title={title ? `${title} trailer` : "Movie trailer"}
            src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full border-0"
            data-testid="trailer-iframe"
          />
        </div>
        {title ? (
          <div className="flex items-center justify-between gap-4 border-t border-white/10 px-4 py-3">
            <p className="truncate text-sm font-semibold text-white">{title} — Trailer</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              Close
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

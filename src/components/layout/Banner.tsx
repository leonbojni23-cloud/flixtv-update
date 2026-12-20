"use client";

import Link from "next/link";
import { MonitorPlay, X } from "lucide-react";
import { useUi } from "@/components/AppProviders";

/** Top announcement bar (amber gradient, dismissible). */
export function Banner() {
  const { dismissBanner } = useUi();
  return (
    <div
      role="region"
      aria-label="Announcement"
      style={{ height: 44 }}
      className="relative z-[60] flex shrink-0 items-center justify-center gap-3 bg-linear-to-r from-amber-400 via-amber-300 to-amber-400 px-10 text-black sm:gap-4"
    >
      <Link href="/lines" className="flex min-w-0 items-center gap-2 text-[13px] font-semibold leading-tight sm:text-sm">
        <MonitorPlay className="hidden h-[18px] w-[18px] shrink-0 sm:block" aria-hidden="true" />
        <span className="truncate">
          <span className="sm:hidden">Get your free IPTV line</span>
          <span className="hidden sm:inline">Get your free IPTV line and watch for free on ZapMate</span>
        </span>
        <span className="hidden shrink-0 rounded-full bg-black px-3 py-1 text-xs font-semibold text-white transition hover:bg-black/80 md:inline">
          Get my line
        </span>
      </Link>
      <Link href="/lines" aria-label="Get ZapMate on Google Play" className="shrink-0 transition hover:opacity-85">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/google-play-badge.svg"
          alt="Get it on Google Play"
          width={104}
          height={31}
          className="h-[31px] w-auto"
        />
      </Link>
      <button
        type="button"
        aria-label="Close announcement"
        onClick={dismissBanner}
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-black/70 transition hover:bg-black/10 hover:text-black"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

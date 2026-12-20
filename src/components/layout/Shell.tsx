"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useUi } from "@/components/AppProviders";
import { CanvasBackground } from "./CanvasBackground";
import { Banner } from "./Banner";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Footer } from "./Footer";

/**
 * App shell: banner + fixed header + custom scroll container + mobile nav + footer.
 * `/watch/*` and `/party/*` render fullscreen without any chrome.
 */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const { bannerVisible, setScrolled } = useUi();
  const scrollRef = useRef<HTMLDivElement>(null);

  const fullscreen = pathname.startsWith("/watch") || pathname.startsWith("/party/");

  useEffect(() => {
    setScrolled(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [pathname, setScrolled]);

  if (fullscreen) {
    return <>{children}</>;
  }

  return (
    <div
      className="v3-root relative flex h-screen w-full flex-col overflow-hidden text-white"
      style={{ "--v3-banner": bannerVisible ? "44px" : "0px" } as CSSProperties}
    >
      <CanvasBackground />
      {bannerVisible ? <Banner /> : null}
      <Header />
      <div
        ref={scrollRef}
        data-testid="app-scroll"
        className="v3-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
        onScroll={(e) => {
          const top = (e.currentTarget as HTMLDivElement).scrollTop;
          setScrolled(top > 24);
        }}
      >
        <main className="min-h-full pb-24 md:pb-0">{children}</main>
        <Footer />
      </div>
      <MobileNav />
    </div>
  );
}

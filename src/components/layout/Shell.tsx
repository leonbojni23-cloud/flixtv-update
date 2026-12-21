"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useUi } from "@/components/AppProviders";
import { CanvasBackground } from "./CanvasBackground";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Footer } from "./Footer";

/**
 * App shell: banner + fixed header + custom scroll container + mobile nav + footer.
 * `/watch/*` and `/party/*` render fullscreen without any chrome.
 */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const { setScrolled } = useUi();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [progressVisible, setProgressVisible] = useState(false);
  const intervalRef = useRef<ReturnType<typeof window.setInterval> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const routePendingRef = useRef(false);
  const requestsRef = useRef(0);
  const previousPathRef = useRef(pathname);

  const startProgress = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setProgress((value) => Math.max(value, 8));
    setProgressVisible(true);
    if (intervalRef.current) return;
    intervalRef.current = window.setInterval(() => {
      setProgress((value) => value >= 90 ? value : Math.min(90, value + Math.max(1, (90 - value) * 0.12)));
    }, 100);
  }, []);

  const finishProgress = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setProgress(100);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setProgressVisible(false);
      setProgress(0);
      hideTimerRef.current = null;
    }, 180);
  }, []);

  const progressBar = progressVisible ? (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[1000] h-[3px]" role="progressbar" aria-label="Page loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
      <div className="h-full rounded-r-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,.8)]" style={{ width: progress + "%", transition: "width 120ms ease-out" }} />
    </div>
  ) : null;

  const fullscreen = pathname.startsWith("/watch") || pathname.startsWith("/party/");

  useEffect(() => {
    setScrolled(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
    previousPathRef.current = pathname;
    if (routePendingRef.current) {
      routePendingRef.current = false;
      if (requestsRef.current === 0) finishProgress();
    }
  }, [pathname, setScrolled, finishProgress]);

  useEffect(() => {
    const onRequestStart = () => {
      requestsRef.current += 1;
      startProgress();
    };
    const onRequestEnd = () => {
      requestsRef.current = Math.max(0, requestsRef.current - 1);
      if (requestsRef.current === 0 && !routePendingRef.current) finishProgress();
    };
    const onNavigationStart = () => {
      routePendingRef.current = true;
      startProgress();
    };
    const onPopState = () => {
      if (window.location.pathname !== previousPathRef.current) onNavigationStart();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download") || anchor.dataset.noLoading !== undefined) return;
      try {
        const target = new URL(anchor.href, window.location.href);
        if (target.origin !== window.location.origin || target.pathname === window.location.pathname || target.pathname.startsWith("/api/")) return;
        routePendingRef.current = true;
        startProgress();
      } catch {
        // Ignore invalid or non-navigation links.
      }
    };

    window.addEventListener("flxtv:loading-start", onRequestStart);
    window.addEventListener("flxtv:loading-end", onRequestEnd);
    window.addEventListener("flxtv:navigation-start", onNavigationStart);
    window.addEventListener("popstate", onPopState);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("flxtv:loading-start", onRequestStart);
      window.removeEventListener("flxtv:loading-end", onRequestEnd);
      window.removeEventListener("flxtv:navigation-start", onNavigationStart);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("click", onClick, true);
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [startProgress, finishProgress]);

  if (fullscreen) {
    return <>{progressBar}{children}</>;
  }

  return (
    <>
    {progressBar}
    <div
      className="v3-root relative flex h-screen w-full flex-col overflow-hidden text-white"
      style={{ "--v3-banner": "0px" } as CSSProperties}
    >
      <CanvasBackground />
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
    </>
  );
}

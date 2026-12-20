"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/format";

export interface PillItem {
  key: string;
  label?: string;
  href?: string;
  icon?: LucideIcon;
  iconOnly?: boolean;
  divider?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
  expanded?: boolean;
  hasPopup?: boolean;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

interface PillNavProps {
  items: PillItem[];
  variant: "top" | "mobile";
  className?: string;
}

/**
 * Glass pill navigation with a sliding white indicator ("v3-navpill").
 * The indicator follows hover on desktop and the active route on mobile.
 */
export function PillNav({ items, variant, className }: PillNavProps) {
  const pathname = usePathname() || "/";
  const containerRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [hovered, setHovered] = useState<string | null>(null);
  const [ind, setInd] = useState({ x: 0, y: 0, w: 0, h: 0, visible: false });

  const activeKey = useMemo(() => {
    const hit = items.find((it) => it.href && isActive(pathname, it.href));
    return hit?.key ?? null;
  }, [items, pathname]);

  const targetKey = variant === "top" ? hovered ?? activeKey : activeKey;
  const itemKey = items.map((it) => `${it.key}:${it.href || ""}`).join("|");

  const measure = useCallback(() => {
    const el = targetKey ? itemRefs.current[targetKey] : null;
    const cont = containerRef.current;
    if (!el || !cont) {
      setInd((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const r = el.getBoundingClientRect();
    const c = cont.getBoundingClientRect();
    setInd({
      x: r.left - c.left + cont.scrollLeft,
      y: r.top - c.top + cont.scrollTop,
      w: r.width,
      h: r.height,
      visible: true,
    });
  }, [targetKey]);

  useLayoutEffect(() => {
    measure();
  }, [measure, pathname, itemKey]);

  useLayoutEffect(() => {
    let alive = true;
    if (typeof document !== "undefined" && "fonts" in document) {
      (document as Document & { fonts: FontFaceSet }).fonts.ready.then(() => {
        if (alive) measure();
      });
    }
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(() => measure());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => {
      alive = false;
      window.removeEventListener("resize", onResize);
      ro.disconnect();
    };
  }, [measure]);

  // clear hover when the route changes
  useLayoutEffect(() => {
    setHovered(null);
  }, [pathname]);

  const indicator = (
    <span
      aria-hidden="true"
      data-testid={`nav-indicator-${variant}`}
      className={cn("v3-navpill pointer-events-none absolute left-0 top-0 z-0 rounded-full bg-white", !ind.visible && "opacity-0")}
      style={{
        transform: `translate3d(${ind.x}px, ${ind.y}px, 0)`,
        width: ind.w,
        height: ind.h,
        opacity: ind.visible ? 1 : 0,
      }}
    />
  );

  if (variant === "mobile") {
    return (
      <nav
        ref={containerRef as React.RefObject<HTMLElement>}
        aria-label="Main"
        style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}
        className={cn(
          "fixed inset-x-3 bottom-3 z-50 flex items-center justify-around rounded-full p-1.5 md:hidden",
          "border border-white/[0.09] bg-white/[0.06] shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150 bg-black/45",
          className
        )}
      >
        {indicator}
        {items.map((it) => {
          const active = activeKey === it.key;
          const Icon = it.icon;
          const inner = (
            <>
              {Icon ? <Icon className="h-[18px] w-[18px]" aria-hidden="true" /> : null}
              <span>{it.label}</span>
            </>
          );
          const cls = cn(
            "relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-medium transition-colors duration-300",
            active ? "text-black" : "text-white/70 hover:text-white"
          );
          if (it.href) {
            return (
              <Link
                key={it.key}
                href={it.href}
                data-pill={it.href}
                aria-current={active ? "page" : undefined}
                className={cls}
                ref={(node) => {
                  itemRefs.current[it.key] = node;
                }}
              >
                {inner}
              </Link>
            );
          }
          return (
            <button
              key={it.key}
              type="button"
              onClick={it.onClick}
              className={cls}
              ref={(node) => {
                itemRefs.current[it.key] = node;
              }}
            >
              {inner}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      ref={containerRef as React.RefObject<HTMLElement>}
      aria-label="Main"
      onPointerLeave={() => setHovered(null)}
      className={cn(
        "pointer-events-auto relative hidden items-center gap-1 rounded-full p-1.5 transition-colors duration-500 md:flex",
        "border border-white/[0.09] bg-white/[0.06] shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150",
        className
      )}
    >
      {indicator}
      {items.map((it) => {
        if (it.divider) {
          return <span key={it.key} aria-hidden="true" className="mx-1.5 h-5 w-px bg-white/15" />;
        }
        const Icon = it.icon;
        const highlighted = targetKey === it.key;
        const commonRef = (node: HTMLElement | null) => {
          itemRefs.current[it.key] = node;
        };
        if (it.iconOnly) {
          const cls = cn(
            "relative z-10 flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300",
            highlighted ? "text-black" : "text-white/80 hover:text-white"
          );
          if (it.href) {
            return (
              <Link
                key={it.key}
                href={it.href}
                aria-label={it.ariaLabel || it.label}
                data-pill={it.href}
                className={cls}
                ref={commonRef}
                onPointerEnter={() => setHovered(it.key)}
                onFocus={() => setHovered(it.key)}
                onBlur={() => setHovered(null)}
              >
                {Icon ? <Icon className="h-[18px] w-[18px]" aria-hidden="true" /> : null}
              </Link>
            );
          }
          return (
            <button
              key={it.key}
              type="button"
              aria-label={it.ariaLabel || it.label}
              aria-haspopup={it.hasPopup ? "menu" : undefined}
              aria-expanded={it.expanded}
              onClick={it.onClick}
              className={cls}
              ref={commonRef}
              onPointerEnter={() => setHovered(it.key)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(it.key)}
              onBlur={() => setHovered(null)}
            >
              {Icon ? <Icon className="h-[18px] w-[18px]" aria-hidden="true" /> : null}
            </button>
          );
        }
        return (
          <Link
            key={it.key}
            href={it.href || "/"}
            data-pill={it.href}
            aria-current={activeKey === it.key ? "page" : undefined}
            className={cn(
              "relative z-10 flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors duration-300",
              highlighted ? "text-black" : "text-white/75 hover:text-white"
            )}
            ref={commonRef}
            onPointerEnter={() => setHovered(it.key)}
            onFocus={() => setHovered(it.key)}
            onBlur={() => setHovered(null)}
          >
            {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

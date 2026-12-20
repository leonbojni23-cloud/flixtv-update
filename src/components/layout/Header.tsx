"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Clapperboard,
  House,
  Info,
  LogIn,
  MonitorPlay,
  PartyPopper,
  RefreshCw,
  Search,
  Settings,
  Tv,
  User,
} from "lucide-react";
import { PillNav, type PillItem } from "./PillNav";
import { useAuth, useLibrary, useUi } from "@/components/AppProviders";
import { cn } from "@/lib/format";

export function Header() {
  const pathname = usePathname() || "/";
  const { scrolled } = useUi();
  const { user, signOut } = useAuth();
  const { clearLibrary } = useLibrary();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const solid = scrolled || pathname !== "/";

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && !menuRef.current.contains(target)) {
        // ignore clicks on the settings toggle itself (it handles its own toggle)
        if ((target as HTMLElement).closest?.("[data-settings-toggle]")) return;
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const items = useMemo<PillItem[]>(
    () => [
      { key: "home", href: "/", label: "Home", icon: House },
      { key: "movies", href: "/browse/movies", label: "Movies", icon: Clapperboard },
      { key: "shows", href: "/browse/tv", label: "Shows", icon: Tv },
      { key: "library", href: "/library", label: "My List", icon: Bookmark },
      { key: "party", href: "/parties", label: "Watch Party", icon: PartyPopper },
      { key: "divider", divider: true },
      { key: "search", href: "/search", icon: Search, iconOnly: true, ariaLabel: "Search" },
      {
        key: "settings",
        icon: Settings,
        iconOnly: true,
        ariaLabel: "Settings",
        onClick: () => setMenuOpen((o) => !o),
        hasPopup: true,
        expanded: menuOpen,
      },
    ],
    [menuOpen]
  );

  const clearCaches = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      Object.keys(localStorage).forEach((k) => {
        if (!k.includes("auth") && !k.includes("user") && !k.includes("session")) localStorage.removeItem(k);
      });
      sessionStorage.clear();
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-[var(--v3-banner,0px)] z-50">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-32 bg-linear-to-b from-[#05060b]/95 via-[#05060b]/65 to-transparent transition-opacity duration-500",
          solid ? "opacity-100" : "opacity-0"
        )}
      />
      <div className="v3-gutter relative flex items-center justify-between gap-4 pt-4 md:pt-5">
        <div className="pointer-events-auto flex items-center gap-3">
          <Link aria-label="Home" className="flex items-center" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="BoredFlix"
              draggable={false}
              width={320}
              height={199}
              decoding="async"
              data-testid="brand-logo"
              className="block h-10.5 w-auto shrink-0 select-none md:h-12.5"
              src="/brand/logo.svg"
            />
          </Link>
        </div>

        <PillNav items={items} variant="top" />

        <div className="flex items-center gap-2 md:hidden">
          <Link
            aria-label="Search"
            href="/search"
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.06] text-white shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
          <div className="relative z-20 pointer-events-auto">
            <button
              type="button"
              data-settings-toggle
              aria-label="Settings"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.06] text-white shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150 transition",
                menuOpen && "bg-white text-black"
              )}
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label="Settings menu"
            data-testid="header-menu"
            className="v3-pop pointer-events-auto absolute right-4 top-[calc(100%+2px)] z-[70] w-64 rounded-2xl border border-white/10 bg-[#0b0e15]/95 p-2 text-sm shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl md:right-14"
          >
            <div className="mb-1 rounded-xl bg-white/[0.05] px-3 py-2.5">
              {user ? (
                <>
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                    <User className="h-3.5 w-3.5 text-amber-300" /> {user.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-white/50">{user.email}</p>
                </>
              ) : (
                <Link href="/settings" className="flex items-center gap-2 text-[13px] font-medium text-white/85 hover:text-white">
                  <LogIn className="h-3.5 w-3.5 text-amber-300" /> Sign in to sync your list
                </Link>
              )}
            </div>
            <MenuLink href="/settings" icon={Settings} label="Settings" onClick={() => setMenuOpen(false)} />
            <MenuLink href="/library" icon={Bookmark} label="My List" onClick={() => setMenuOpen(false)} />
            <MenuLink href="/parties" icon={PartyPopper} label="Watch Party" onClick={() => setMenuOpen(false)} />
            <MenuLink href="/about" icon={Info} label="About" onClick={() => setMenuOpen(false)} />
            <div className="my-1.5 h-px bg-white/10" />
            {user ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  signOut();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-white/75 transition hover:bg-white/10 hover:text-white"
              >
                <LogIn className="h-4 w-4" /> Sign out
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={clearCaches}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" /> Clear caches &amp; reload
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                if (typeof window !== "undefined" && window.confirm("Clear your local library (My List, continue watching, history)?")) {
                  clearLibrary();
                }
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <MonitorPlay className="h-4 w-4" /> Reset local library
            </button>
            <p className="px-3 pb-1 pt-2 text-[10px] uppercase tracking-widest text-white/35">BoredFlix clone · v1.0.0</p>
          </div>
        ) : null}
      </div>
    </header>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClick,
}: {
  href: string;
  icon: typeof Settings;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-white/75 transition hover:bg-white/10 hover:text-white"
    >
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}

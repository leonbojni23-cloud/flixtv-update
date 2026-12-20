"use client";

import { Bookmark, Clapperboard, House, MonitorPlay, Tv } from "lucide-react";
import { PillNav, type PillItem } from "./PillNav";

const MOBILE_ITEMS: PillItem[] = [
  { key: "home", href: "/", label: "Home", icon: House },
  { key: "movies", href: "/browse/movies", label: "Movies", icon: Clapperboard },
  { key: "shows", href: "/browse/tv", label: "Shows", icon: Tv },
  { key: "library", href: "/library", label: "My List", icon: Bookmark },
  { key: "lines", href: "/lines", label: "Free IPTV", icon: MonitorPlay },
];

/** Mobile bottom navigation bar (glass pill, 5 items). */
export function MobileNav() {
  return <PillNav items={MOBILE_ITEMS} variant="mobile" />;
}

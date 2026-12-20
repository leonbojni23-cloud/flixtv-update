import type { MetadataRoute } from "next";
import { PROVIDERS, SITE_URL } from "@/lib/constants";
import { getAllDetailPaths } from "@/lib/data";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL || SITE_URL).replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
    { path: "/", priority: 1.0, changeFrequency: "daily" },
    { path: "/browse/movies", priority: 0.9, changeFrequency: "daily" },
    { path: "/browse/tv", priority: 0.9, changeFrequency: "daily" },
    { path: "/browse/anime", priority: 0.8, changeFrequency: "daily" },
    { path: "/search", priority: 0.5, changeFrequency: "weekly" },
    { path: "/parties", priority: 0.7, changeFrequency: "weekly" },
    { path: "/lines", priority: 0.6, changeFrequency: "monthly" },
    { path: "/library", priority: 0.4, changeFrequency: "weekly" },
    { path: "/settings", priority: 0.3, changeFrequency: "monthly" },
    { path: "/about", priority: 0.4, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.4, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  ];

  const providerRoutes: MetadataRoute.Sitemap = PROVIDERS.map((p) => ({
    url: `${BASE}/browse/provider/${p.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.75,
  }));

  const detailRoutes: MetadataRoute.Sitemap = getAllDetailPaths().map((d) => ({
    url: `${BASE}/${d.type}/${d.id}/${d.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    ...staticRoutes.map((r) => ({
      url: `${BASE}${r.path === "/" ? "" : r.path}` || BASE,
      lastModified: now,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    ...providerRoutes,
    ...detailRoutes,
  ];
}

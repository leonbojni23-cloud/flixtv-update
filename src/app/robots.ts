import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL || SITE_URL).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/watch/", "/party/"],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}

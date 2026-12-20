"use client";

import Link from "next/link";
import { initials, tmdbImage } from "@/lib/format";
import { PROVIDERS } from "@/lib/constants";
import { Row } from "@/components/ui/Row";
import type { Provider } from "@/lib/types";

/** Service tiles use one fixed 80px geometry and the same canonical logo source on every device. */
export function ProviderRow({ providers }: { providers: Provider[] }) {
  return (
    <Row title="Browse by service" testId="row-providers" scrollerClassName="gap-3 md:gap-4">
      {providers.map((provider) => {
        const fallbackProvider = PROVIDERS.find((candidate) =>
          (provider.provider_id != null && candidate.provider_id === provider.provider_id) ||
          candidate.slug === provider.slug
        );

        // Prefer the curated provider artwork so the logo asset does not vary with
        // regional TMDB responses or cached provider metadata between clients.
        const logo = tmdbImage(fallbackProvider?.logo_path || provider.logo_path, "w185");
        const fallbackLogo = tmdbImage(provider.logo_path, "w185");
        const initialLogo = logo || fallbackLogo;

        return (
          <Link
            key={provider.provider_id ?? provider.slug}
            href={`/browse/provider/${provider.slug}`}
            data-testid={`provider-${provider.slug}`}
            className="group/p flex shrink-0 flex-col items-center gap-2"
            style={{ width: 80, minWidth: 80, flex: "0 0 80px" }}
          >
            <span
              className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.2)] transition duration-300 group-hover/p:-translate-y-1 group-hover/p:scale-105"
              style={{
                width: 80,
                height: 80,
                minWidth: 80,
                minHeight: 80,
                flex: "0 0 80px",
                background: `linear-gradient(145deg, ${provider.color}35, rgba(255,255,255,0.055))`,
              }}
            >
              {initialLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={provider.name}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 z-10 h-full w-full rounded-[19px] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.16)]"
                  style={{
                    width: "100%",
                    height: "100%",
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    borderRadius: 19,
                    boxSizing: "border-box",
                  }}
                  src={initialLogo}
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (fallbackLogo && image.dataset.fallbackApplied !== "true" && image.src !== fallbackLogo) {
                      image.dataset.fallbackApplied = "true";
                      image.src = fallbackLogo;
                      return;
                    }
                    image.style.display = "none";
                    const fallback = image.parentElement?.querySelector<HTMLElement>(".provider-logo-initials");
                    if (fallback) fallback.hidden = false;
                  }}
                />
              ) : null}
              <span
                className="provider-logo-initials absolute inset-0 flex items-center justify-center text-lg font-extrabold tracking-tight text-white/80"
                hidden={Boolean(initialLogo)}
              >
                {initials(provider.name)}
              </span>
            </span>
            <span
              className="truncate text-center text-[11px] font-medium text-white/70 group-hover/p:text-white"
              style={{ width: 80, maxWidth: 80 }}
            >
              {provider.name}
            </span>
          </Link>
        );
      })}
    </Row>
  );
}

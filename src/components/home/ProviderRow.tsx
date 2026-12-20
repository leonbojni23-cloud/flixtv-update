"use client";

import Link from "next/link";
import { initials, tmdbImage } from "@/lib/format";
import { PROVIDERS } from "@/lib/constants";
import { Row } from "@/components/ui/Row";
import type { Provider } from "@/lib/types";

/** Browse by Service tiles, matched to the original FLIXTV service-row design. */
export function ProviderRow({ providers }: { providers: Provider[] }) {
  return (
    <Row
      title="Browse by service"
      testId="row-providers"
      className="v3-service-section"
      scrollerClassName="v3-service-row"
    >
      {providers.map((provider) => {
        const fallbackProvider = PROVIDERS.find((candidate) =>
          (provider.provider_id != null && candidate.provider_id === provider.provider_id) ||
          candidate.slug === provider.slug
        );
        const logo = tmdbImage(provider.logo_path, "w185");
        const fallbackLogo = tmdbImage(fallbackProvider?.logo_path, "w185");
        const initialLogo = logo || fallbackLogo;

        return (
          <Link
            key={provider.provider_id ?? provider.slug}
            href={`/browse/provider/${provider.slug}`}
            data-testid={`provider-${provider.slug}`}
            className="service-card"
          >
            <span className="service-logo-tile">
              {initialLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={provider.name}
                  loading="lazy"
                  decoding="async"
                  src={initialLogo}
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (fallbackLogo && image.dataset.fallbackApplied !== "true" && image.src !== fallbackLogo) {
                      image.dataset.fallbackApplied = "true";
                      image.src = fallbackLogo;
                      return;
                    }
                    image.style.display = "none";
                    const fallback = image.parentElement?.querySelector<HTMLElement>(".service-logo-fallback");
                    if (fallback) fallback.hidden = false;
                  }}
                />
              ) : null}
              <span className="service-logo-fallback" hidden={Boolean(initialLogo)}>
                {initials(provider.name)}
              </span>
            </span>
            <span className="service-card-label">{provider.name}</span>
          </Link>
        );
      })}
    </Row>
  );
}

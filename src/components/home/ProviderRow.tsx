"use client";

import Link from "next/link";
import { initials, tmdbImage } from "@/lib/format";
import { Row } from "@/components/ui/Row";
import type { Provider } from "@/lib/types";

/** Full Albania-region service list, with a consistent tile when TMDB has no logo. */
export function ProviderRow({ providers }: { providers: Provider[] }) {
  return (
    <Row title="Browse by service" testId="row-providers" scrollerClassName="gap-3 md:gap-4">
      {providers.map((provider) => {
        const logo = tmdbImage(provider.logo_path, "w185");
        return (
          <Link
            key={provider.provider_id ?? provider.slug}
            href={`/browse/provider/${provider.slug}`}
            data-testid={`provider-${provider.slug}`}
            className="group/p flex w-[72px] shrink-0 flex-col items-center gap-2 md:w-[80px]"
          >
            <span
              className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[20px] border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.2)] transition duration-300 group-hover/p:-translate-y-1 group-hover/p:scale-105"
              style={{ background: `linear-gradient(145deg, ${provider.color}35, rgba(255,255,255,0.055))` }}
            >
              <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold tracking-tight text-white/80">
                {initials(provider.name)}
              </span>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={provider.name}
                  loading="lazy"
                  decoding="async"
                  className="relative z-10 h-[52px] w-[52px] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.16)]"
                  src={logo}
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              ) : null}
            </span>
            <span className="w-full truncate text-center text-[11px] font-medium text-white/70 group-hover/p:text-white">
              {provider.name}
            </span>
          </Link>
        );
      })}
    </Row>
  );
}

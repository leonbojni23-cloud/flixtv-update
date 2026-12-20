import Link from "next/link";
import { PROVIDERS } from "@/lib/constants";
import { tmdbImage } from "@/lib/format";
import { Row } from "@/components/ui/Row";

/** "Browse by service" — square provider tiles linking to provider browse pages. */
export function ProviderRow() {
  return (
    <Row title="Browse by service" testId="row-providers" scrollerClassName="gap-4 md:gap-6">
      {PROVIDERS.map((p) => (
        <Link
          key={p.slug}
          href={`/browse/provider/${p.slug}`}
          data-testid={`provider-${p.slug}`}
          className="group/p flex w-[84px] shrink-0 flex-col items-center gap-2 md:w-[104px]"
        >
          <span className="relative block aspect-square w-full overflow-hidden rounded-[22px] shadow-xl shadow-black/40 ring-1 ring-white/10 transition duration-300 group-hover/p:-translate-y-1 group-hover/p:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              src={tmdbImage(p.logo_path, "w154") || ""}
            />
          </span>
          <span className="w-full truncate text-center text-xs font-medium text-white/70 group-hover/p:text-white">
            {p.name}
          </span>
        </Link>
      ))}
    </Row>
  );
}

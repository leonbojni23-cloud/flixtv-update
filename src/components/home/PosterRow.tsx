import Link from "next/link";
import type { CatalogItem } from "@/lib/types";
import { Row } from "@/components/ui/Row";
import { PosterCard } from "@/components/ui/PosterCard";

/** Standard poster row (optional "see all" link in the heading). */
export function PosterRow({
  title,
  href,
  items,
  testId,
  limit = 20,
}: {
  title: string;
  href?: string;
  items: CatalogItem[];
  testId?: string;
  limit?: number;
}) {
  if (!items.length) return null;
  return (
    <Row title={title} href={href} testId={testId}>
      {items.slice(0, limit).map((item) => (
        <div key={`${item.media_type}-${item.id}`} className="w-[136px] shrink-0 md:w-[178px] xl:w-[196px]">
          <PosterCard item={item} />
        </div>
      ))}
    </Row>
  );
}

/** Inline "see all" tile appended after a poster row (used sparingly). */
export function SeeAllTile({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="v3-glass flex aspect-[2/3] w-[136px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white md:w-[178px] xl:w-[196px]"
    >
      {label}
    </Link>
  );
}

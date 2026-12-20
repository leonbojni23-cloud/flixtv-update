import type { CatalogItem } from "@/lib/types";
import { Row } from "@/components/ui/Row";
import { PosterCard } from "@/components/ui/PosterCard";

/** "Top 10 today" ranked row with the outlined giant numerals. */
export function TopTenRow({ items }: { items: CatalogItem[] }) {
  return (
    <Row title="Top 10 today" testId="row-top10" scrollerClassName="gap-2 md:gap-4">
      {items.map((item, i) => (
        <div key={`${item.media_type}-${item.id}`} className="flex shrink-0 items-end">
          <span aria-hidden="true" className="v3-rank -mr-2 md:-mr-3">
            {i + 1}
          </span>
          <div className="w-[132px] md:w-[196px]">
            <PosterCard item={item} priority={i < 4} />
          </div>
        </div>
      ))}
    </Row>
  );
}

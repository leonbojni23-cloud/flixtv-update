import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailView } from "@/components/detail/DetailView";
import { JsonLd } from "@/components/ui/JsonLd";
import { getDetail, getSimilar } from "@/lib/data";
import { detailJsonLd, detailMetadata } from "@/lib/seo";

interface PageProps {
  params: Promise<{ id: string; slug: string }>;
}

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const num = parseId(id);
  const detail = num ? getDetail("movie", num) : null;
  if (!detail) return { title: { absolute: "Movie Not Found | BoredFlix" } };
  return detailMetadata(detail);
}

export default async function MovieDetailPage({ params }: PageProps) {
  const { id } = await params;
  const num = parseId(id);
  if (!num) notFound();
  const detail = getDetail("movie", num);
  if (!detail) notFound();
  const similar = getSimilar("movie", num, 20);

  return (
    <>
      <JsonLd data={detailJsonLd(detail)} />
      <DetailView detail={detail} similar={similar} />
    </>
  );
}

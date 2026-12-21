import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailView } from "@/components/detail/DetailView";
import { JsonLd } from "@/components/ui/JsonLd";
import { getSimilarItems, getTitleDetail } from "@/lib/tmdb";
import { detailJsonLd, detailMetadata } from "@/lib/seo";

interface PageProps {
  params: Promise<{ id: string; slug: string }>;
}

function parseId(raw: string): number | null {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseId(id);
  const detail = numericId ? await getTitleDetail("movie", numericId) : null;
  if (!detail) return { title: { absolute: "Movie Not Found | FLIXTV" } };
  return detailMetadata(detail);
}

export default async function MovieDetailPage({ params }: PageProps) {
  const { id } = await params;
  const numericId = parseId(id);
  if (!numericId) notFound();
  const [detail, similar] = await Promise.all([
    getTitleDetail("movie", numericId),
    getSimilarItems("movie", numericId, 20),
  ]);
  if (!detail) notFound();
  return (
    <>
      <JsonLd data={detailJsonLd(detail)} />
      <DetailView detail={detail} similar={similar} />
    </>
  );
}

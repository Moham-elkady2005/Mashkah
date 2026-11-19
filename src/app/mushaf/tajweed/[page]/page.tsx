import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MushafViewer } from '@/components/mushaf/mushaf-viewer';
import {
  MUSHAF_PAGE_COUNT,
  getJuzStartPages,
  getMushafPageMeta,
  getMushafPageMetadata,
  getSurahStartPages,
  isMushafPage,
} from '@/lib/mushaf';

type TajweedMushafPageProps = {
  params: Promise<{ page: string }>;
};

export function generateStaticParams() {
  return Array.from({ length: MUSHAF_PAGE_COUNT }, (_, index) => ({
    page: String(index + 1),
  }));
}

function parsePage(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const page = Number(raw);
  return isMushafPage(page) ? page : null;
}

export async function generateMetadata({
  params,
}: TajweedMushafPageProps): Promise<Metadata> {
  const { page: rawPage } = await params;
  const page = parsePage(rawPage);

  if (!page) notFound();

  const metadata = getMushafPageMetadata(page, 'tajweed');
  if (!metadata) notFound();

  return metadata;
}

export default async function TajweedMushafPage({ params }: TajweedMushafPageProps) {
  const { page: rawPage } = await params;
  const page = parsePage(rawPage);

  if (!page) notFound();

  const meta = getMushafPageMeta(page);
  if (!meta) notFound();

  return (
    <MushafViewer
      page={page}
      totalPages={MUSHAF_PAGE_COUNT}
      variant="tajweed"
      meta={meta}
      surahStarts={getSurahStartPages()}
      juzStarts={getJuzStartPages()}
    />
  );
}

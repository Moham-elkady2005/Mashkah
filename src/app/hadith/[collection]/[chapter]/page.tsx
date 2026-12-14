import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon, ArrowRightIcon } from '@/components/icons';
import { HadithChapterList } from '@/components/hadith/hadith-chapter-list';
import { HadithSearch } from '@/components/hadith/hadith-search';
import {
  getChapterHadiths,
  getChapterNeighbours,
  getHadithChapter,
  getHadithChapters,
  getHadithCollection,
  getHadithCollections,
} from '@/lib/hadith';
import { toArabicDigits } from '@/lib/quran';

type ChapterPageProps = {
  params: Promise<{ collection: string; chapter: string }>;
};

export function generateStaticParams() {
  return getHadithCollections().flatMap((collection) =>
    getHadithChapters(collection.id).map((chapter) => ({
      collection: collection.id,
      chapter: String(chapter.number),
    })),
  );
}

export async function generateMetadata(props: ChapterPageProps): Promise<Metadata> {
  const { collection: id, chapter: rawChapter } = await props.params;
  const collection = getHadithCollection(id);
  const chapter = getHadithChapter(id, Number(rawChapter));

  if (!collection || !chapter) notFound();

  return {
    title: `${chapter.title} — ${collection.title}`,
    description: `اقرأ ${chapter.title} من ${collection.title} (${toArabicDigits(
      getChapterHadiths(id, chapter.number).length,
    )} حديثًا) مع إمكانية النسخ والمشاركة.`,
    alternates: { canonical: `/hadith/${collection.id}/${chapter.number}` },
  };
}

export default async function HadithChapterPage(props: ChapterPageProps) {
  const { collection: id, chapter: rawChapter } = await props.params;
  const collection = getHadithCollection(id);
  const chapterNumber = Number(rawChapter);
  const chapter = Number.isInteger(chapterNumber)
    ? getHadithChapter(id, chapterNumber)
    : undefined;

  if (!collection || !chapter) notFound();

  const hadiths = getChapterHadiths(id, chapter.number);
  const { previous, next } = getChapterNeighbours(id, chapter.number);

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <nav className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted" aria-label="مسار التنقل">
        <Link href="/hadith" className="transition-colors hover:text-primary">
          الأحاديث
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/hadith/${collection.id}`} className="transition-colors hover:text-primary">
          {collection.title}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-foreground/70">{chapter.title}</span>
      </nav>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip">{collection.title}</span>
          <h1 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">
            {chapter.title}
          </h1>
          <p className="mt-2 text-xs text-muted">
            {toArabicDigits(hadiths.length)} حديثًا ·{' '}
            {chapter.number === 0 ? 'المقدمة' : `الباب ${toArabicDigits(chapter.number)}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {previous ? (
            <Link
              href={`/hadith/${collection.id}/${previous.number}`}
              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-2 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
            >
              <ArrowRightIcon size={12} />
              السابق
            </Link>
          ) : null}
          {next ? (
            <Link
              href={`/hadith/${collection.id}/${next.number}`}
              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-2 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
            >
              التالي
              <ArrowLeftIcon size={12} />
            </Link>
          ) : null}
        </div>
      </div>

      <HadithSearch
        collectionId={collection.id}
        placeholder={`ابحث داخل ${collection.title}…`}
      />

      <HadithChapterList hadiths={hadiths} collectionTitle={collection.title} />

      <div className="mt-8 flex items-center justify-between border-t border-border/70 pt-4 text-[11px]">
        {previous ? (
          <Link
            href={`/hadith/${collection.id}/${previous.number}`}
            className="text-muted transition-colors hover:text-primary"
          >
            ← {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/hadith/${collection.id}/${next.number}`}
            className="text-muted transition-colors hover:text-primary"
          >
            {next.title} →
          </Link>
        ) : null}
      </div>
    </section>
  );
}

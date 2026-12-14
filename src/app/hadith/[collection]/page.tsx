import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon, ArrowRightIcon, ScrollIcon } from '@/components/icons';
import { HadithSearch } from '@/components/hadith/hadith-search';
import {
  getChapterHadiths,
  getHadithChapters,
  getHadithCollection,
  getHadithCollections,
} from '@/lib/hadith';
import { toArabicDigits } from '@/lib/quran';

type CollectionPageProps = {
  params: Promise<{ collection: string }>;
};

export function generateStaticParams() {
  return getHadithCollections().map((collection) => ({ collection: collection.id }));
}

export async function generateMetadata(props: CollectionPageProps): Promise<Metadata> {
  const { collection: id } = await props.params;
  const collection = getHadithCollection(id);

  if (!collection) notFound();

  return {
    title: collection.title,
    description: `${collection.description} — ${toArabicDigits(collection.hadithCount)} حديثًا في ${toArabicDigits(collection.chapterCount)} بابًا.`,
    alternates: { canonical: `/hadith/${collection.id}` },
  };
}

export default async function HadithCollectionPage(props: CollectionPageProps) {
  const { collection: id } = await props.params;
  const collection = getHadithCollection(id);

  if (!collection) notFound();

  const chapters = getHadithChapters(id);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <Link
        href="/hadith"
        className="inline-flex items-center gap-1.5 text-[11px] text-muted transition-colors hover:text-primary"
      >
        <ArrowRightIcon size={13} />
        كل المكتبات
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip">{collection.author}</span>
          <h1 className="mt-4 font-display text-4xl font-semibold">{collection.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{collection.description}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface px-4 py-3 text-center">
          <p className="font-display text-2xl font-semibold text-primary">
            {toArabicDigits(collection.hadithCount)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted">حديثًا</p>
        </div>
      </div>

      <HadithSearch
        collectionId={collection.id}
        placeholder={`ابحث داخل ${collection.title}…`}
      />

      <div className="mt-8 flex items-center gap-2 text-primary">
        <ScrollIcon size={17} />
        <h2 className="font-display text-lg font-semibold">الأبواب</h2>
      </div>

      <ul className="mt-4 space-y-2">
        {chapters.map((chapter) => {
          const count = getChapterHadiths(collection.id, chapter.number).length;

          return (
            <li key={chapter.id}>
              <Link
                href={`/hadith/${collection.id}/${chapter.number}`}
                className="group flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 transition-all duration-200 hover:border-accent/40 hover:shadow-soft"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-[11px] font-semibold text-primary">
                  {toArabicDigits(chapter.number)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{chapter.title}</span>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    {toArabicDigits(count)} حديثًا
                  </span>
                </span>
                <ArrowLeftIcon
                  size={15}
                  className="text-muted transition-colors group-hover:text-primary"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-[10px] leading-6 text-muted">
        تُعرض الأحاديث بنصّها العربي كما وردت في المصدر. راجع تخريج الحديث عند الاعتماد
        عليه في حكم شرعي.
      </p>
    </section>
  );
}

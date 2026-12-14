import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeftIcon, ScrollIcon, SparkleIcon } from '@/components/icons';
import { HadithSearch } from '@/components/hadith/hadith-search';
import { getDailyHadith, getHadithCollections } from '@/lib/hadith';
import { toArabicDigits } from '@/lib/quran';

export const metadata: Metadata = {
  title: 'الأحاديث النبوية',
  description:
    'مكتبة أحاديث محلية تشمل رياض الصالحين والأربعين النووية والأربعين القدسية، مع بحث عربي سريع وقراءة مريحة دون إعلانات أو حسابات.',
  alternates: { canonical: '/hadith' },
};

export default async function HadithPage() {
  const collections = getHadithCollections();
  const daily = await getDailyHadith();

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">مكتبة الحديث</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">الأحاديث النبوية</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        ثلاث مكتبات مختارة بين يديك: رياض الصالحين، والأربعون النووية، والأربعون القدسية.
        النصوص محفوظة داخل الموقع، فتعمل القراءة والبحث دون اتصال بعد أول زيارة.
      </p>

      <HadithSearch />

      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        {collections.map((collection) => (
          <Link
            key={collection.id}
            href={`/hadith/${collection.id}`}
            className="group flex flex-col rounded-2xl border border-border bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <ScrollIcon size={19} />
            </span>
            <h2 className="mt-4 font-display text-lg font-semibold">{collection.title}</h2>
            <p className="mt-1 text-[10px] text-muted">{collection.author}</p>
            <p className="mt-2 flex-1 text-xs leading-6 text-muted">{collection.description}</p>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
              <span className="text-[10px] text-muted">
                {toArabicDigits(collection.hadithCount)} حديثًا ·{' '}
                {toArabicDigits(collection.chapterCount)} بابًا
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                افتح
                <ArrowLeftIcon size={12} />
              </span>
            </div>
          </Link>
        ))}
      </div>

      {daily ? (
        <div className="surface-card relative mt-10 overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent/[0.08] to-transparent" />
          <div className="relative flex items-center gap-2 text-primary">
            <SparkleIcon size={17} />
            <p className="text-[10px] uppercase tracking-[0.24em]">حديث اليوم</p>
          </div>
          <p className="relative mt-4 line-clamp-5 text-[15px] leading-9 text-foreground/95">
            {daily.hadith.text}
          </p>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] text-muted">
              {daily.collection.title} · حديث {toArabicDigits(daily.hadith.number)}
            </p>
            <Link
              href={`/hadith/${daily.hadith.collection}/${daily.hadith.chapter}#hadith-${daily.hadith.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-accent"
            >
              اقرأ الحديث كاملًا
              <ArrowLeftIcon size={13} />
            </Link>
          </div>
        </div>
      ) : null}

      <p className="mt-10 text-[10px] leading-6 text-muted">
        المصادر: رياض الصالحين من مشروع hadith-json، والأربعون النووية والقدسية من
        hadith-api. النصوص كما وردت في المصدر دون تعديل، والبحث يتجاوز التشكيل تلقائيًا.
      </p>
    </section>
  );
}

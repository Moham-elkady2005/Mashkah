import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SearchFilters } from '@/components/search/search-filters';
import { SearchForm } from '@/components/search/search-form';
import { SearchResults } from '@/components/search/search-results';
import { searchQuran } from '@/lib/search';
import type { SearchMatchMode, SearchMode } from '@/lib/search-types';
import { toLatinDigits } from '@/lib/quran';

const PAGE_SIZE = 20;

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseMode(value: string | undefined): SearchMode {
  return value === 'surah' || value === 'ayah' ? value : 'all';
}

function parseMatchMode(value: string | undefined): SearchMatchMode {
  return value === 'exact' || value === 'partial' || value === 'phrase'
    ? value
    : 'auto';
}

function parsePage(value: string | undefined): number {
  const digits = toLatinDigits(value ?? '').replace(/[^\d]/g, '');
  const page = Number(digits);
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const query = (firstParam(params.q) ?? '').trim().slice(0, 80);
  const title = query ? `البحث عن «${query}»` : 'البحث في القرآن الكريم';
  const description = query
    ? `نتائج البحث عن «${query}» في القرآن الكريم — بالكلمة أو العبارة أو اسم السورة أو رقم الآية، مع روابط مباشرة إلى المصحف العادي والملون.`
    : 'ابحث في القرآن الكريم كاملًا بالكلمة أو العبارة أو اسم السورة أو رقم الآية. بحث عربي يتجاوز التشكيل واختلافات الحروف، مع فتح النتيجة في المصحف العادي أو الملون.';

  return {
    title,
    description,
    alternates: { canonical: '/search' },
    // Search result URLs are useful to people but should not compete with the
    // canonical surah/mushaf pages in search engines.
    robots: query ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} | مشكاة`,
      description,
      url: '/search',
      siteName: 'مشكاة',
      locale: 'ar_AR',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense fallback={<SearchPageFallback />}>
      <SearchPageContent searchParams={searchParams} />
    </Suspense>
  );
}

function SearchPageFallback() {
  return (
    <section className="pattern-bg border-b border-border/60" aria-busy="true">
      <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-12 sm:px-6 sm:pb-10 sm:pt-16">
        <div className="text-center">
          <span className="chip !border-accent/30 !bg-accent/5 !text-accent">
            البحث الشامل
          </span>
          <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl">
            ابحث في القرآن الكريم
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            كلمة، عبارة، اسم سورة، أو رقم آية — كل شيء في مكان واحد.
          </p>
        </div>
        <div className="mx-auto mt-8 h-16 max-w-3xl animate-pulse rounded-2xl bg-foreground/[0.06] sm:h-[4.5rem]" />
      </div>
    </section>
  );
}

async function SearchPageContent({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = (firstParam(params.q) ?? '').trim().slice(0, 120);
  const mode = parseMode(firstParam(params.mode));
  const matchMode = parseMatchMode(firstParam(params.match));
  const page = parsePage(firstParam(params.page));

  const response = searchQuran(query, {
    mode,
    matchMode,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });

  return (
    <>
      <section className="pattern-bg border-b border-border/60">
        <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-12 sm:px-6 sm:pb-10 sm:pt-16">
          <div className="text-center">
            <span className="chip !border-accent/30 !bg-accent/5 !text-accent">
              البحث الشامل
            </span>
            <h1 className="mt-4 text-balance font-display text-3xl leading-tight sm:text-4xl">
              ابحث في القرآن الكريم
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">
              كلمة، عبارة، اسم سورة، أو رقم آية — كل شيء في مكان واحد، مع فتح
              النتيجة في المصحف العادي أو المصحف الملون كما تختار.
            </p>
          </div>

          <div className="mt-8">
            <SearchForm
              initialQuery={query}
              mode={mode}
              matchMode={matchMode}
            />
            <SearchFilters query={query} mode={mode} matchMode={matchMode} />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-4xl px-4 pb-20 sm:px-6">
        <div aria-live="polite">
          <SearchResults response={response} />
        </div>
      </div>
    </>
  );
}

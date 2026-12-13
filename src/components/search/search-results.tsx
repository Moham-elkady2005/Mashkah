import Link from 'next/link';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  PaletteIcon,
  SearchIcon,
} from '@/components/icons';
import { AyahStar } from '@/components/ornaments';
import { toArabicDigits } from '@/lib/quran';
import { mushafPagePath } from '@/lib/mushaf-pages';
import {
  matchTypeLabel,
  resultPath,
  searchHref,
  type AyahSearchResult,
  type SearchResponse,
  type SurahSearchResult,
} from '@/lib/search-types';
import { HighlightedAyah } from './highlighted-ayah';

export function SearchResults({ response }: { response: SearchResponse }) {
  const { query, results, total } = response;

  if (!query) return <SearchLanding />;

  if (total === 0) {
    return (
      <div className="surface-card mx-auto mt-10 flex max-w-2xl flex-col items-center gap-4 px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/8 text-primary">
          <SearchIcon size={24} />
        </span>
        <h2 className="font-display text-2xl">لا توجد نتائج مطابقة</h2>
        <p className="max-w-md text-sm leading-7 text-muted">
          جرّب البحث بدون تشكيل، أو بكلمة واحدة من الآية، أو باسم السورة. يمكنك
          أيضًا الانتقال مباشرة بكتابة رقم السورة والآية مثل «٢:٢٥٥».
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {['الصبر', 'الرحمن', 'سورة الكهف', '2:255'].map((example) => (
            <Link
              key={example}
              href={searchHref({ query: example })}
              className="chip transition-colors hover:border-accent/50 hover:text-foreground"
            >
              {example}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="mt-10" aria-labelledby="search-results-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="search-results-heading" className="font-display text-2xl sm:text-3xl">
            نتائج البحث
          </h2>
          <p className="mt-1 text-sm text-muted">
            عن «{query}» — {toArabicDigits(total)} نتيجة
            {response.reference
              ? `، منها انتقال مباشر إلى سورة ${response.reference.surahName} الآية ${toArabicDigits(
                  response.reference.ayah,
                )}`
              : ''}
          </p>
        </div>
        <span className="chip">
          {response.matchMode === 'auto'
            ? 'مطابقة تلقائية'
            : response.matchMode === 'exact'
              ? 'كلمة كاملة'
              : response.matchMode === 'partial'
                ? 'جزء من كلمة'
                : 'عبارة متتالية'}
        </span>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        {results.map((result) =>
          result.type === 'surah' ? (
            <SurahResultCard key={`surah-${result.number}`} result={result} />
          ) : (
            <AyahResultCard
              key={`ayah-${result.surahNumber}-${result.ayahNumber}`}
              result={result}
            />
          ),
        )}
      </div>

      <SearchPagination response={response} />
    </section>
  );
}

function SurahResultCard({ result }: { result: SurahSearchResult }) {
  return (
    <article className="group rounded-2xl border border-border bg-surface p-5 transition-all duration-200 hover:border-accent/45 hover:shadow-lift sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Link
          href={resultPath(result)}
          className="flex min-w-0 flex-1 items-center gap-4"
        >
          <AyahStar
            value={result.number}
            muted
            className="size-12 shrink-0 text-primary transition-colors group-hover:text-accent"
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-xl font-semibold text-foreground">
                سورة {result.name}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-muted/70">
                {result.englishName}
              </span>
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>{toArabicDigits(result.numberOfAyahs)} آية</span>
              <span className="size-1 rounded-full bg-accent/50" />
              <span>{result.englishNameTranslation}</span>
              <span className="size-1 rounded-full bg-accent/50" />
              <span>تبدأ في صفحة {toArabicDigits(result.page)}</span>
            </span>
          </span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Link href={resultPath(result)} className="btn btn-outline !px-3.5 !py-2 text-xs">
            <BookOpenIcon size={15} />
            قراءة
          </Link>
          <MushafLinks page={result.page} />
        </div>
      </div>
    </article>
  );
}

function AyahResultCard({ result }: { result: AyahSearchResult }) {
  const isReference = result.matchType === 'reference';

  return (
    <article
      id={`ayah-${result.surahNumber}-${result.ayahNumber}`}
      className={`rounded-2xl border bg-surface p-5 transition-shadow sm:p-6 ${
        isReference
          ? 'border-accent/50 shadow-[0_0_0_1px_var(--accent-soft)]'
          : 'border-border hover:shadow-lift'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Link
            href={`/surah/${result.surahNumber}`}
            className="font-medium text-primary transition-colors hover:text-accent"
          >
            سورة {result.surahName}
          </Link>
          <span className="size-1 rounded-full bg-accent/50" />
          <span>الآية {toArabicDigits(result.ayahNumber)}</span>
          <span className="size-1 rounded-full bg-accent/50" />
          <span>الجزء {toArabicDigits(result.juz)}</span>
          <span className="size-1 rounded-full bg-accent/50" />
          <Link
            href={mushafPagePath(result.page, 'plain')}
            className="transition-colors hover:text-accent"
            title={`افتح صفحة ${toArabicDigits(result.page)} في المصحف`}
          >
            صفحة {toArabicDigits(result.page)}
          </Link>
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
            isReference
              ? 'bg-accent/15 text-accent'
              : 'bg-primary/8 text-primary'
          }`}
        >
          {matchTypeLabel(result.matchType)}
        </span>
      </div>

      <p className="mt-4 font-quran text-[1.45rem] leading-[2.25] text-foreground sm:text-[1.6rem]">
        <HighlightedAyah text={result.text} matchedWords={result.matchedWords} />
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
        <Link
          href={resultPath(result)}
          className="btn btn-primary !px-4 !py-2 text-xs"
        >
          <BookOpenIcon size={15} />
          اقرأ الآية
          <ArrowLeftIcon size={14} />
        </Link>
        <MushafLinks page={result.page} />
      </div>
    </article>
  );
}

function MushafLinks({ page }: { page: number }) {
  return (
    <>
      <Link
        href={mushafPagePath(page, 'plain')}
        className="btn btn-outline !px-3.5 !py-2 text-xs"
        title={`صفحة ${toArabicDigits(page)} من المصحف`}
      >
        <BookOpenIcon size={15} />
        المصحف
      </Link>
      <Link
        href={mushafPagePath(page, 'tajweed')}
        className="btn btn-outline !px-3.5 !py-2 text-xs"
        title={`صفحة ${toArabicDigits(page)} من المصحف الملون`}
      >
        <PaletteIcon size={15} />
        الملون
      </Link>
    </>
  );
}

function SearchPagination({ response }: { response: SearchResponse }) {
  const { total, limit, offset, query, mode, matchMode } = response;
  if (total <= limit) return null;

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  if (currentPage > totalPages) {
    return (
      <div className="mt-8 text-center text-sm text-muted">
        لا توجد نتائج في هذه الصفحة.{' '}
        <Link
          href={searchHref({ query, mode, matchMode, page: 1 })}
          className="text-accent hover:underline"
        >
          العودة إلى الصفحة الأولى
        </Link>
      </div>
    );
  }

  const previousHref = searchHref({
    query,
    mode,
    matchMode,
    page: currentPage - 1,
  });
  const nextHref = searchHref({ query, mode, matchMode, page: currentPage + 1 });

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-3"
      aria-label="صفحات نتائج البحث"
    >
      {currentPage > 1 ? (
        <Link href={previousHref} className="btn btn-outline !px-4 !py-2 text-xs">
          النتائج السابقة
        </Link>
      ) : (
        <span className="btn btn-outline pointer-events-none !px-4 !py-2 text-xs opacity-40">
          النتائج السابقة
        </span>
      )}

      <span className="text-xs text-muted">
        صفحة {toArabicDigits(currentPage)} من {toArabicDigits(totalPages)}
      </span>

      {currentPage < totalPages ? (
        <Link href={nextHref} className="btn btn-outline !px-4 !py-2 text-xs">
          النتائج التالية
        </Link>
      ) : (
        <span className="btn btn-outline pointer-events-none !px-4 !py-2 text-xs opacity-40">
          النتائج التالية
        </span>
      )}
    </nav>
  );
}

function SearchLanding() {
  const examples = [
    { label: 'الصبر', hint: 'كلمة' },
    { label: 'السماء والأرض', hint: 'عبارة' },
    { label: 'سورة الكهف', hint: 'سورة' },
    { label: '2:255', hint: 'آية محددة' },
    { label: 'الرحمن', hint: 'اسم' },
    { label: 'يس', hint: 'سورة قصيرة' },
  ];

  return (
    <section className="mt-12" aria-labelledby="search-guide-heading">
      <div className="grid gap-4 md:grid-cols-3">
        <GuideCard
          title="ابحث بالكلمة أو العبارة"
          text="يعمل البحث دون تشكيل، ويتعامل مع اختلافات الألف والياء والتاء المربوطة، ويعرض النص القرآني الأصلي دون تغيير."
        />
        <GuideCard
          title="ابحث باسم السورة أو رقمها"
          text="اكتب «الكهف» أو «Al-Kahf» أو رقم السورة، وسيظهر لك فهرس واضح للوصول السريع."
        />
        <GuideCard
          title="انتقل إلى آية بعينها"
          text="اكتب «2:255» أو «البقرة 255» للانتقال المباشر إلى الآية، ثم افتحها في المصحف العادي أو الملون."
        />
      </div>

      <div className="mt-8 rounded-2xl border border-border bg-surface/70 p-5">
        <h2 className="font-display text-lg font-semibold">جرّب أحد الأمثلة</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {examples.map((example) => (
            <Link
              key={example.label}
              href={searchHref({ query: example.label })}
              className="group flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-xs transition-colors hover:border-accent/50"
            >
              <span className="font-medium text-foreground group-hover:text-accent">
                {example.label}
              </span>
              <span className="text-[10px] text-muted">{example.hint}</span>
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-6 text-center text-[11px] leading-6 text-muted/80">
        البحث لا يعدّل النص القرآني؛ التطبيع يُستخدم للمقارنة فقط. النص المعروض
        في النتائج هو النص الأصلي كما في المصحف.
      </p>
    </section>
  );
}

function GuideCard({ title, text }: { title: string; text: string }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-muted">{text}</p>
    </article>
  );
}

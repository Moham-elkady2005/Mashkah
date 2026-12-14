'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  ScrollIcon,
  SparkleIcon,
  SunIcon,
} from '@/components/icons';
import {
  MORNING_EVENING_CATEGORY_ID,
  categoryProgress,
  getAdhkarCategory,
  isCategoryComplete,
} from '@/lib/adhkar';
import { addDaysToKey, dateKey } from '@/lib/date-key';
import type { HadithSearchResult } from '@/lib/hadith-types';
import { buildKhatmahDays, khatmahDayIndex } from '@/lib/khatmah';
import { mushafPagePath } from '@/lib/mushaf-pages';
import { toArabicDigits } from '@/lib/quran';
import { computeStreak } from '@/lib/wird';
import {
  markWirdDay,
  setHadithReadToday,
  toggleKhatmahDay,
  useAdhkarProgress,
  useHydrated,
  useKhatmahPlan,
  useWirdProgress,
} from '@/lib/storage';

export function DailyWird({ dailyHadith }: { dailyHadith: HadithSearchResult | null }) {
  const hydrated = useHydrated();
  const plan = useKhatmahPlan();
  const adhkar = useAdhkarProgress();
  const wird = useWirdProgress();

  const today = hydrated ? dateKey() : '';
  const counts = today && adhkar.date === today ? adhkar.counts : {};
  const morning = getAdhkarCategory(MORNING_EVENING_CATEGORY_ID);
  const adhkarStats = morning ? categoryProgress(morning, counts) : { done: 0, total: 0, percent: 0 };
  const adhkarDone = morning ? isCategoryComplete(morning, counts) : false;
  const hadithRead = today ? wird.hadithDays.includes(today) : false;

  const portionList = plan ? buildKhatmahDays(plan.days) : [];
  const todayIndex = plan ? khatmahDayIndex(plan.startDate) : -1;
  const portion =
    todayIndex >= 0 && todayIndex < portionList.length ? portionList[todayIndex] : null;
  const quranDone = Boolean(plan && portion && plan.completed.includes(portion.index));

  const allDone = quranDone && adhkarDone && hadithRead;
  const streak = today ? computeStreak(wird.days, today) : 0;

  // Completing the last task (on any page) records the day once.
  useEffect(() => {
    if (allDone && today) markWirdDay(today);
  }, [allDone, today]);

  const dateLabel = hydrated
    ? new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date())
    : '';

  if (!hydrated) {
    return (
      <div className="mt-8 space-y-3" aria-label="جارٍ التحميل">
        <div className="h-36 animate-pulse rounded-2xl bg-foreground/[0.06]" />
        <div className="h-28 animate-pulse rounded-2xl bg-foreground/[0.06]" />
        <div className="h-40 animate-pulse rounded-2xl bg-foreground/[0.06]" />
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{dateLabel}</p>
        <div className="flex items-center gap-2 rounded-full border border-accent/25 bg-accent/[0.07] px-3 py-1.5">
          <SparkleIcon size={14} className="text-accent" />
          <span className="text-[11px] font-medium text-accent">
            سلسلة الورد: {toArabicDigits(streak)} يوم
          </span>
        </div>
      </div>

      {allDone ? (
        <div className="flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/[0.08] px-4 py-3 text-sm font-medium text-primary">
          <CheckIcon size={17} />
          أتممت ورد اليوم كاملًا — تقبّل الله منك.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="surface-card relative overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent/[0.08] to-transparent" />
          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-primary">
              <CalendarIcon size={17} />
              <p className="text-sm font-semibold">وِرد القرآن</p>
            </div>
            {quranDone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[10px] text-accent">
                <CheckIcon size={11} />
                تمّ
              </span>
            ) : null}
          </div>

          {plan && portion ? (
            <>
              <p className="relative mt-3 font-display text-2xl font-semibold">
                صفحة {toArabicDigits(portion.pageStart)} – {toArabicDigits(portion.pageEnd)}
              </p>
              <p className="relative mt-1 text-[11px] text-muted">
                اليوم {toArabicDigits(portion.index + 1)} من {toArabicDigits(plan.days)} ·{' '}
                {toArabicDigits(portion.pageEnd - portion.pageStart + 1)} صفحة
              </p>
              <div className="relative mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href={mushafPagePath(portion.pageStart)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                  ابدأ القراءة
                  <ArrowLeftIcon size={13} />
                </Link>
                <button
                  type="button"
                  onClick={() => toggleKhatmahDay(portion.index)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                    quranDone
                      ? 'border-accent/50 bg-accent/10 text-accent'
                      : 'border-border text-muted hover:border-accent/50 hover:text-foreground'
                  }`}
                >
                  {quranDone ? <CheckIcon size={13} /> : null}
                  {quranDone ? 'أتممت الورد' : 'تمّ الورد'}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="relative mt-3 font-display text-xl font-semibold">
                {plan ? 'انتهت مدة الخطة' : 'لم تبدأ خطة ختمة بعد'}
              </p>
              <p className="relative mt-1.5 text-xs leading-6 text-muted">
                {plan
                  ? 'يمكنك بدء خطة جديدة ومتابعة وردك اليومي من صفحة الختمة.'
                  : 'حدّد مدة الختمة، وسنعرض لك هنا ورد كل يوم تلقائيًا.'}
              </p>
              <Link
                href="/khatmah"
                className="relative mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                {plan ? 'ابدأ خطة جديدة' : 'أنشئ خطتك'}
                <ArrowLeftIcon size={13} />
              </Link>
            </>
          )}
        </div>

        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-primary">
              <SunIcon size={17} />
              <p className="text-sm font-semibold">أذكار الصباح والمساء</p>
            </div>
            {adhkarDone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[10px] text-accent">
                <CheckIcon size={11} />
                تمّ
              </span>
            ) : null}
          </div>

          <p className="mt-3 text-2xl font-semibold">
            {toArabicDigits(adhkarStats.done)}{' '}
            <span className="text-sm font-normal text-muted">
              / {toArabicDigits(adhkarStats.total)}
            </span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${adhkarStats.percent}%` }}
            />
          </div>
          <p className="mt-2 text-[10px] leading-5 text-muted">
            {adhkarDone
              ? 'أتممت أذكار اليوم كاملة.'
              : 'أكمل العدّ مرة واحدة في الصباح وأخرى في المساء.'}
          </p>

          <Link
            href="/adhkar"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-foreground"
          >
            افتح الأذكار
            <ArrowLeftIcon size={13} />
          </Link>
        </div>
      </div>

      {dailyHadith ? (
        <div className="surface-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-primary">
              <ScrollIcon size={17} />
              <p className="text-sm font-semibold">حديث اليوم</p>
            </div>
            <span className="text-[10px] text-muted">
              {dailyHadith.collection.title} · حديث{' '}
              {toArabicDigits(dailyHadith.hadith.number)}
            </span>
          </div>

          <p className="mt-3 line-clamp-4 text-[14px] leading-8 text-foreground/95">
            {dailyHadith.hadith.text}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHadithReadToday(!hadithRead)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                hadithRead
                  ? 'border-accent/50 bg-accent/10 text-accent'
                  : 'border-border text-muted hover:border-accent/50 hover:text-foreground'
              }`}
            >
              {hadithRead ? <CheckIcon size={13} /> : null}
              {hadithRead ? 'قرأت الحديث' : 'علّم كقُرئ'}
            </button>
            <Link
              href={`/hadith/${dailyHadith.hadith.collection}/${dailyHadith.hadith.chapter}#hadith-${dailyHadith.hadith.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-accent"
            >
              اقرأ كاملًا
              <ArrowLeftIcon size={12} />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-primary">
            <BookOpenIcon size={17} />
            <p className="text-sm font-semibold">سلسلة الورد</p>
          </div>
          <p className="text-[11px] text-muted">
            {toArabicDigits(wird.days.length)} يومًا مكتملًا
          </p>
        </div>

        <p className="mt-3 font-display text-3xl font-semibold">
          {toArabicDigits(streak)}{' '}
          <span className="text-sm font-normal text-muted">يوم متتابع</span>
        </p>

        <div className="mt-4 flex items-center gap-1.5">
          {Array.from({ length: 7 }, (_, index) => {
            const day = addDaysToKey(today, index - 6);
            const done = wird.days.includes(day);
            return (
              <span
                key={day}
                title={day}
                className={`flex h-8 flex-1 items-center justify-center rounded-lg border text-[9px] ${
                  done
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border/70 text-muted/50'
                }`}
              >
                {done ? <CheckIcon size={12} /> : '·'}
              </span>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] leading-5 text-muted">
          يُسجَّل اليوم عندما تُتمّ ورد القرآن وأذكار الصباح والمساء وحديث اليوم. آخر ٧
          أيام ظاهرة هنا.
        </p>
      </div>
    </div>
  );
}

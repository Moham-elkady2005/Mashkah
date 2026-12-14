'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeftIcon, CalendarIcon, CheckIcon, TrashIcon } from '@/components/icons';
import {
  addDays,
  buildKhatmahDays,
  khatmahDayIndex,
  parseDateOnly,
  toDateOnly,
} from '@/lib/khatmah';
import { mushafPagePath } from '@/lib/mushaf-pages';
import { toArabicDigits } from '@/lib/quran';
import {
  clearKhatmahPlan,
  saveKhatmahPlan,
  toggleKhatmahDay,
  useHydrated,
  useKhatmahPlan,
} from '@/lib/storage';

const PRESETS = [30, 60, 90];

const dateFormatter = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function KhatmahPlanner() {
  const hydrated = useHydrated();
  const plan = useKhatmahPlan();
  const [days, setDays] = useState(30);
  const [startDate, setStartDate] = useState('');

  if (!hydrated) {
    return (
      <div className="mt-8 space-y-3" aria-label="جارٍ التحميل">
        <div className="h-36 animate-pulse rounded-2xl bg-foreground/[0.06]" />
        <div className="h-24 animate-pulse rounded-2xl bg-foreground/[0.06]" />
      </div>
    );
  }

  if (!plan) {
    const chosenStart = startDate || toDateOnly(new Date());

    return (
      <form
        className="surface-card mt-8 p-5 sm:p-7"
        onSubmit={(event) => {
          event.preventDefault();
          saveKhatmahPlan({ startDate: chosenStart, days, completed: [] });
        }}
      >
        <div className="flex items-center gap-2 text-primary">
          <CalendarIcon size={18} />
          <p className="text-sm font-semibold">ابدأ خطة ختمة</p>
        </div>

        <p className="mt-2 text-sm leading-7 text-muted">
          اختر عدد الأيام، وسنقسم لك المصحف إلى وِرد يومي واضح، ونحسب تقدمك يومًا بيوم.
        </p>

        <div className="mt-6">
          <p className="text-xs font-medium text-muted">مدة الخطة</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDays(preset)}
                className={`rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
                  days === preset
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted hover:border-accent/50 hover:text-foreground'
                }`}
              >
                {toArabicDigits(preset)} يوم
              </button>
            ))}
            <label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs text-muted">
              عدد مخصص
              <input
                type="number"
                min={7}
                max={365}
                value={days}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setDays(Number.isFinite(value) ? Math.min(365, Math.max(7, value)) : 30);
                }}
                className="w-16 rounded-lg border border-border bg-surface px-2 py-1 text-center text-xs text-foreground outline-none focus:border-accent"
                aria-label="عدد أيام الخطة"
              />
            </label>
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="khatmah-start" className="text-xs font-medium text-muted">
            تاريخ البداية
          </label>
          <input
            id="khatmah-start"
            type="date"
            value={chosenStart}
            onChange={(event) => setStartDate(event.target.value)}
            className="mt-2 block w-full max-w-xs rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <CheckIcon size={15} />
            ابدأ الخطة
          </button>
          <span className="text-[11px] text-muted">
            {toArabicDigits(Math.ceil(604 / days))} صفحة تقريبًا كل يوم
          </span>
        </div>
      </form>
    );
  }

  const list = buildKhatmahDays(plan.days);
  const todayIndex = khatmahDayIndex(plan.startDate);
  const today = todayIndex >= 0 && todayIndex < list.length ? list[todayIndex] : null;
  const endDate = addDays(parseDateOnly(plan.startDate), plan.days - 1);
  const progress = Math.round((plan.completed.length / plan.days) * 100);
  const remaining = Math.max(0, plan.days - plan.completed.length);
  const todayDone = today ? plan.completed.includes(today.index) : false;

  return (
    <div className="mt-8 space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="surface-card relative overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent/[0.08] to-transparent" />
          <p className="relative text-[10px] uppercase tracking-[0.28em] text-muted">وِرد اليوم</p>

          {today ? (
            <>
              <p className="relative mt-2 font-display text-3xl font-semibold">
                صفحة {toArabicDigits(today.pageStart)} – {toArabicDigits(today.pageEnd)}
              </p>
              <p className="relative mt-1.5 text-xs text-muted">
                اليوم {toArabicDigits(today.index + 1)} من {toArabicDigits(plan.days)} ·{' '}
                {toArabicDigits(today.pageEnd - today.pageStart + 1)} صفحة
              </p>

              <div className="relative mt-5 flex flex-wrap items-center gap-2">
                <Link
                  href={mushafPagePath(today.pageStart)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                  ابدأ القراءة
                  <ArrowLeftIcon size={14} />
                </Link>
                <button
                  type="button"
                  onClick={() => toggleKhatmahDay(today.index)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                    todayDone
                      ? 'border-accent/50 bg-accent/10 text-accent'
                      : 'border-border text-muted hover:border-accent/50 hover:text-foreground'
                  }`}
                >
                  {todayDone ? <CheckIcon size={14} /> : null}
                  {todayDone ? 'أتممت ورد اليوم' : 'تمّ الورد'}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="relative mt-2 font-display text-2xl font-semibold">
                {todayIndex < 0 ? 'الخطة تبدأ لاحقًا' : 'انتهت مدة الخطة'}
              </p>
              <p className="relative mt-1.5 text-xs leading-6 text-muted">
                {todayIndex < 0
                  ? `تبدأ في ${dateFormatter.format(parseDateOnly(plan.startDate))}.`
                  : plan.completed.length === plan.days
                    ? 'أتممت الختمة كاملة — تقبّل الله.'
                    : `أتممت ${toArabicDigits(plan.completed.length)} يومًا من ${toArabicDigits(plan.days)}. يمكنك بدء خطة جديدة.`}
              </p>
            </>
          )}
        </div>

        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-medium text-muted">تقدّم الخطة</p>
            <p className="font-display text-2xl font-semibold text-primary">
              {toArabicDigits(progress)}٪
            </p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-muted">أيام أتممتها</dt>
              <dd className="mt-0.5 font-semibold">
                {toArabicDigits(plan.completed.length)} / {toArabicDigits(plan.days)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">أيام متبقية</dt>
              <dd className="mt-0.5 font-semibold">{toArabicDigits(remaining)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">تاريخ الختم المتوقع</dt>
              <dd className="mt-0.5 font-semibold">{dateFormatter.format(endDate)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">خطة الأيام</p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('هل تريد حذف الخطة والبدء من جديد؟')) clearKhatmahPlan();
            }}
            className="inline-flex items-center gap-1.5 text-[11px] text-muted transition-colors hover:text-red-500"
          >
            <TrashIcon size={13} />
            حذف الخطة
          </button>
        </div>

        <ul className="mt-4 max-h-[28rem] space-y-1.5 overflow-y-auto pe-1">
          {list.map((day) => {
            const done = plan.completed.includes(day.index);
            const isToday = day.index === todayIndex;
            const late = !done && day.index < todayIndex;

            return (
              <li key={day.index}>
                <div
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                    isToday
                      ? 'border-accent/40 bg-accent/[0.07]'
                      : 'border-transparent hover:bg-foreground/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`اليوم ${toArabicDigits(day.index + 1)}`}
                    onClick={() => toggleKhatmahDay(day.index)}
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      done
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-transparent hover:border-accent/60'
                    }`}
                  >
                    <CheckIcon size={13} />
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-medium ${
                        done ? 'text-muted line-through' : 'text-foreground'
                      }`}
                    >
                      اليوم {toArabicDigits(day.index + 1)}
                      {isToday ? (
                        <span className="ms-2 rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-normal text-accent">
                          ورد اليوم
                        </span>
                      ) : null}
                      {late ? (
                        <span className="ms-2 text-[9px] font-normal text-red-400">متأخر</span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      صفحة {toArabicDigits(day.pageStart)} – {toArabicDigits(day.pageEnd)}
                    </p>
                  </div>

                  <Link
                    href={mushafPagePath(day.pageStart)}
                    className="text-[10px] text-muted underline-offset-4 transition-colors hover:text-primary hover:underline"
                  >
                    افتح
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

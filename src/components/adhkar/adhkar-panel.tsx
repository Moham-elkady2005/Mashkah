'use client';

import { useState } from 'react';
import { CheckIcon, RepeatIcon, SunIcon } from '@/components/icons';
import {
  MORNING_EVENING_CATEGORY_ID,
  adhkarCategories,
  categoryProgress,
  dhikrKey,
  getAdhkarCategory,
  isCategoryComplete,
} from '@/lib/adhkar';
import { dateKey } from '@/lib/date-key';
import { toArabicDigits } from '@/lib/quran';
import {
  incrementAdhkar,
  resetAdhkarToday,
  useAdhkarProgress,
  useHydrated,
} from '@/lib/storage';

const SHORTCUTS = [
  { id: 1, label: 'الصباح والمساء' },
  { id: 2, label: 'أذكار النوم' },
  { id: 3, label: 'الاستيقاظ' },
  { id: 27, label: 'بعد الصلاة' },
  { id: 34, label: 'الهم والحزن' },
  { id: 96, label: 'السفر' },
  { id: 129, label: 'الاستغفار' },
];

export function AdhkarPanel() {
  const hydrated = useHydrated();
  const progress = useAdhkarProgress();
  const [selectedId, setSelectedId] = useState(MORNING_EVENING_CATEGORY_ID);
  // Read the clock only after hydration; reading it during prerender is an error.
  const today = hydrated ? dateKey() : '';
  const counts = today && progress.date === today ? progress.counts : {};
  const category = getAdhkarCategory(selectedId) ?? adhkarCategories[0];
  const stats = categoryProgress(category, counts);
  const complete = isCategoryComplete(category, counts);

  if (!hydrated) {
    return (
      <div className="mt-8 space-y-3" aria-label="جارٍ التحميل">
        <div className="h-40 animate-pulse rounded-2xl bg-foreground/[0.06]" />
        <div className="h-24 animate-pulse rounded-2xl bg-foreground/[0.06]" />
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="flex flex-wrap gap-2">
        {SHORTCUTS.map((shortcut) => (
          <button
            key={shortcut.id}
            type="button"
            onClick={() => setSelectedId(shortcut.id)}
            className={`rounded-full border px-3.5 py-2 text-[11px] font-medium transition-colors ${
              category.id === shortcut.id
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted hover:border-accent/50 hover:text-foreground'
            }`}
          >
            {shortcut.label}
          </button>
        ))}
      </div>

      <div className="surface-card mt-4 overflow-hidden">
        <div className="border-b border-border/70 bg-surface-2/40 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/8 text-primary">
                <SunIcon size={17} />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold">{category.title}</h2>
                <p className="mt-0.5 text-[10px] text-muted">
                  {toArabicDigits(category.items.length)} ذكرًا · {toArabicDigits(stats.total)}{' '}
                  تكرارًا
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('هل تريد إعادة عدّ أذكار اليوم من البداية؟')) {
                  resetAdhkarToday();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-red-400/50 hover:text-red-400"
            >
              <RepeatIcon size={12} />
              إعادة العد
            </button>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span>
                {toArabicDigits(stats.done)} / {toArabicDigits(stats.total)}
              </span>
              <span>{toArabicDigits(stats.percent)}٪</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-foreground/10">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          </div>
        </div>

        {complete ? (
          <div className="flex items-center gap-2 border-b border-accent/20 bg-accent/[0.07] px-5 py-3 text-xs font-medium text-accent sm:px-6">
            <CheckIcon size={15} />
            أتممت {category.title} — تقبّل الله منك.
          </div>
        ) : null}

        <ul className="divide-y divide-border/60">
          {category.items.map((item) => {
            const key = dhikrKey(category.id, item.id);
            const value = counts[key] ?? 0;
            const done = value >= item.count;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => incrementAdhkar(key, item.count)}
                  aria-label={`${item.text.slice(0, 40)} — ${toArabicDigits(value)} من ${toArabicDigits(item.count)}`}
                  className={`group flex w-full items-start gap-3 px-5 py-4 text-right transition-colors sm:px-6 ${
                    done ? 'bg-accent/[0.05]' : 'hover:bg-foreground/[0.03]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-medium transition-colors ${
                      done
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted group-hover:border-accent/60'
                    }`}
                  >
                    {done ? <CheckIcon size={12} /> : toArabicDigits(item.count)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block whitespace-pre-line text-[14px] leading-8 text-foreground/95">
                      {item.text}
                    </span>
                    <span
                      className={`mt-1.5 block text-[10px] ${
                        done ? 'text-accent' : 'text-muted'
                      }`}
                    >
                      {done
                        ? 'تمّ'
                        : `${toArabicDigits(value)} / ${toArabicDigits(item.count)} — اضغط للتسبيح`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="surface-card mt-4 p-5">
        <label htmlFor="adhkar-category" className="text-xs font-semibold">
          كل الأذكار والأدعية
        </label>
        <p className="mt-1 text-[10px] leading-5 text-muted">
          اختر الباب المناسب لموقفك: النوم، السفر، الهم، الطعام، المسجد، وغيرها.
        </p>
        <select
          id="adhkar-category"
          value={category.id}
          onChange={(event) => setSelectedId(Number(event.target.value))}
          className="mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
        >
          {adhkarCategories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </div>

      <p className="mt-4 text-[10px] leading-6 text-muted">
        تُحفظ علامات العدّ على جهازك وتُصفَّر تلقائيًا مع بداية يوم جديد. لا يُرسل شيء إلى
        أي خادم.
      </p>
    </div>
  );
}

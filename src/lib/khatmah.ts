import { MUSHAF_PAGE_COUNT } from './mushaf-pages';

/**
 * Helpers for a khatmah (finishing the Quran) plan. Kept free of React and
 * storage so the same arithmetic can run on the server and in the planner.
 */

export type KhatmahDay = {
  index: number;
  pageStart: number;
  pageEnd: number;
};

export const KHATMAH_TOTAL_PAGES = MUSHAF_PAGE_COUNT;

/**
 * Splits the mushaf into `days` consecutive portions. Pages are distributed
 * evenly, so a 30-day plan is mostly 20 pages a day instead of one huge day at
 * the end.
 */
export function buildKhatmahDays(days: number): KhatmahDay[] {
  const total = Math.max(1, Math.min(365, Math.floor(days)));
  const result: KhatmahDay[] = [];
  let page = 1;

  for (let index = 0; index < total; index += 1) {
    const remainingPages = KHATMAH_TOTAL_PAGES - (page - 1);
    const remainingDays = total - index;
    const size = Math.ceil(remainingPages / remainingDays);

    result.push({
      index,
      pageStart: page,
      pageEnd: Math.min(KHATMAH_TOTAL_PAGES, page + size - 1),
    });

    page += size;
  }

  return result;
}

/** Parses a yyyy-mm-dd string as a local date at midnight. */
export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Formats a Date as yyyy-mm-dd without UTC shifts. */
export function toDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const DAY_MS = 86_400_000;

/** How many days have passed since the plan started (0 on the first day). */
export function khatmahDayIndex(startDate: string, now: Date = new Date()): number {
  const start = parseDateOnly(startDate).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.floor((today - start) / DAY_MS);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

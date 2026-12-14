import { dateKey, parseDateKey } from './date-key';

/**
 * Counts consecutive days that end today (or yesterday, so the streak is still
 * visible before the reader finishes today's wird). Pure and storage-free.
 */
export function computeStreak(days: string[], today: string = dateKey()): number {
  const set = new Set(days);
  const cursor = parseDateKey(today);

  // A streak is not broken until a full day has passed without a wird.
  if (!set.has(today)) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;

  while (set.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

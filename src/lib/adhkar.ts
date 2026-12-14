import adhkarData from '@/data/adhkar.json';

/**
 * Hisn al-Muslim adhkar, downloaded once by scripts/fetch-adhkar.mjs. The file
 * is ~64 KB, so the library can be rendered without a network request.
 */

export type Dhikr = {
  id: number;
  text: string;
  count: number;
};

export type AdhkarCategory = {
  id: number;
  title: string;
  items: Dhikr[];
};

const data = adhkarData as unknown as { categories: AdhkarCategory[] };

export const adhkarCategories = data.categories;

/** The combined morning/evening set is the daily wird's default category. */
export const MORNING_EVENING_CATEGORY_ID = 1;

export function getAdhkarCategory(id: number): AdhkarCategory | undefined {
  return adhkarCategories.find((category) => category.id === id);
}

export function dhikrKey(categoryId: number, itemId: number): string {
  return `${categoryId}:${itemId}`;
}

export function categoryProgress(
  category: AdhkarCategory,
  counts: Record<string, number>,
): { done: number; total: number; percent: number } {
  let done = 0;

  for (const item of category.items) {
    done += counts[dhikrKey(category.id, item.id)] ?? 0;
  }

  const total = category.items.reduce((sum, item) => sum + item.count, 0);

  return {
    done,
    total,
    percent: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
  };
}

/** A category is complete when every dhikr reached its required repetitions. */
export function isCategoryComplete(
  category: AdhkarCategory,
  counts: Record<string, number>,
): boolean {
  return category.items.every(
    (item) => (counts[dhikrKey(category.id, item.id)] ?? 0) >= item.count,
  );
}

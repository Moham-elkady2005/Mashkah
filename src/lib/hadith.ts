import { cacheLife } from 'next/cache';
import hadithData from '@/data/hadith.json';
import { normalizeArabic } from './quran';
import type {
  Hadith,
  HadithChapter,
  HadithCollection,
  HadithSearchResult,
} from './hadith-types';

/**
 * Server-only hadith library. The dataset is generated once by
 * scripts/fetch-hadith.mjs and committed, so no third-party API is called while
 * a reader browses.
 */

const data = hadithData as unknown as {
  collections: HadithCollection[];
  chapters: HadithChapter[];
  hadiths: Hadith[];
};

const collections = data.collections;
const chapters = data.chapters;
const hadiths = data.hadiths;

const collectionById = new Map(collections.map((item) => [item.id, item]));
const chapterById = new Map(chapters.map((item) => [item.id, item]));

const searchIndex = hadiths.map((hadith) => ({
  hadith,
  normalized: normalizeArabic(hadith.text),
}));

export function getHadithCollections(): HadithCollection[] {
  return collections;
}

export function getHadithCollection(id: string): HadithCollection | undefined {
  return collectionById.get(id);
}

export function getHadithChapters(collectionId: string): HadithChapter[] {
  return chapters
    .filter((chapter) => chapter.collection === collectionId)
    .sort((a, b) => a.number - b.number);
}

export function getHadithChapter(
  collectionId: string,
  chapterNumber: number,
): HadithChapter | undefined {
  return chapterById.get(`${collectionId}-${chapterNumber}`);
}

export function getChapterHadiths(collectionId: string, chapterNumber: number): Hadith[] {
  return hadiths
    .filter((hadith) => hadith.collection === collectionId && hadith.chapter === chapterNumber)
    .sort((a, b) => a.number - b.number);
}

export function getHadith(id: string): Hadith | undefined {
  return hadiths.find((hadith) => hadith.id === id);
}

export function getChapterNeighbours(collectionId: string, chapterNumber: number) {
  const list = getHadithChapters(collectionId);
  const index = list.findIndex((chapter) => chapter.number === chapterNumber);

  return {
    previous: index > 0 ? list[index - 1] : null,
    next: index >= 0 && index < list.length - 1 ? list[index + 1] : null,
  };
}

export function getHadithPath(hadith: Hadith): string {
  return `/hadith/${hadith.collection}/${hadith.chapter}#hadith-${hadith.id}`;
}

/**
 * Forgiving Arabic search: diacritics, alef/ya/ta-marbuta variants and
 * punctuation are ignored, and every word in the query must appear. This is a
 * simple substring index; the dataset is small enough to search in memory.
 */
export function searchHadiths(
  query: string,
  collectionId?: string,
  limit = 30,
): HadithSearchResult[] {
  const words = normalizeArabic(query).split(' ').filter((word) => word.length > 1);

  if (!words.length) return [];

  const results: HadithSearchResult[] = [];

  for (const entry of searchIndex) {
    if (collectionId && entry.hadith.collection !== collectionId) continue;
    if (!words.every((word) => entry.normalized.includes(word))) continue;

    const collection = collectionById.get(entry.hadith.collection);
    const chapter = chapterById.get(`${entry.hadith.collection}-${entry.hadith.chapter}`);
    if (!collection || !chapter) continue;

    results.push({ hadith: entry.hadith, collection, chapter });
    if (results.length >= limit) break;
  }

  return results;
}

/**
 * One hadith from the Forty Nawawi, rotating by day. Cache Components runs the
 * clock read inside the cached function, so the page stays static and the
 * hadith changes once a day.
 */
export async function getDailyHadith(): Promise<HadithSearchResult | null> {
  'use cache';
  cacheLife('hours');

  const list = hadiths
    .filter((hadith) => hadith.collection === 'nawawi')
    .sort((a, b) => a.number - b.number);

  if (!list.length) return null;

  const index = Math.floor(Date.now() / 86_400_000) % list.length;
  const hadith = list[index];
  const collection = collectionById.get('nawawi');
  const chapter = chapterById.get(`nawawi-${hadith.chapter}`);

  if (!collection || !chapter) return null;

  return { hadith, collection, chapter };
}

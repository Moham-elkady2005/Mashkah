import type { RevelationType } from './quran';

/**
 * Shared search types and pure helpers. This module deliberately imports no
 * Quran data, so client components can use it without shipping the mushaf.
 */

export type SearchMode = 'all' | 'surah' | 'ayah';

export type SearchMatchMode = 'auto' | 'exact' | 'partial' | 'phrase';

export type SearchMatchType =
  | 'reference'
  | 'surah'
  | 'exact'
  | 'phrase'
  | 'all-words'
  | 'prefix'
  | 'partial';

export type SurahSearchResult = {
  type: 'surah';
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: RevelationType;
  page: number;
  matchType: 'surah';
};

export type AyahSearchResult = {
  type: 'ayah';
  surahNumber: number;
  surahName: string;
  surahEnglishName: string;
  ayahNumber: number;
  text: string;
  page: number;
  juz: number;
  matchType: Exclude<SearchMatchType, 'surah'>;
  /** Word indexes in `text`, counting only non-whitespace tokens. */
  matchedWords: number[];
};

export type SearchResult = SurahSearchResult | AyahSearchResult;

export type SearchReference = {
  surah: number;
  surahName: string;
  ayah: number;
  page: number;
};

export type SearchResponse = {
  query: string;
  normalizedQuery: string;
  mode: SearchMode;
  matchMode: SearchMatchMode;
  results: SearchResult[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  reference: SearchReference | null;
};

export function searchHref(options: {
  query?: string;
  mode?: SearchMode;
  matchMode?: SearchMatchMode;
  page?: number;
}): string {
  const params = new URLSearchParams();
  const query = options.query?.trim() ?? '';

  if (query) params.set('q', query);
  if (options.mode && options.mode !== 'all') params.set('mode', options.mode);
  if (options.matchMode && options.matchMode !== 'auto') {
    params.set('match', options.matchMode);
  }
  if (options.page && options.page > 1) params.set('page', String(options.page));

  const queryString = params.toString();
  return queryString ? `/search?${queryString}` : '/search';
}

/** Deep link to the text reading page for a result. */
export function resultPath(result: SearchResult): string {
  if (result.type === 'surah') return `/surah/${result.number}`;
  return `/surah/${result.surahNumber}#ayah-${result.ayahNumber}`;
}

/** Deep link to a specific ayah on the text reading page. */
export function ayahPath(surahNumber: number, ayahNumber: number): string {
  return `/surah/${surahNumber}#ayah-${ayahNumber}`;
}

export type AyahToken = {
  text: string;
  /** Index among non-whitespace words, or null for whitespace tokens. */
  wordIndex: number | null;
};

/**
 * Splits an ayah into display tokens without changing its characters. Keeping
 * whitespace tokens lets the highlight component reproduce the original text
 * exactly while highlighting whole words by index.
 */
export function tokenizeAyah(text: string): AyahToken[] {
  const parts = text.split(/(\s+)/);
  let wordIndex = 0;

  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      if (/^\s+$/.test(part)) return { text: part, wordIndex: null };
      const index = wordIndex;
      wordIndex += 1;
      return { text: part, wordIndex: index };
    });
}

/** The non-whitespace words of an ayah, in display order. */
export function ayahWords(text: string): string[] {
  return tokenizeAyah(text).flatMap((token) =>
    token.wordIndex === null ? [] : [token.text],
  );
}

export function matchTypeLabel(matchType: SearchMatchType): string {
  switch (matchType) {
    case 'reference':
      return 'انتقال مباشر';
    case 'surah':
      return 'سورة';
    case 'exact':
      return 'كلمة مطابقة';
    case 'phrase':
      return 'عبارة مطابقة';
    case 'all-words':
      return 'كل الكلمات';
    case 'prefix':
      return 'بداية كلمة';
    case 'partial':
      return 'جزء من كلمة';
  }
}

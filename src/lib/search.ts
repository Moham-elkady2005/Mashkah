import 'server-only';

import quranData from '@/data/quran.json';
import {
  getSurahMeta,
  normalizeArabic,
  normalizeArabicModern,
  normalizeArabicWithAlef,
  normalizeLatin,
  stripBasmala,
  surahs,
  toLatinDigits,
  type Ayah,
  type SurahMeta,
} from './quran';
import {
  ayahWords,
  type AyahSearchResult,
  type SearchMatchMode,
  type SearchMatchType,
  type SearchMode,
  type SearchReference,
  type SearchResponse,
  type SearchResult,
  type SurahSearchResult,
} from './search-types';

type QuranSurah = { number: number; ayahs: Ayah[] };

// The full Quran stays server-side. Only result pages are serialized.
const quranSurahs = quranData as unknown as Record<string, QuranSurah>;

type IndexedWord = {
  /** Every normalized spelling this word can match. */
  forms: string[];
};

type IndexedAyah = {
  surahNumber: number;
  surahName: string;
  surahEnglishName: string;
  ayahNumber: number;
  text: string;
  page: number;
  juz: number;
  /** One entry per display word, so highlight indexes never drift. */
  words: IndexedWord[];
};

type IndexedSurah = {
  meta: SurahMeta;
  page: number;
  arabicName: string;
  latinName: string;
  latinTranslation: string;
};

type ScoredAyah = AyahSearchResult & { score: number };

let ayahIndex: IndexedAyah[] | null = null;
let ayahByReference: Map<string, IndexedAyah> | null = null;
let surahIndex: IndexedSurah[] | null = null;

/** Normalizes a single display word without introducing internal spaces. */
function normalizeWord(value: string): string {
  return normalizeArabic(value).replace(/\s+/g, '');
}

function indexWord(value: string): IndexedWord {
  const plain = normalizeWord(value);
  const withAlef = normalizeArabicWithAlef(value).replace(/\s+/g, '');
  const modern = normalizeArabicModern(value).replace(/\s+/g, '');
  const forms = new Set<string>();

  for (const form of [plain, withAlef, modern]) {
    if (form) forms.add(form);
  }

  // «السموات» is a common modern spelling of «السماوات». Add the optional-alef
  // form for matching only; the displayed Quranic text never changes.
  if (modern.includes('سموات')) {
    forms.add(modern.replace(/سموات/g, 'سماوات'));
  }

  return { forms: [...forms] };
}

type MatchKind = 'exact' | 'prefix' | 'partial';

function compareForm(word: string, token: string, kind: MatchKind): boolean {
  if (!word || !token) return false;
  if (kind === 'exact') return word === token;
  if (kind === 'prefix') return word.startsWith(token);
  return word.includes(token);
}

/**
 * Compares every indexed spelling of a word with every spelling the user may
 * have typed. This is what lets «الصابرين» find «الصٰبرين» and «الصلاة» find
 * «الصلوة» while keeping the original text untouched.
 */
function wordMatches(word: IndexedWord, token: IndexedWord, kind: MatchKind): boolean {
  for (const wordForm of word.forms) {
    for (const tokenForm of token.forms) {
      if (compareForm(wordForm, tokenForm, kind)) return true;
    }
  }

  return false;
}

/** Splits a raw query into per-word search forms. */
function queryWords(query: string): IndexedWord[] {
  return query
    .split(/\s+/)
    .map(indexWord)
    .filter((word) => word.forms.length > 0);
}

function buildIndexes(): void {
  if (ayahIndex && ayahByReference && surahIndex) return;

  const ayahs: IndexedAyah[] = [];
  const byReference = new Map<string, IndexedAyah>();
  const firstPages = new Map<number, number>();

  for (const meta of surahs) {
    const surah = quranSurahs[String(meta.number)];
    if (!surah) continue;

    if (surah.ayahs[0]) firstPages.set(meta.number, surah.ayahs[0].page);

    for (const ayah of surah.ayahs) {
      const text = stripBasmala(ayah.text, meta.number, ayah.numberInSurah);
      const entry: IndexedAyah = {
        surahNumber: meta.number,
        surahName: meta.name,
        surahEnglishName: meta.englishName,
        ayahNumber: ayah.numberInSurah,
        text,
        page: ayah.page,
        juz: ayah.juz,
        words: ayahWords(text).map(indexWord),
      };

      ayahs.push(entry);
      byReference.set(`${meta.number}:${ayah.numberInSurah}`, entry);
    }
  }

  const indexedSurahs: IndexedSurah[] = surahs.map((meta) => ({
    meta,
    page: firstPages.get(meta.number) ?? 1,
    arabicName: normalizeArabic(meta.name),
    latinName: normalizeLatin(meta.englishName),
    latinTranslation: normalizeLatin(meta.englishNameTranslation),
  }));

  ayahIndex = ayahs;
  ayahByReference = byReference;
  surahIndex = indexedSurahs;
}

function getAyahIndex(): IndexedAyah[] {
  buildIndexes();
  return ayahIndex ?? [];
}

function getSurahIndex(): IndexedSurah[] {
  buildIndexes();
  return surahIndex ?? [];
}

function getAyahByReference(surah: number, ayah: number): IndexedAyah | undefined {
  buildIndexes();
  return ayahByReference?.get(`${surah}:${ayah}`);
}

/** Standard Levenshtein distance, capped to short surah names. */
function levenshtein(a: string, b: string): number {
  const rows = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) rows[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    let previous = rows[0];
    rows[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const current = rows[j];
      rows[j] = Math.min(
        rows[j] + 1,
        rows[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }

  return rows[b.length];
}

function transliterationScore(query: string, candidate: string): number {
  if (!query || !candidate) return 0;
  if (candidate === query) return 150;
  if (query.length < 2) return 0;
  if (candidate.startsWith(query)) return 120;
  if (candidate.includes(query)) return 100;

  if (query.length < 4 || candidate.length < 4) return 0;

  const distance = levenshtein(query, candidate);
  const similarity = 1 - distance / Math.max(query.length, candidate.length);

  return similarity >= 0.72 ? Math.round(55 + similarity * 30) : 0;
}

/**
 * Resolves an Arabic or English surah name. The comparison is normalized, so
 * "سورة البقرة", "البقرة", "Al-Baqarah" and "The Cow" all resolve.
 */
function resolveSurah(value: string): SurahMeta | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const numeric = toLatinDigits(trimmed).replace(/[^\d]/g, '');
  if (/^\d{1,3}$/.test(numeric)) {
    const number = Number(numeric);
    return getSurahMeta(number) ?? null;
  }

  const arabic = normalizeArabic(trimmed)
    .replace(/^سوره\s+/, '')
    .replace(/^سورت\s+/, '');
  const latin = normalizeLatin(trimmed).replace(/^surah/, '');

  let best: { meta: SurahMeta; score: number } | null = null;

  for (const surah of getSurahIndex()) {
    let score = 0;

    if (arabic) {
      if (surah.arabicName === arabic) score = 160;
      else if (surah.arabicName.startsWith(arabic)) score = 130;
      else if (surah.arabicName.includes(arabic)) score = 110;
      else if (arabic.includes(surah.arabicName)) score = 90;
    }

    if (latin) {
      score = Math.max(
        score,
        transliterationScore(latin, surah.latinName),
        transliterationScore(latin, surah.latinTranslation),
      );
    }

    if (score > 0 && (!best || score > best.score)) best = { meta: surah.meta, score };
  }

  return best?.meta ?? null;
}

function toReference(meta: SurahMeta, ayahNumber: number): SearchReference | null {
  if (ayahNumber < 1 || ayahNumber > meta.numberOfAyahs) return null;

  const entry = getAyahByReference(meta.number, ayahNumber);
  if (!entry) return null;

  return { surah: meta.number, surahName: meta.name, ayah: ayahNumber, page: entry.page };
}

/**
 * Understands the common ways people point at one ayah:
 * 2:255, 2/255, البقرة 255, سورة البقرة: الآية 255,
 * الآية 255 من سورة البقرة, Al-Baqarah 255.
 */
function parseReference(rawQuery: string): SearchReference | null {
  const query = toLatinDigits(rawQuery)
    .trim()
    .replace(/[.,،؛;!?]+$/g, '')
    .replace(/\s+/g, ' ');
  if (!query) return null;

  const numeric = query.match(/^(\d{1,3})\s*[:/]\s*(\d{1,3})$/);
  if (numeric) {
    const meta = getSurahMeta(Number(numeric[1]));
    if (!meta) return null;
    return toReference(meta, Number(numeric[2]));
  }

  const ayahFirst = query.match(
    /^(?:الآية|الايه|آية|ايه|اية)\s+(\d{1,3})\s+(?:من\s+)?(?:سورة\s+|سوره\s+)?(.+)$/,
  );
  if (ayahFirst) {
    const meta = resolveSurah(ayahFirst[2]);
    if (!meta) return null;
    return toReference(meta, Number(ayahFirst[1]));
  }

  const named = query.match(
    /^(?:سورة\s+|سوره\s+)?(.+?)\s*(?::|\/|\s)\s*(?:الآية|الايه|آية|ايه|اية)?\s*(\d{1,3})$/,
  );
  if (named) {
    const meta = resolveSurah(named[1]);
    if (!meta) return null;
    return toReference(meta, Number(named[2]));
  }

  return null;
}

function scoreSurah(
  surah: IndexedSurah,
  arabicQuery: string,
  latinQuery: string,
  numericQuery: string | null,
): number {
  let score = 0;

  if (numericQuery && String(surah.meta.number) === numericQuery) score = 170;

  if (arabicQuery) {
    if (surah.arabicName === arabicQuery) {
      score = Math.max(score, 160);
    } else if (arabicQuery.length >= 2) {
      // Avoid the single-letter surahs (ص، ق) matching every word that happens
      // to contain that letter. Only exact equality is safe for one letter.
      if (surah.arabicName.startsWith(arabicQuery)) {
        score = Math.max(score, 135);
      } else if (arabicQuery.length >= 3 && surah.arabicName.includes(arabicQuery)) {
        // Two-letter substrings are too common inside names (شيء → الغاشية).
        score = Math.max(score, 115);
      }
    }
  }

  if (latinQuery) {
    score = Math.max(
      score,
      transliterationScore(latinQuery, surah.latinName),
      transliterationScore(latinQuery, surah.latinTranslation),
    );
  }

  return score;
}

function searchSurahs(
  arabicQuery: string,
  latinQuery: string,
  numericQuery: string | null,
): SurahSearchResult[] {
  if (!arabicQuery && !latinQuery && !numericQuery) return [];

  return getSurahIndex()
    .map((surah) => ({
      score: scoreSurah(surah, arabicQuery, latinQuery, numericQuery),
      result: {
        type: 'surah' as const,
        number: surah.meta.number,
        name: surah.meta.name,
        englishName: surah.meta.englishName,
        englishNameTranslation: surah.meta.englishNameTranslation,
        numberOfAyahs: surah.meta.numberOfAyahs,
        revelationType: surah.meta.revelationType,
        page: surah.page,
        matchType: 'surah' as const,
      },
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.result.number - b.result.number)
    .map((entry) => entry.result);
}

type WordMatch = {
  indexes: number[];
  occurrences: number;
};

function findPhrase(
  words: IndexedWord[],
  tokens: IndexedWord[],
  mode: 'exact' | 'partial',
): WordMatch | null {
  if (!tokens.length || tokens.length > words.length) return null;

  const indexes = new Set<number>();
  let occurrences = 0;

  for (let start = 0; start <= words.length - tokens.length; start += 1) {
    let matched = true;

    for (let offset = 0; offset < tokens.length; offset += 1) {
      const kind: MatchKind = mode === 'exact' ? 'exact' : 'partial';
      if (!wordMatches(words[start + offset], tokens[offset], kind)) {
        matched = false;
        break;
      }
    }

    if (!matched) continue;

    occurrences += 1;
    for (let offset = 0; offset < tokens.length; offset += 1) {
      indexes.add(start + offset);
    }
  }

  return occurrences ? { indexes: [...indexes].sort((a, b) => a - b), occurrences } : null;
}

function findAllWords(
  words: IndexedWord[],
  tokens: IndexedWord[],
  mode: 'exact' | 'partial',
): WordMatch | null {
  const indexes = new Set<number>();
  let occurrences = 0;

  for (const token of tokens) {
    let found = 0;
    const kind: MatchKind = mode === 'exact' ? 'exact' : 'partial';

    words.forEach((word, index) => {
      if (!wordMatches(word, token, kind)) return;
      indexes.add(index);
      found += 1;
    });

    if (!found) return null;
    occurrences += found;
  }

  return { indexes: [...indexes].sort((a, b) => a - b), occurrences };
}

type AyahMatch = {
  matchType: Exclude<SearchMatchType, 'surah' | 'reference'>;
  matchedWords: number[];
  score: number;
};

function matchSingleWord(
  words: IndexedWord[],
  token: IndexedWord,
  matchMode: SearchMatchMode,
): AyahMatch | null {
  const exact: number[] = [];
  const prefix: number[] = [];
  const partial: number[] = [];

  words.forEach((word, index) => {
    if (wordMatches(word, token, 'exact')) exact.push(index);
    if (wordMatches(word, token, 'prefix')) prefix.push(index);
    if (wordMatches(word, token, 'partial')) partial.push(index);
  });

  // Two-letter tokens are too broad for prefix/substring matching in auto mode
  // (شيء → الشيطان). Exact matching keeps the common short words precise;
  // the explicit "part of a word" mode still searches broadly.
  const shortestForm = Math.min(...token.forms.map((form) => form.length));
  const autoExactOnly = matchMode === 'auto' && shortestForm < 3;

  const choose = (indexes: number[], matchType: AyahMatch['matchType'], base: number) =>
    indexes.length
      ? {
          matchType,
          matchedWords: indexes,
          score: base + indexes.length * 4,
        }
      : null;

  if (matchMode === 'exact' || matchMode === 'phrase') {
    return choose(exact, 'exact', 220);
  }

  if (matchMode === 'partial') {
    return choose(partial, 'partial', 80);
  }

  if (autoExactOnly) {
    return choose(exact, 'exact', 220);
  }

  // Auto keeps precision first: exact word, then word beginning, then substring.
  return (
    choose(exact, 'exact', 220) ??
    choose(prefix, 'prefix', 140) ??
    choose(partial, 'partial', 80)
  );
}

function matchAyah(
  entry: IndexedAyah,
  tokens: IndexedWord[],
  matchMode: SearchMatchMode,
): AyahMatch | null {
  if (!tokens.length) return null;

  if (tokens.length === 1) {
    return matchSingleWord(entry.words, tokens[0], matchMode);
  }

  if (matchMode === 'partial') {
    const phrase = findPhrase(entry.words, tokens, 'partial');
    return phrase
      ? {
          matchType: 'partial',
          matchedWords: phrase.indexes,
          score: 360 + tokens.length * 10 + phrase.occurrences * 4,
        }
      : null;
  }

  if (matchMode === 'auto' || matchMode === 'phrase' || matchMode === 'exact') {
    const phrase = findPhrase(entry.words, tokens, 'exact');
    if (phrase) {
      return {
        matchType: 'phrase',
        matchedWords: phrase.indexes,
        score: 520 + tokens.length * 20 + phrase.occurrences * 5,
      };
    }

    if (matchMode === 'auto') {
      const allWords = findAllWords(entry.words, tokens, 'exact');
      if (allWords) {
        return {
          matchType: 'all-words',
          matchedWords: allWords.indexes,
          score: 320 + allWords.occurrences * 3,
        };
      }
    }
  }

  return null;
}

function searchAyahs(
  tokens: IndexedWord[],
  matchMode: SearchMatchMode,
): ScoredAyah[] {
  if (!tokens.length) return [];

  const results: ScoredAyah[] = [];

  for (const entry of getAyahIndex()) {
    const match = matchAyah(entry, tokens, matchMode);
    if (!match) continue;

    results.push({
      type: 'ayah',
      surahNumber: entry.surahNumber,
      surahName: entry.surahName,
      surahEnglishName: entry.surahEnglishName,
      ayahNumber: entry.ayahNumber,
      text: entry.text,
      page: entry.page,
      juz: entry.juz,
      matchType: match.matchType,
      matchedWords: match.matchedWords,
      score: match.score,
    });
  }

  return results.sort(
    (a, b) =>
      b.score - a.score ||
      a.surahNumber - b.surahNumber ||
      a.ayahNumber - b.ayahNumber,
  );
}

function referenceResult(reference: SearchReference): ScoredAyah | null {
  const entry = getAyahByReference(reference.surah, reference.ayah);
  if (!entry) return null;

  return {
    type: 'ayah',
    surahNumber: entry.surahNumber,
    surahName: entry.surahName,
    surahEnglishName: entry.surahEnglishName,
    ayahNumber: entry.ayahNumber,
    text: entry.text,
    page: entry.page,
    juz: entry.juz,
    matchType: 'reference',
    matchedWords: [],
    score: 1000,
  };
}

export type SearchOptions = {
  mode?: SearchMode;
  matchMode?: SearchMatchMode;
  limit?: number;
  offset?: number;
};

const SEARCH_LIMIT_MAX = 50;

export function searchQuran(rawQuery: string, options: SearchOptions = {}): SearchResponse {
  const query = rawQuery.trim();
  const mode: SearchMode =
    options.mode === 'surah' || options.mode === 'ayah' ? options.mode : 'all';
  const matchMode: SearchMatchMode =
    options.matchMode === 'exact' ||
    options.matchMode === 'partial' ||
    options.matchMode === 'phrase'
      ? options.matchMode
      : 'auto';
  const limit = Math.min(
    SEARCH_LIMIT_MAX,
    Math.max(1, Number.isFinite(options.limit) ? Math.floor(options.limit as number) : 20),
  );
  const offset = Math.max(
    0,
    Number.isFinite(options.offset) ? Math.floor(options.offset as number) : 0,
  );

  const normalizedQuery = normalizeArabic(query);
  const arabicQuery = normalizedQuery.replace(/^سوره\s+/, '').replace(/^سورت\s+/, '');
  const latinQuery = normalizeLatin(query).replace(/^surah/, '');
  const numericQuery = /^\d{1,3}$/.test(toLatinDigits(query)) ? toLatinDigits(query) : null;
  const tokens = queryWords(query);

  // Single-letter surah names (ص، ق) are legitimate, so name matching runs even
  // for very short queries. Text search still needs at least two characters.
  const canSearchText = normalizedQuery.length >= 2;

  const reference = parseReference(query);

  const surahResults =
    mode === 'ayah'
      ? []
      : searchSurahs(arabicQuery, latinQuery, numericQuery);

  let ayahResults: ScoredAyah[] = [];

  if (mode !== 'surah') {
    if (reference) {
      const direct = referenceResult(reference);
      if (direct) ayahResults.push(direct);
    }

    if (canSearchText) {
      const textResults = searchAyahs(tokens, matchMode).filter(
        (result) =>
          !reference ||
          result.surahNumber !== reference.surah ||
          result.ayahNumber !== reference.ayah,
      );
      ayahResults = [...ayahResults, ...textResults];
    }
  }

  const referenceEntry =
    reference && mode !== 'surah'
      ? ayahResults.find((result) => result.matchType === 'reference')
      : undefined;
  const textEntries = ayahResults.filter((result) => result !== referenceEntry);
  const stripScore = (entry: ScoredAyah): SearchResult => {
    const { score, ...result } = entry;
    void score;
    return result;
  };

  const combined: SearchResult[] = [
    ...(referenceEntry ? [stripScore(referenceEntry)] : []),
    ...surahResults,
    ...textEntries.map(stripScore),
  ];

  const total = combined.length;
  const results = combined.slice(offset, offset + limit);

  return {
    query,
    normalizedQuery,
    mode,
    matchMode,
    results,
    total,
    offset,
    limit,
    hasMore: offset + results.length < total,
    reference: reference && mode !== 'surah' ? reference : null,
  };
}

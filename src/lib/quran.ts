import surahsData from '@/data/surahs.json';

export type RevelationType = 'Meccan' | 'Medinan';

export type SurahMeta = {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: RevelationType;
};

export type Ayah = {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  page: number;
  sajda: boolean | Record<string, unknown>;
};

export type Surah = SurahMeta & {
  ayahs: Ayah[];
};

/** One printed Madani mushaf page as it appears inside a single surah. */
export type AyahPage = {
  page: number;
  ayahs: Ayah[];
};

/**
 * Splits a surah into the mushaf pages it spans. Ayahs stay whole, so turning
 * a page never cuts a verse in half.
 */
export function groupAyahsByPage(ayahs: Ayah[]): AyahPage[] {
  const pages: AyahPage[] = [];

  for (const ayah of ayahs) {
    const last = pages[pages.length - 1];
    if (last && last.page === ayah.page) {
      last.ayahs.push(ayah);
    } else {
      pages.push({ page: ayah.page, ayahs: [ayah] });
    }
  }

  return pages;
}

export const surahs = surahsData as SurahMeta[];

export function getSurahMeta(number: number): SurahMeta | undefined {
  return surahs.find((surah) => surah.number === number);
}

export function getSurahPath(number: number): string {
  return `/surah/${number}`;
}

const ARABIC_DIACRITICS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;

/**
 * Characters that should survive normalization: Arabic letters (including
 * extended blocks), Latin letters, digits and whitespace. Quranic pause marks,
 * punctuation and anything decorative become spaces.
 */
const NON_WORD_CHARACTERS =
  /[^\u0621-\u064A\u0660-\u0669\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FFa-zA-Z0-9\s]/g;

/**
 * Normalizes Arabic text for forgiving search only. Original Quranic text is
 * never rewritten for display.
 *
 * The rules are deliberately conservative: diacritics, tatweel and pause marks
 * are ignored; alef/ya/ta-marbuta variants and hamza carriers are unified. No
 * letters are deleted from the middle of a word, so a search cannot silently
 * match an unrelated word.
 */
export function normalizeArabic(value: string): string {
  return value
    .replace(/\uFEFF/g, '')
    .replace(ARABIC_DIACRITICS, '')
    // A hamzated carrier followed by its own letter (ئي in إسرائيل، ؤو in
    // مسؤول) is written with a bare hamza in Uthmani text. Collapse the pair
    // before mapping the carrier so both spellings normalize identically.
    .replace(/\u0626\u064A/g, '\u064A')
    .replace(/\u0624\u0648/g, '\u0648')
    .replace(/[\u0622\u0623\u0625\u0671\u0672\u0673]/g, 'ا')
    .replace(/\u0649/g, 'ي')
    .replace(/\u0629/g, 'ه')
    .replace(/\u0624/g, 'و')
    .replace(/\u0626/g, 'ي')
    // Uthmani text often writes a bare hamza where modern spelling uses a
    // carrier (القرءان / القرآن، إسرءيل / إسرائيل). Dropping the bare hamza
    // unifies both spellings without removing the carrier letters.
    .replace(/\u0621/g, '')
    .replace(/\u0640/g, '')
    .replace(NON_WORD_CHARACTERS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Variant used for Uthmani words where a dagger alef stands for a long alif
 * (الصٰبرين، السماوات، الرحمٰن). Expanding it before normalization lets a
 * modern-spelling query match the printed Uthmani form.
 */
export function normalizeArabicWithAlef(value: string): string {
  return normalizeArabic(value.replace(/\u0670/g, 'ا'));
}

/**
 * Modern-spelling variant. Uthmani writes words such as الصلوة/الزكوة/الحيوة
 * with waw + dagger alef where modern spelling uses a plain alef
 * (الصلاة/الزكاة/الحياة). This is a separate index form, so the original
 * spelling stays searchable and unrelated waw words such as وجوه are not
 * conflated with جاءه.
 */
export function normalizeArabicModern(value: string): string {
  return normalizeArabic(
    value.replace(/\u0648\u0670/g, 'ا').replace(/\u0670/g, 'ا'),
  ).replace(/اا/g, 'ا');
}

/**
 * Latin normalization for English/Arabic-transliteration surah search.
 * Hyphens, apostrophes, doubled vowels and common transliteration pairs are
 * collapsed so "Al-Baqarah", "al baqara" and "Baqara" find the same surah.
 */
export function normalizeLatin(value: string): string {
  // Latin names are short; the caller decides whether fuzzy matching is safe.
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/sh/g, 's')
    .replace(/q/g, 'k')
    .replace(/[^a-z0-9]/g, '');
}

const BASMALA_WORDS = ['بسم', 'الله', 'الرحمن', 'الرحيم'];

/** Removes the basmala that the API prepends to the first ayah of every surah. */
export function stripBasmala(text: string, surahNumber: number, ayahNumber: number): string {
  let value = text.replace(/^\uFEFF/, '').trim();

  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return value;

  const words = value.split(/\s+/);
  const opening = words.slice(0, BASMALA_WORDS.length).map(normalizeArabic).join(' ');

  if (opening === BASMALA_WORDS.join(' ')) {
    value = words.slice(BASMALA_WORDS.length).join(' ').trim();
  }

  return value;
}

export function hasBasmala(surahNumber: number): boolean {
  return surahNumber !== 1 && surahNumber !== 9;
}

export function revelationLabel(type: RevelationType): string {
  return type === 'Meccan' ? 'مكية' : 'مدنية';
}

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}

export function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '٠:٠٠';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${toArabicDigits(minutes)}:${toArabicDigits(rest.toString().padStart(2, '0'))}`;
}

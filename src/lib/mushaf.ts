import 'server-only';

import type { Metadata } from 'next';
import quranData from '@/data/quran.json';
import { getSurahMeta, toArabicDigits, type Ayah } from './quran';
import {
  MUSHAF_IMAGE_SIZE,
  MUSHAF_PAGE_COUNT,
  mushafPageImageUrl,
  mushafPagePath,
  type MushafVariant,
} from './mushaf-pages';

export { MUSHAF_PAGE_COUNT, mushafPageImageUrl };
export type { MushafVariant } from './mushaf-pages';

export type MushafPageSurah = {
  number: number;
  name: string;
  fromAyah: number;
  toAyah: number;
};

export type MushafPageMeta = {
  page: number;
  juz: number;
  surahs: MushafPageSurah[];
  firstAyah: { surah: number; ayah: number };
};

type QuranSurah = { number: number; ayahs: Ayah[] };

const quran = quranData as unknown as Record<string, QuranSurah>;

type PageBuild = {
  juz: number;
  surahs: Map<number, MushafPageSurah>;
  firstAyah: { surah: number; ayah: number };
};

let pageIndex: Map<number, MushafPageMeta> | null = null;
let surahStartPages: { number: number; name: string; page: number }[] | null = null;
let juzStartPages: { juz: number; page: number }[] | null = null;

function buildIndexes() {
  if (pageIndex) return;

  const pages = new Map<number, PageBuild>();
  const surahStarts: { number: number; name: string; page: number }[] = [];
  const juzStarts = new Map<number, number>();

  const surahList = Object.values(quran).sort((a, b) => a.number - b.number);

  for (const surah of surahList) {
    const meta = getSurahMeta(surah.number);

    for (const ayah of surah.ayahs) {
      if (!juzStarts.has(ayah.juz)) juzStarts.set(ayah.juz, ayah.page);

      let entry = pages.get(ayah.page);
      if (!entry) {
        entry = {
          juz: ayah.juz,
          surahs: new Map(),
          firstAyah: { surah: surah.number, ayah: ayah.numberInSurah },
        };
        pages.set(ayah.page, entry);
      } else if (ayah.juz < entry.juz) {
        entry.juz = ayah.juz;
      }

      let pageSurah = entry.surahs.get(surah.number);
      if (!pageSurah) {
        pageSurah = {
          number: surah.number,
          name: meta?.name ?? '',
          fromAyah: ayah.numberInSurah,
          toAyah: ayah.numberInSurah,
        };
        entry.surahs.set(surah.number, pageSurah);
      } else {
        pageSurah.toAyah = ayah.numberInSurah;
      }

      if (ayah.numberInSurah === 1) {
        surahStarts.push({
          number: surah.number,
          name: meta?.name ?? '',
          page: ayah.page,
        });
      }
    }
  }

  pageIndex = new Map(
    [...pages.entries()]
      .sort(([a], [b]) => a - b)
      .map(([page, entry]) => [
        page,
        {
          page,
          juz: entry.juz,
          surahs: [...entry.surahs.values()],
          firstAyah: entry.firstAyah,
        },
      ]),
  );

  surahStartPages = surahStarts.sort((a, b) => a.number - b.number);
  juzStartPages = [...juzStarts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([juz, page]) => ({ juz, page }));
}

export function isMushafPage(page: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= MUSHAF_PAGE_COUNT;
}

export function getMushafPageMeta(page: number): MushafPageMeta | undefined {
  buildIndexes();
  return pageIndex?.get(page);
}

/**
 * Shared metadata for the plain and colour-coded mushaf pages. Social previews
 * use the page image itself so a shared link is recognisable before it opens.
 */
export function getMushafPageMetadata(
  page: number,
  variant: MushafVariant = 'plain',
): Metadata | null {
  const meta = getMushafPageMeta(page);
  if (!meta) return null;

  const isTajweed = variant === 'tajweed';
  const surahNames = meta.surahs.map((surah) => `سورة ${surah.name}`).join(' و');
  const pageLabel = toArabicDigits(page);
  const juzLabel = toArabicDigits(meta.juz);

  const title = isTajweed
    ? `صفحة ${pageLabel} من المصحف الملون — ${surahNames}`
    : `صفحة ${pageLabel} — ${surahNames}`;
  const description = isTajweed
    ? `صفحة ${pageLabel} من المصحف الملون بأحكام التجويد — ${surahNames}، الجزء ${juzLabel}. اقرأ الصفحة بألوان التجويد كما في مصحف مجمع الملك فهد، واستمع لكل آياتها.`
    : `صفحة ${pageLabel} من المصحف الشريف بالرسم العثماني — ${surahNames}، الجزء ${juzLabel}. اقرأها كما في المصحف المطبوع، أو افتح وضع القراءة والاستماع.`;
  const image = mushafPageImageUrl(page, variant, 'light');
  const imageSize = MUSHAF_IMAGE_SIZE[variant];
  const imageAlt = isTajweed
    ? `صفحة ${pageLabel} من المصحف الملون بأحكام التجويد — ${surahNames}`
    : `صفحة ${pageLabel} من المصحف الشريف — ${surahNames}`;
  const socialTitle = `${title} | مشكاة`;
  const path = mushafPagePath(page, variant);

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: socialTitle,
      description,
      url: path,
      siteName: 'مشكاة',
      locale: 'ar_AR',
      type: 'article',
      images: [
        {
          url: image,
          width: imageSize.width,
          height: imageSize.height,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
  };
}

export function getSurahStartPages(): { number: number; name: string; page: number }[] {
  buildIndexes();
  return surahStartPages ?? [];
}

export function getJuzStartPages(): { juz: number; page: number }[] {
  buildIndexes();
  return juzStartPages ?? [];
}

/** Page that contains the first ayah of a surah — used by the reading toolbar. */
export function getSurahStartPage(surahNumber: number): number | undefined {
  buildIndexes();
  return surahStartPages?.find((surah) => surah.number === surahNumber)?.page;
}

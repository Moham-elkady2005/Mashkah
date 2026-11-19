import pageData from '@/data/mushaf-pages.json';
import { getSurahMeta } from './quran';

/** The Madani mushaf used by this project has exactly 604 pages. */
export const MUSHAF_PAGE_COUNT = 604;

/** `plain` is the black-and-white printed page; `tajweed` is the colour-coded one. */
export type MushafVariant = 'plain' | 'tajweed';

export type MushafTheme = 'light' | 'dark';

/**
 * The plain set is 700x1055. The coloured set uses a 1080x2160 sheet so the
 * whole Madani page fits a phone screen without changing scale between pages.
 */
export const MUSHAF_IMAGE_SIZE = {
  plain: { width: 700, height: 1055 },
  tajweed: { width: 1080, height: 2160 },
} as const;

/** Pinned commits keep an already-shared page image from changing under a link. */
const PLAIN_IMAGE_BASE =
  'https://cdn.jsdelivr.net/gh/taulujas-png/quran-mushaf@2dfb14315b103c3d5ebea1de1079bfb2d828352a';
const TAJWEED_IMAGE_BASE =
  'https://cdn.jsdelivr.net/gh/SakinaDevGroup/mushaf-tajweed-cdn@3980ea94c03db158c3f18c80ecbc08e64f699abf';

/**
 * One ayah on a printed mushaf page. `global` is the 1..6236 number used by
 * the verse-by-verse audio CDN.
 */
export type MushafPageAyah = {
  global: number;
  surah: number;
  surahName: string;
  ayah: number;
};

type PageRow = [global: number, surah: number, ayah: number];

const pages = pageData as unknown as Record<string, PageRow[]>;

/**
 * Ayahs of one printed page, in mushaf order. This compact index is safe to
 * import from client components (it carries no Quran text), which lets the
 * audio player queue the next page without a round-trip.
 */
export function getMushafPageAyahs(page: number): MushafPageAyah[] {
  const rows = pages[String(page)];
  if (!rows) return [];

  return rows.map(([global, surah, ayah]) => ({
    global,
    surah,
    surahName: getSurahMeta(surah)?.name ?? '',
    ayah,
  }));
}

/** Image URL for a page in either the plain or the colour-coded mushaf. */
export function mushafPageImageUrl(
  page: number,
  variant: MushafVariant = 'plain',
  theme: MushafTheme = 'light',
): string {
  if (variant === 'tajweed') {
    return `${TAJWEED_IMAGE_BASE}/${theme === 'dark' ? 'dark' : 'light'}/p${page}.png`;
  }

  return `${PLAIN_IMAGE_BASE}/${String(page).padStart(3, '0')}.png`;
}

/** Canonical path for a page in either mushaf variant. */
export function mushafPagePath(page: number, variant: MushafVariant = 'plain'): string {
  return variant === 'tajweed' ? `/mushaf/tajweed/${page}` : `/mushaf/${page}`;
}

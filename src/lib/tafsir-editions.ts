/**
 * Tafsir editions offered in the ayah study panel.
 *
 * Kept apart from `lib/study.ts` so the client can render the selector without
 * pulling in the multi-megabyte datasets or any server-only module.
 *
 * The texts are downloaded once by `scripts/fetch-tafsir.mjs` into
 * `public/tafsir/<id>/<surah>.json`, so the reader never calls a third-party
 * API while browsing.
 */
export type TafsirEdition = {
  id: string;
  /** Short label used in the selector chip. */
  name: string;
  /** Full title shown above the text. */
  fullName: string;
  author: string;
  /** One line on what makes this edition different. */
  note: string;
};

export const TAFSIR_EDITIONS: TafsirEdition[] = [
  {
    id: 'muyassar',
    name: 'الميسر',
    fullName: 'التفسير الميسر',
    author: 'مجمع الملك فهد لطباعة المصحف الشريف',
    note: 'أقرب العبارات وأيسرها، مناسب للقراءة السريعة',
  },
  {
    id: 'saadi',
    name: 'السعدي',
    fullName: 'تفسير السعدي (تيسير الكريم الرحمن)',
    author: 'عبد الرحمن بن ناصر السعدي',
    note: 'يغلب عليه التدبّر والتوجيه التربوي',
  },
  {
    id: 'baghawi',
    name: 'البغوي',
    fullName: 'تفسير البغوي (معالم التنزيل)',
    author: 'الحسين بن مسعود البغوي',
    note: 'يجمع أقوال السلف بأسانيد كثيرة',
  },
  {
    id: 'ibn-kathir',
    name: 'ابن كثير',
    fullName: 'تفسير ابن كثير (تفسير القرآن العظيم)',
    author: 'إسماعيل بن عمر ابن كثير',
    note: 'التفسير بالمأثور: يفسّر القرآن بالقرآن وبالحديث',
  },
];

export const DEFAULT_TAFSIR_EDITION = TAFSIR_EDITIONS[0].id;

export function getTafsirEdition(id: string | null | undefined): TafsirEdition | undefined {
  return TAFSIR_EDITIONS.find((edition) => edition.id === id);
}

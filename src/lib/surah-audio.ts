export type SurahAudioReciter = {
  id: string;
  name: string;
  englishName: string;
  style: 'مرتّل' | 'مجوّد';
  /** Audio quality offered by the source, in kbps. */
  bitrate: number;
  /** Surah numbers that have a complete recitation. */
  surahs: readonly number[];
  sourceName: string;
  sourceUrl: string;
};

/**
 * Reciters whose only public recordings are complete surahs rather than
 * verse-by-verse files. They live outside the main reciter list because the
 * reading player is built around per-ayah audio.
 */
export const surahAudioReciters: SurahAudioReciter[] = [
  {
    id: 'omar-diaa-al-din',
    name: 'عمر ضياء الدين',
    englishName: 'Omar Diaa al-Din',
    style: 'مرتّل',
    bitrate: 320,
    surahs: [
      2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15, 17, 18, 19, 20, 23, 24, 25, 29, 31, 32, 33, 34,
      35, 36, 37, 38, 40, 41, 44, 46, 47, 49, 50, 53, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64,
      66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78,
    ],
    sourceName: 'Way2Quran',
    sourceUrl: 'https://way2quran.com/ar/reciters/omar-diaa-al-din',
  },
];

const SURAH_AUDIO_BASE = 'https://media.way2quran.com';

export function getSurahAudioReciter(id: string): SurahAudioReciter | undefined {
  return surahAudioReciters.find((reciter) => reciter.id === id);
}

export function getSurahAudioUrl(reciter: SurahAudioReciter, surahNumber: number): string {
  return `${SURAH_AUDIO_BASE}/${reciter.id}/hafs-an-asim/${String(surahNumber).padStart(3, '0')}.mp3`;
}

export function hasSurahAudio(reciter: SurahAudioReciter, surahNumber: number): boolean {
  return reciter.surahs.includes(surahNumber);
}

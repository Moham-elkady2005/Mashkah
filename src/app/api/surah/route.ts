import { fetchSurah, isValidSurahNumber } from '@/lib/api';

/**
 * Returns the ayah text for one surah. Used by the tarteel trainer, which
 * fetches the selected surah on the client instead of bundling all 6236 ayahs.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const number = Number(searchParams.get('number'));

  if (!isValidSurahNumber(number)) {
    return Response.json({ error: 'رقم السورة غير صحيح' }, { status: 400 });
  }

  const surah = await fetchSurah(number);

  return Response.json(
    {
      number: surah.number,
      name: surah.name,
      total: surah.ayahs.length,
      ayahs: surah.ayahs.map((ayah) => ({
        number: ayah.number,
        numberInSurah: ayah.numberInSurah,
        text: ayah.text,
      })),
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=86400, s-maxage=31536000',
      },
    },
  );
}

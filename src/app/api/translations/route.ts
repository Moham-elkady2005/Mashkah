import { getSurahTranslations } from '@/lib/study';

/**
 * Returns the English translation of every ayah in a surah. Loaded lazily when
 * the reader turns on the translation mode, so the default mushaf view stays
 * light.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const surah = Number(searchParams.get('surah'));

  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    return Response.json({ error: 'طلب غير صحيح' }, { status: 400 });
  }

  return Response.json(
    { translations: getSurahTranslations(surah) },
    {
      // Committed with the Quran text, so the payload is immutable per deploy.
      headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000' },
    },
  );
}

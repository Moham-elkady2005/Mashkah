import { getAyahStudy } from '@/lib/study';

/**
 * Serves the tafsir and translation for a single ayah. The reading UI opens the
 * study panel on demand, so only the ayah being read is transferred instead of a
 * whole surah.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const surah = Number(searchParams.get('surah'));
  const ayah = Number(searchParams.get('ayah'));

  if (
    !Number.isInteger(surah) ||
    surah < 1 ||
    surah > 114 ||
    !Number.isInteger(ayah) ||
    ayah < 1
  ) {
    return Response.json({ error: 'طلب غير صحيح' }, { status: 400 });
  }

  const study = getAyahStudy(surah, ayah);

  return Response.json(study, {
    // The datasets are committed with the Quran text, so a response for a given
    // ayah never changes between deploys.
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000' },
  });
}

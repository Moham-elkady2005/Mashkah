import { searchHadiths } from '@/lib/hadith';

/**
 * Search endpoint for the hadith library. The dataset lives in the repo, so
 * this only filters in memory and never calls a third party.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const collection = searchParams.get('collection') ?? undefined;

  if (q.length < 2) {
    return Response.json({ results: [] });
  }

  const results = searchHadiths(q, collection, 30).map(({ hadith, collection: book, chapter }) => ({
    id: hadith.id,
    collection: book.id,
    collectionTitle: book.title,
    chapter: chapter.number,
    chapterTitle: chapter.title,
    number: hadith.number,
    text: hadith.text,
  }));

  return Response.json(
    { results },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      },
    },
  );
}

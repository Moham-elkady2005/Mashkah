import { NextResponse, type NextRequest } from 'next/server';
import { searchQuran } from '@/lib/search';
import type { SearchMatchMode, SearchMode } from '@/lib/search-types';

const MODES: SearchMode[] = ['all', 'surah', 'ayah'];
const MATCH_MODES: SearchMatchMode[] = ['auto', 'exact', 'partial', 'phrase'];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = params.get('q')?.trim() ?? '';
  const modeParam = params.get('mode') as SearchMode | null;
  const matchParam = params.get('match') as SearchMatchMode | null;

  const response = searchQuran(query, {
    mode: modeParam && MODES.includes(modeParam) ? modeParam : 'all',
    matchMode: matchParam && MATCH_MODES.includes(matchParam) ? matchParam : 'auto',
    limit: Number(params.get('limit') ?? 20),
    offset: Number(params.get('offset') ?? 0),
  });

  return NextResponse.json(response, {
    headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' },
  });
}

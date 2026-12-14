'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SearchIcon } from '@/components/icons';
import { toArabicDigits } from '@/lib/quran';

type SearchHit = {
  id: string;
  collection: string;
  collectionTitle: string;
  chapter: number;
  chapterTitle: string;
  number: number;
  text: string;
};

type SearchState = 'idle' | 'loading' | 'done' | 'error';

export function HadithSearch({
  collectionId,
  placeholder = 'ابحث في الأحاديث… مثل: الأعمال بالنيات',
}: {
  collectionId?: string;
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>('idle');
  const [results, setResults] = useState<SearchHit[]>([]);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  const search = (value: string) => {
    const text = value.trim();

    controllerRef.current?.abort();

    if (text.length < 2) {
      setResults([]);
      setState('idle');
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setState('loading');

    const params = new URLSearchParams({ q: text });
    if (collectionId) params.set('collection', collectionId);

    fetch(`/api/hadith?${params.toString()}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر البحث');
        return response.json() as Promise<{ results: SearchHit[] }>;
      })
      .then((payload) => {
        setResults(payload.results);
        setState('done');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState('error');
      });
  };

  return (
    <div className="surface-card mt-6 p-4 sm:p-5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          search(query);
        }}
        className="flex items-center gap-2"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
          <SearchIcon size={18} />
        </span>
        <label htmlFor="hadith-search" className="sr-only">
          البحث في الأحاديث
        </label>
        <input
          id="hadith-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-muted/70 focus:border-accent"
        />
        <button
          type="submit"
          className="rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          بحث
        </button>
      </form>

      {state === 'loading' ? (
        <div className="mt-4 space-y-2" aria-label="جارٍ البحث">
          <div className="h-20 animate-pulse rounded-xl bg-foreground/[0.06]" />
          <div className="h-20 animate-pulse rounded-xl bg-foreground/[0.06]" />
        </div>
      ) : null}

      {state === 'error' ? (
        <p className="mt-4 rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-xs text-muted">
          تعذر إتمام البحث. جرّب مرة أخرى.
        </p>
      ) : null}

      {state === 'done' && results.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-xs leading-6 text-muted">
          لم نجد حديثًا يطابق «{query.trim()}». جرّب كلمة واحدة من متن الحديث.
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {results.map((hit) => (
            <li key={hit.id}>
              <Link
                href={`/hadith/${hit.collection}/${hit.chapter}#hadith-${hit.id}`}
                className="block rounded-xl border border-border/80 px-4 py-3.5 transition-colors hover:border-accent/40 hover:bg-foreground/[0.03]"
              >
                <p className="text-[10px] text-muted">
                  {hit.collectionTitle} · {hit.chapterTitle} · حديث{' '}
                  {toArabicDigits(hit.number)}
                </p>
                <p className="mt-1.5 line-clamp-3 text-[13px] leading-7 text-foreground/90">
                  {hit.text}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {state === 'done' && results.length > 0 ? (
        <p className="mt-3 text-[10px] text-muted">
          تظهر أول {toArabicDigits(results.length)} نتيجة. أضف كلمة أخرى لتضييق البحث.
        </p>
      ) : null}
    </div>
  );
}

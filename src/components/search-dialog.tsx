'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BookOpenIcon, CloseIcon, SearchIcon } from '@/components/icons';
import { AyahStar } from '@/components/ornaments';
import { toArabicDigits } from '@/lib/quran';
import {
  resultPath,
  searchHref,
  type SearchResponse,
  type SearchResult,
} from '@/lib/search-types';
import { HighlightedAyah } from './search/highlighted-ayah';

type SearchDialogProps = {
  open: boolean;
  onClose: () => void;
};

const DEBOUNCE_MS = 220;

export function SearchDialog({ open, onClose }: SearchDialogProps) {
  if (!open) return null;

  return <SearchDialogPanel onClose={onClose} />;
}

function SearchDialogPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<SearchResponse | null>(null);

  const trimmed = query.trim();
  const results = response?.query === trimmed ? response.results : [];
  const loading = trimmed.length >= 2 && response?.query !== trimmed;
  const showHint = trimmed.length < 2;
  const showEmpty = !showHint && !loading && results.length === 0;

  // Focus the field and lock background scrolling while the dialog is mounted.
  useEffect(() => {
    const focusId = window.setTimeout(() => inputRef.current?.focus(), 60);
    document.body.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(focusId);
      document.body.style.overflow = '';
    };
  }, []);

  // Escape closes the dialog (a11y).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Debounced search against the server so the mushaf never reaches the client.
  useEffect(() => {
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      try {
        const searchResponse = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        if (!searchResponse.ok) return;

        const data = (await searchResponse.json()) as SearchResponse;
        setResponse(data);
      } catch {
        // Aborted or network error — a newer keystroke will retry.
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [trimmed]);

  const openResult = (result: SearchResult) => {
    onClose();
    router.push(resultPath(result));
  };

  const openFullSearch = () => {
    onClose();
    router.push(searchHref({ query: trimmed }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="البحث في القرآن الكريم"
    >
      <button
        type="button"
        aria-label="إغلاق البحث"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/40 backdrop-blur-sm"
      />

      <div className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <SearchIcon size={18} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (results.length > 0) openResult(results[0]);
              else if (trimmed) openFullSearch();
            }}
            dir="auto"
            placeholder="ابحث بكلمة، عبارة، اسم سورة، أو 2:255…"
            aria-label="نص البحث"
            className="h-14 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            title="إغلاق (Esc)"
            className="icon-btn size-9"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2" aria-live="polite">
          {showHint ? (
            <div className="px-3 py-6 text-center">
              <p className="text-sm text-muted">
                ابحث بكلمة أو عبارة، باسم السورة أو رقمها، أو انتقل مباشرة إلى آية
                مثل «2:255».
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {['الصبر', 'الكهف', '2:255'].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setQuery(example)}
                    className="chip transition-colors hover:border-accent/50 hover:text-foreground"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {loading ? (
            <p className="px-3 py-6 text-center text-sm text-muted" role="status">
              جارٍ البحث…
            </p>
          ) : null}

          {showEmpty ? (
            <p className="px-3 py-6 text-center text-sm text-muted">
              لا توجد نتائج مطابقة لـ «{trimmed}». جرّب كلمة أخرى أو ابحث بدون
              تشكيل.
            </p>
          ) : null}

          {results.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {results.map((result) => (
                <li key={resultPath(result)}>
                  <button
                    type="button"
                    onClick={() => openResult(result)}
                    className="w-full rounded-2xl px-3 py-3 text-right transition-colors hover:bg-foreground/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                  >
                    {result.type === 'surah' ? (
                      <span className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <AyahStar
                            value={result.number}
                            muted
                            className="size-8 shrink-0 text-primary"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-primary">
                              سورة {result.name}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-muted">
                              {result.englishName} · صفحة{' '}
                              {toArabicDigits(result.page)}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {toArabicDigits(result.numberOfAyahs)} آية
                        </span>
                      </span>
                    ) : (
                      <span className="flex flex-col gap-1.5">
                        <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-accent">
                          <BookOpenIcon size={14} />
                          سورة {result.surahName} — الآية{' '}
                          {toArabicDigits(result.ayahNumber)}
                          <span className="font-normal text-muted">
                            · صفحة {toArabicDigits(result.page)}
                          </span>
                        </span>
                        <span className="quran-text line-clamp-2 block text-base leading-relaxed text-foreground">
                          <HighlightedAyah
                            text={result.text}
                            matchedWords={result.matchedWords}
                          />
                        </span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[11px] text-muted">
          <span className="flex items-center gap-2">
            {trimmed ? (
              <button
                type="button"
                onClick={openFullSearch}
                className="font-medium text-accent hover:underline"
              >
                عرض كل النتائج في صفحة البحث
              </button>
            ) : (
              <span>
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5">
                  Enter
                </kbd>{' '}
                لفتح أفضل نتيجة
              </span>
            )}
          </span>
          <span>
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5">
              Esc
            </kbd>{' '}
            إغلاق
          </span>
        </div>
      </div>
    </div>
  );
}

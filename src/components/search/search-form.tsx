'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';
import { CloseIcon, SearchIcon } from '@/components/icons';
import {
  searchHref,
  type SearchMatchMode,
  type SearchMode,
} from '@/lib/search-types';

type SearchFormProps = {
  initialQuery: string;
  mode: SearchMode;
  matchMode: SearchMatchMode;
};

const DEBOUNCE_MS = 450;

export function SearchForm({ initialQuery, mode, matchMode }: SearchFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [syncedQuery, setSyncedQuery] = useState(initialQuery);
  const [lastRequested, setLastRequested] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Follow back/forward navigation without overwriting text the user is
  // actively typing while a previous request is still in flight.
  if (syncedQuery !== initialQuery) {
    setSyncedQuery(initialQuery);
    if (lastRequested !== initialQuery) setQuery(initialQuery);
  }

  // Live search: update the URL after a short pause so results stay shareable
  // and the server remains the single source of truth.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === initialQuery.trim()) return;

    const timeoutId = window.setTimeout(() => {
      setLastRequested(trimmed);
      startTransition(() => {
        router.replace(searchHref({ query: trimmed, mode, matchMode }), {
          scroll: false,
        });
      });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [query, initialQuery, mode, matchMode, router]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    setLastRequested(trimmed);
    startTransition(() => {
      router.push(searchHref({ query: trimmed, mode, matchMode }));
    });
  };

  const clear = () => {
    setQuery('');
    setLastRequested('');
    inputRef.current?.focus();
    startTransition(() => {
      router.replace(searchHref({ mode, matchMode }), { scroll: false });
    });
  };

  return (
    <form
      role="search"
      action="/search"
      method="get"
      onSubmit={submit}
      className="relative"
    >
      {mode !== 'all' ? <input type="hidden" name="mode" value={mode} /> : null}
      {matchMode !== 'auto' ? (
        <input type="hidden" name="match" value={matchMode} />
      ) : null}

      <label className="relative block">
        <span className="sr-only">ابحث في القرآن الكريم</span>
        <SearchIcon
          size={22}
          className="pointer-events-none absolute start-5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          ref={inputRef}
          type="search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          dir="auto"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="ابحث بكلمة، عبارة، اسم سورة، أو ٢:٢٥٥…"
          className="h-16 w-full rounded-2xl border border-border bg-surface pe-28 ps-14 text-base text-foreground shadow-soft outline-none transition-colors placeholder:text-muted/65 focus:border-accent/60 focus-visible:ring-2 focus-visible:ring-accent/25 sm:h-[4.5rem] sm:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
      </label>

      <div className="absolute end-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {query ? (
          <button
            type="button"
            onClick={clear}
            className="icon-btn size-9"
            aria-label="مسح البحث"
            title="مسح البحث"
          >
            <CloseIcon size={16} />
          </button>
        ) : null}

        <button
          type="submit"
          className="btn btn-primary !px-5 !py-3 text-sm"
          aria-busy={isPending}
        >
          {isPending ? (
            <span
              className="size-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground"
              aria-hidden="true"
            />
          ) : (
            <SearchIcon size={17} />
          )}
          بحث
        </button>
      </div>
    </form>
  );
}

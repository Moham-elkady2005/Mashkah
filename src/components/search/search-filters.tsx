import Link from 'next/link';
import {
  searchHref,
  type SearchMatchMode,
  type SearchMode,
} from '@/lib/search-types';

type SearchFiltersProps = {
  query: string;
  mode: SearchMode;
  matchMode: SearchMatchMode;
};

const modeOptions: { value: SearchMode; label: string; hint: string }[] = [
  { value: 'all', label: 'كل شيء', hint: 'سور وآيات' },
  { value: 'surah', label: 'السور', hint: 'بالاسم أو الرقم' },
  { value: 'ayah', label: 'الآيات', hint: 'كلمة أو عبارة' },
];

const matchOptions: { value: SearchMatchMode; label: string }[] = [
  { value: 'auto', label: 'تلقائي' },
  { value: 'exact', label: 'كلمة كاملة' },
  { value: 'partial', label: 'جزء من كلمة' },
  { value: 'phrase', label: 'عبارة متتالية' },
];

export function SearchFilters({ query, mode, matchMode }: SearchFiltersProps) {
  return (
    <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-surface/70 p-3.5 sm:p-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <span className="shrink-0 text-[11px] font-medium text-muted">نطاق البحث</span>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {modeOptions.map((option) => {
            const active = option.value === mode;
            return (
              <Link
                key={option.value}
                href={searchHref({ query, mode: option.value, matchMode })}
                scroll={false}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted hover:border-accent/50 hover:text-foreground'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="font-medium">{option.label}</span>
                <span
                  className={`text-[10px] ${
                    active ? 'text-primary-foreground/70' : 'text-muted/70'
                  }`}
                >
                  {option.hint}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {mode !== 'surah' ? (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <span className="shrink-0 text-[11px] font-medium text-muted">
            طريقة المطابقة
          </span>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {matchOptions.map((option) => {
              const active = option.value === matchMode;
              return (
                <Link
                  key={option.value}
                  href={searchHref({ query, mode, matchMode: option.value })}
                  scroll={false}
                  className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-accent/60 bg-accent/15 text-accent'
                      : 'border-border bg-background text-muted hover:border-accent/50 hover:text-foreground'
                  }`}
                  aria-current={active ? 'true' : undefined}
                >
                  {option.label}
                </Link>
              );
            })}
          </div>
          <span className="text-[10px] text-muted/70 sm:ms-auto">
            العبارة المتتالية تطابق الكلمات الملاصقة فقط
          </span>
        </div>
      ) : null}
    </div>
  );
}

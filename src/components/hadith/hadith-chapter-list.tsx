'use client';

import { useState } from 'react';
import { ChevronDownIcon } from '@/components/icons';
import type { Hadith } from '@/lib/hadith-types';
import { toArabicDigits } from '@/lib/quran';
import { HadithCard } from './hadith-card';

const PAGE_SIZE = 25;

export function HadithChapterList({
  hadiths,
  collectionTitle,
}: {
  hadiths: Hadith[];
  collectionTitle: string;
}) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  const shown = hadiths.slice(0, visible);
  const remaining = hadiths.length - shown.length;

  return (
    <div className="mt-6 space-y-3">
      {shown.map((hadith) => (
        <HadithCard key={hadith.id} hadith={hadith} collectionTitle={collectionTitle} />
      ))}

      {remaining > 0 ? (
        <div className="flex flex-col items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setVisible((value) => value + PAGE_SIZE)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-primary"
          >
            <ChevronDownIcon size={14} />
            عرض المزيد
          </button>
          <p className="text-[10px] text-muted">
            ظاهر {toArabicDigits(shown.length)} من {toArabicDigits(hadiths.length)} حديثًا
          </p>
        </div>
      ) : (
        <p className="pt-2 text-center text-[10px] text-muted">
          نهاية الباب — {toArabicDigits(hadiths.length)} حديثًا
        </p>
      )}
    </div>
  );
}

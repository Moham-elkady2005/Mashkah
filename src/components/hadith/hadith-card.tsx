'use client';

import { useState } from 'react';
import { CheckIcon, CopyIcon, ShareIcon } from '@/components/icons';
import type { Hadith } from '@/lib/hadith-types';
import { toArabicDigits } from '@/lib/quran';

export function HadithCard({
  hadith,
  collectionTitle,
}: {
  hadith: Hadith;
  collectionTitle: string;
}) {
  const [copied, setCopied] = useState(false);
  const footer = `${collectionTitle} · حديث ${toArabicDigits(hadith.number)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${hadith.text}\n\n— ${footer}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be unavailable; the text is still selectable.
    }
  };

  const share = async () => {
    const text = `${hadith.text}\n\n— ${footer}`;

    if (navigator.share) {
      try {
        await navigator.share({ text, title: footer });
        return;
      } catch {
        return;
      }
    }

    await copy();
  };

  return (
    <article
      id={`hadith-${hadith.id}`}
      className="surface-card scroll-mt-28 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full border border-accent/30 bg-accent/[0.07] px-3 py-1 text-[11px] font-medium text-accent">
          حديث {toArabicDigits(hadith.number)}
        </span>
        <span className="text-[10px] text-muted">{collectionTitle}</span>
      </div>

      <p className="mt-4 whitespace-pre-line text-[15px] leading-9 text-foreground/95">
        {hadith.text}
      </p>

      <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
        >
          {copied ? <CheckIcon size={12} className="text-primary" /> : <CopyIcon size={12} />}
          {copied ? 'تم النسخ' : 'نسخ'}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
        >
          <ShareIcon size={12} />
          مشاركة
        </button>
        <a
          href={`#hadith-${hadith.id}`}
          className="ms-auto text-[10px] text-muted/70 transition-colors hover:text-primary"
        >
          رابط الحديث
        </a>
      </div>
    </article>
  );
}

'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BookmarkIcon,
  BookOpenIcon,
  CheckIcon,
  CopyIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  ShareIcon,
} from '@/components/icons';
import { AyahStar } from '@/components/ornaments';
import { useSettings } from '@/components/providers';
import { stripBasmala, toArabicDigits, type Ayah, type Surah } from '@/lib/quran';
import {
  isBookmarked,
  toggleBookmark,
  useBookmarksSnapshot,
} from '@/lib/storage';
import { AyahStudyPanel, type StudyTab } from './ayah-study-panel';
import { useAudio } from './audio-provider';

type AyahListProps = {
  surah: Surah;
  memorizing?: boolean;
};

/** Cached per surah so toggling the translation mode never refetches. */
const translationCache = new Map<number, Record<number, string>>();

function useSurahTranslations(surah: number, enabled: boolean): Record<number, string> | null {
  const [data, setData] = useState<Record<number, string> | null>(
    () => translationCache.get(surah) ?? null,
  );

  useEffect(() => {
    if (!enabled || translationCache.has(surah)) return;

    const controller = new AbortController();

    fetch(`/api/translations?surah=${surah}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر تحميل الترجمة');
        return response.json() as Promise<{ translations: Record<string, string> }>;
      })
      .then((payload) => {
        const map: Record<number, string> = {};
        for (const [ayah, text] of Object.entries(payload.translations)) {
          map[Number(ayah)] = text;
        }
        translationCache.set(surah, map);
        setData(map);
      })
      .catch(() => {
        // Keep the mushaf readable without the translation.
      });

    return () => controller.abort();
  }, [enabled, surah]);

  return enabled ? data : null;
}

export function AyahList({ surah, memorizing = false }: AyahListProps) {
  const { settings } = useSettings();
  const { currentAyah, isPlaying, playAyah, toggle } = useAudio();
  const bookmarks = useBookmarksSnapshot();
  const translations = useSurahTranslations(surah.number, settings.showTranslation);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sharedKey, setSharedKey] = useState<string | null>(null);
  const [study, setStudy] = useState<{ ayah: Ayah; tab: StudyTab } | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const [wasMemorizing, setWasMemorizing] = useState(memorizing);
  const mushafRef = useRef<HTMLDivElement>(null);

  // Leaving memorisation mode resets the reveals so the next session starts
  // hidden again. Adjusting during render avoids an extra effect render.
  if (wasMemorizing !== memorizing) {
    setWasMemorizing(memorizing);
    setRevealed(new Set());
  }

  const reveal = (ayahNumber: number) => {
    setRevealed((current) => {
      if (current.has(ayahNumber)) return current;
      const next = new Set(current);
      next.add(ayahNumber);
      return next;
    });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    const rawAyah = hash.startsWith('#ayah-')
      ? hash.slice('#ayah-'.length)
      : params.get('ayah');

    if (!rawAyah || !/^\d+$/.test(rawAyah)) return;

    const findTarget = () =>
      mushafRef.current?.querySelector<HTMLElement>(`[data-ayah-number="${rawAyah}"]`);

    if (!findTarget()) return;

    let cancelled = false;
    let interacted = false;

    const markInteracted = () => {
      interacted = true;
    };

    const align = (behavior: ScrollBehavior) => {
      if (cancelled || interacted) return;

      const target = findTarget();
      if (!target) return;

      const top = target.getBoundingClientRect().top + window.scrollY - 170;
      window.scrollTo({ top, behavior });
    };

    const frame = window.requestAnimationFrame(() => align('smooth'));

    // The Arabic webfont swaps after the first paint and shifts the whole mushaf,
    // so realign once fonts are ready and the new layout has been painted (two
    // frames later) — but never after the reader starts moving.
    document.fonts?.ready
      .then(() => {
        if (cancelled || interacted) return;

        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (cancelled || interacted) return;
            align('auto');
          });
        });
      })
      .catch(() => {});

    window.addEventListener('wheel', markInteracted, { passive: true, once: true });
    window.addEventListener('touchstart', markInteracted, { passive: true, once: true });
    window.addEventListener('keydown', markInteracted, { once: true });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('wheel', markInteracted);
      window.removeEventListener('touchstart', markInteracted);
      window.removeEventListener('keydown', markInteracted);
    };
  }, []);

  useEffect(() => {
    if (!settings.autoScroll || !currentAyah || !isPlaying) return;

    const target = mushafRef.current?.querySelector<HTMLElement>(
      `[data-ayah-number="${currentAyah.numberInSurah}"]`,
    );
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const topLimit = 150;
    const bottomLimit = window.innerHeight - 170;

    if (rect.top < topLimit || rect.bottom > bottomLimit) {
      const comfortableTop = window.innerHeight * 0.38;
      window.scrollTo({
        top: rect.top + window.scrollY - comfortableTop,
        behavior: 'smooth',
      });
    }
  }, [currentAyah, isPlaying, settings.autoScroll]);

  const handleCopy = async (ayah: Ayah, text: string) => {
    const key = `${surah.number}:${ayah.numberInSurah}`;

    try {
      await navigator.clipboard.writeText(
        `${text} ﴿سورة ${surah.name} — الآية ${toArabicDigits(ayah.numberInSurah)}﴾`,
      );
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((value) => (value === key ? null : value)), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleShare = async (ayah: Ayah, text: string) => {
    const key = `${surah.number}:${ayah.numberInSurah}`;
    const url = `${window.location.origin}/surah/${surah.number}#ayah-${ayah.numberInSurah}`;
    const title = `سورة ${surah.name} — الآية ${toArabicDigits(ayah.numberInSurah)}`;

    // Native share sheet on supported devices (mostly mobile).
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text: `${text}\n${url}`, url });
        return;
      } catch (error) {
        // The user dismissing the sheet is not an error — stop quietly.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    // Desktop fallback: copy the deep link to the clipboard.
    try {
      await navigator.clipboard.writeText(url);
      setSharedKey(key);
      window.setTimeout(() => setSharedKey((value) => (value === key ? null : value)), 1600);
    } catch {
      setSharedKey(null);
    }
  };

  const handleBookmark = (ayah: Ayah, text: string) => {
    toggleBookmark({
      surah: surah.number,
      surahName: surah.name,
      ayah: ayah.numberInSurah,
      text,
    });
  };

  return (
    <div
      className="surface-card relative mt-4 px-4 py-7 sm:px-9 sm:py-9"
      style={{ '--quran-size': `${settings.fontSize}px` } as CSSProperties}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent/[0.06] to-transparent" />
        <div className="absolute inset-x-8 top-3 h-px bg-gradient-to-l from-transparent via-accent/25 to-transparent" />
      </div>
      <div className="pointer-events-none absolute inset-2 rounded-[1.35rem] border border-accent/10 sm:inset-3" />

      {memorizing ? (
        <div className="relative mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent/[0.07] px-3 py-2">
          <p className="text-[11px] font-medium text-accent">
            وضع التسميع — اضغط على الآية لإظهارها
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted">
              ظهرت {toArabicDigits(revealed.size)} من {toArabicDigits(surah.ayahs.length)}
            </span>
            <button
              type="button"
              onClick={() => setRevealed(new Set())}
              className="rounded-full border border-border px-2.5 py-1 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
            >
              إخفاء الكل
            </button>
          </div>
        </div>
      ) : null}

      <div ref={mushafRef} className="mushaf-text quran-text relative text-foreground">
        {surah.ayahs.map((ayah) => {
          const text = stripBasmala(ayah.text, surah.number, ayah.numberInSurah);
          const active = currentAyah?.numberInSurah === ayah.numberInSurah;
          const playingThisAyah = active && isPlaying;
          const key = `${surah.number}:${ayah.numberInSurah}`;
          const bookmarked = isBookmarked(bookmarks, surah.number, ayah.numberInSurah);
          const copied = copiedKey === key;
          const shared = sharedKey === key;
          const hidden = memorizing && !revealed.has(ayah.numberInSurah);
          const translation = translations?.[ayah.numberInSurah];

          return (
            <span
              key={key}
              id={`ayah-${ayah.numberInSurah}`}
              data-ayah-number={ayah.numberInSurah}
              aria-current={active ? 'true' : undefined}
              onClick={hidden ? () => reveal(ayah.numberInSurah) : undefined}
              className={`ayah-inline group relative scroll-mt-40 rounded-[0.4em] px-[0.06em] transition-colors ${
                active ? 'bg-accent/[0.13]' : 'hover:bg-foreground/[0.04]'
              } ${hidden ? 'cursor-pointer' : ''} ${
                translations ? 'mb-3 block text-right' : ''
              }`}
            >
              <span
                className={`transition-[filter] duration-300 ${
                  hidden ? 'select-none blur-[5px] group-hover:blur-[3px]' : ''
                }`}
              >
                {text}
              </span>
              <span className="relative mx-[0.14em] inline-flex translate-y-[0.14em] items-center align-middle">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    if (hidden) {
                      reveal(ayah.numberInSurah);
                      return;
                    }
                    if (active) toggle();
                    else playAyah(ayah);
                  }}
                  className={`inline-flex items-center rounded-full text-accent transition-all hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                    playingThisAyah ? 'scale-110 text-primary' : ''
                  }`}
                  aria-label={
                    playingThisAyah
                      ? `إيقاف تلاوة الآية ${toArabicDigits(ayah.numberInSurah)}`
                      : `تشغيل الآية ${toArabicDigits(ayah.numberInSurah)}`
                  }
                  title={playingThisAyah ? 'إيقاف' : 'استماع'}
                >
                  <AyahStar value={ayah.numberInSurah} className="size-[1.25em]" />
                </button>

                {/* Hidden with `display` rather than `visibility` so the 122px
                    popover does not widen the page when it is closed — on a
                    phone that shifted the whole reading view sideways. */}
                <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 group-hover:block group-hover:pointer-events-auto group-focus-within:block group-focus-within:pointer-events-auto">
                  <AyahActions
                    playing={playingThisAyah}
                    bookmarked={bookmarked}
                    copied={copied}
                    shared={shared}
                    onPlay={() => (active ? toggle() : playAyah(ayah))}
                    onBookmark={() => handleBookmark(ayah, text)}
                    onCopy={() => void handleCopy(ayah, text)}
                    onShare={() => void handleShare(ayah, text)}
                    onTafsir={() => setStudy({ ayah, tab: 'tafsir' })}
                    onNote={() => setStudy({ ayah, tab: 'notes' })}
                  />
                </span>
              </span>
              {ayah.sajda ? (
                <span className="mx-1 inline-flex translate-y-[-0.1em] rounded-full border border-accent/40 bg-accent/10 px-1.5 py-0.5 align-middle font-sans text-[9px] font-medium text-accent">
                  سجدة
                </span>
              ) : null}

              {translation && !hidden ? (
                <span
                  dir="ltr"
                  className="mt-1.5 block border-s-2 border-accent/25 ps-3 font-sans text-[12px] font-normal leading-6 text-muted"
                >
                  {translation}
                </span>
              ) : null}{' '}
            </span>
          );
        })}
      </div>

      {study ? (
        <AyahStudyPanel
          key={`${study.ayah.numberInSurah}-${study.tab}`}
          surah={surah}
          ayah={study.ayah}
          initialTab={study.tab}
          onClose={() => setStudy(null)}
        />
      ) : null}
    </div>
  );
}

type AyahActionsProps = {
  playing: boolean;
  bookmarked: boolean;
  copied: boolean;
  shared: boolean;
  onPlay: () => void;
  onBookmark: () => void;
  onCopy: () => void;
  onShare: () => void;
  onTafsir: () => void;
  onNote: () => void;
};

function AyahActions({
  playing,
  bookmarked,
  copied,
  shared,
  onPlay,
  onBookmark,
  onCopy,
  onShare,
  onTafsir,
  onNote,
}: AyahActionsProps) {
  return (
    <span className="flex items-center gap-0.5 rounded-full border border-border bg-surface/95 p-1 shadow-lift backdrop-blur">
      <button
        type="button"
        onClick={onPlay}
        className="icon-btn size-8 text-primary"
        aria-label={playing ? 'إيقاف التلاوة' : 'تشغيل الآية'}
        title={playing ? 'إيقاف' : 'استماع'}
      >
        {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </button>

      <button
        type="button"
        onClick={onBookmark}
        className={`icon-btn size-8 ${bookmarked ? 'text-accent' : ''}`}
        aria-label={bookmarked ? 'إزالة من المحفوظات' : 'حفظ الآية'}
        aria-pressed={bookmarked}
        title={bookmarked ? 'إزالة من المحفوظات' : 'حفظ الآية'}
      >
        <BookmarkIcon size={15} filled={bookmarked} />
      </button>

      <button
        type="button"
        onClick={onCopy}
        className="icon-btn size-8"
        aria-label="نسخ الآية"
        title="نسخ الآية"
      >
        {copied ? <CheckIcon size={15} className="text-primary" /> : <CopyIcon size={15} />}
      </button>

      <button
        type="button"
        onClick={onShare}
        className={`icon-btn size-8 ${shared ? 'text-primary' : ''}`}
        aria-label={shared ? 'تم نسخ رابط الآية' : 'مشاركة الآية'}
        title={shared ? 'تم نسخ الرابط' : 'مشاركة الآية'}
      >
        {shared ? <CheckIcon size={15} /> : <ShareIcon size={15} />}
      </button>

      <button
        type="button"
        onClick={onTafsir}
        className="icon-btn size-8"
        aria-label="عرض التفسير والترجمة"
        title="التفسير والترجمة"
      >
        <BookOpenIcon size={15} />
      </button>

      <button
        type="button"
        onClick={onNote}
        className="icon-btn size-8"
        aria-label="إضافة ملاحظة على الآية"
        title="ملاحظة"
      >
        <PencilIcon size={15} />
      </button>
    </span>
  );
}

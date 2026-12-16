'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  BookOpenIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ImageIcon,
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

/**
 * Phones and tablets cannot hover, so the floating ayah toolbar is replaced by
 * a bottom sheet that opens on tap. The initial value is `false` to keep the
 * server render identical; the media query settles it right after hydration.
 */
function useTouchInput() {
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(hover: none), (pointer: coarse)');
    const sync = () => setTouch(query.matches);

    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  return touch;
}

export function AyahList({ surah, memorizing = false }: AyahListProps) {
  const { settings } = useSettings();
  const { currentAyah, isPlaying, playAyah, toggle } = useAudio();
  const bookmarks = useBookmarksSnapshot();
  const translations = useSurahTranslations(surah.number, settings.showTranslation);
  const touch = useTouchInput();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sharedKey, setSharedKey] = useState<string | null>(null);
  const [study, setStudy] = useState<{ ayah: Ayah; tab: StudyTab } | null>(null);
  const [sheet, setSheet] = useState<{ ayah: Ayah; text: string } | null>(null);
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
              onClick={() => {
                if (hidden) {
                  reveal(ayah.numberInSurah);
                  return;
                }
                if (touch) setSheet({ ayah, text });
              }}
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
                    // On touch screens the star opens the action sheet; the
                    // sheet's first button starts the recitation. Hovering the
                    // toolbar is not an option on a phone.
                    if (touch) {
                      setSheet({ ayah, text });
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

      {sheet ? (
        <AyahActionSheet
          surah={surah}
          ayah={sheet.ayah}
          text={sheet.text}
          playing={currentAyah?.numberInSurah === sheet.ayah.numberInSurah && isPlaying}
          bookmarked={isBookmarked(bookmarks, surah.number, sheet.ayah.numberInSurah)}
          copied={copiedKey === `${surah.number}:${sheet.ayah.numberInSurah}`}
          shared={sharedKey === `${surah.number}:${sheet.ayah.numberInSurah}`}
          onClose={() => setSheet(null)}
          onPlay={() => {
            if (currentAyah?.numberInSurah === sheet.ayah.numberInSurah && isPlaying) toggle();
            else playAyah(sheet.ayah);
            setSheet(null);
          }}
          onBookmark={() => handleBookmark(sheet.ayah, sheet.text)}
          onCopy={() => void handleCopy(sheet.ayah, sheet.text)}
          onShare={() => void handleShare(sheet.ayah, sheet.text)}
          onTafsir={() => {
            const target = sheet.ayah;
            setSheet(null);
            setStudy({ ayah: target, tab: 'tafsir' });
          }}
          onNote={() => {
            const target = sheet.ayah;
            setSheet(null);
            setStudy({ ayah: target, tab: 'notes' });
          }}
          onImage={() => {
            const target = sheet.ayah;
            setSheet(null);
            setStudy({ ayah: target, tab: 'image' });
          }}
        />
      ) : null}
    </div>
  );
}

type AyahActionSheetProps = {
  surah: Surah;
  ayah: Ayah;
  text: string;
  playing: boolean;
  bookmarked: boolean;
  copied: boolean;
  shared: boolean;
  onClose: () => void;
  onPlay: () => void;
  onBookmark: () => void;
  onCopy: () => void;
  onShare: () => void;
  onTafsir: () => void;
  onNote: () => void;
  onImage: () => void;
};

/**
 * Phone-only bottom sheet with every action for one ayah. It replaces the
 * hover popover, which can never open on a touch screen because tapping does
 * not trigger `:hover` or `:focus-within` on most mobile browsers.
 */
function AyahActionSheet({
  surah,
  ayah,
  text,
  playing,
  bookmarked,
  copied,
  shared,
  onClose,
  onPlay,
  onBookmark,
  onCopy,
  onShare,
  onTafsir,
  onNote,
  onImage,
}: AyahActionSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="إغلاق قائمة الآية"
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 cursor-default bg-black/45 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`إجراءات الآية ${toArabicDigits(ayah.numberInSurah)} من سورة ${surah.name}`}
        className="sheet-panel relative w-full max-w-md rounded-t-[1.7rem] border border-border bg-surface shadow-2xl sm:mb-6 sm:rounded-[1.7rem]"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <span aria-hidden="true" className="mx-auto mt-2.5 block h-1 w-9 rounded-full bg-foreground/15" />

        <div className="flex items-start justify-between gap-3 px-5 pt-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              سورة {surah.name} — الآية {toArabicDigits(ayah.numberInSurah)}
            </p>
            <p className="mt-1 line-clamp-1 text-[11px] leading-5 text-muted">{text}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="icon-btn size-8 shrink-0 rounded-full border border-border"
            aria-label="إغلاق"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <button
          type="button"
          onClick={onTafsir}
          className="mx-4 mt-4 flex w-[calc(100%-2rem)] items-center gap-3 rounded-2xl border border-accent/30 bg-accent/[0.07] px-4 py-3 text-start transition-colors active:bg-accent/15"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            <BookOpenIcon size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">التفسير</span>
            <span className="mt-0.5 block text-[11px] leading-5 text-muted">
              الميسر والسعدي والبغوي وابن كثير
            </span>
          </span>
          <ArrowLeftIcon size={16} className="shrink-0 text-muted" />
        </button>

        <div className="mt-3 grid grid-cols-3 gap-2 px-4">
          <SheetAction
            icon={playing ? <PauseIcon size={19} /> : <PlayIcon size={19} />}
            label={playing ? 'إيقاف' : 'استماع'}
            active={playing}
            onClick={onPlay}
          />
          <SheetAction
            icon={<BookmarkIcon size={19} filled={bookmarked} />}
            label={bookmarked ? 'محفوظة' : 'حفظ'}
            active={bookmarked}
            onClick={onBookmark}
          />
          <SheetAction
            icon={copied ? <CheckIcon size={19} /> : <CopyIcon size={19} />}
            label={copied ? 'تم النسخ' : 'نسخ'}
            active={copied}
            onClick={onCopy}
          />
          <SheetAction
            icon={shared ? <CheckIcon size={19} /> : <ShareIcon size={19} />}
            label={shared ? 'تم النسخ' : 'مشاركة'}
            active={shared}
            onClick={onShare}
          />
          <SheetAction
            icon={<PencilIcon size={19} />}
            label="ملاحظة"
            onClick={onNote}
          />
          <SheetAction
            icon={<ImageIcon size={19} />}
            label="صورة"
            onClick={onImage}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

function SheetAction({
  icon,
  label,
  active = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active || undefined}
      className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-[11px] font-medium transition-colors active:scale-[0.98] ${
        active
          ? 'border-accent/40 bg-accent/[0.08] text-accent'
          : 'border-border text-foreground/80 active:bg-foreground/5'
      }`}
    >
      {icon}
      {label}
    </button>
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

'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpenIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  ImageIcon,
  LanguagesIcon,
  PencilIcon,
  ShareIcon,
  TrashIcon,
} from '@/components/icons';
import { dataUrlToFile, readFontFamilies, renderAyahImage, type AyahImageResult } from '@/lib/ayah-image';
import { stripBasmala, toArabicDigits, type Ayah, type Surah } from '@/lib/quran';
import { removeAyahNote, saveAyahNote, useAyahNote, useHydrated } from '@/lib/storage';
import {
  DEFAULT_TAFSIR_EDITION,
  TAFSIR_EDITIONS,
  getTafsirEdition,
} from '@/lib/tafsir-editions';

export type StudyTab = 'tafsir' | 'translation' | 'notes' | 'image';

type AyahStudy = {
  tafsir: string | null;
  translation: string | null;
  edition: string;
};

type StudyState =
  | { status: 'loading' }
  | { status: 'ready'; data: AyahStudy }
  | { status: 'error' };

/** Survives panel closes so reopening the same ayah never refetches. */
const studyCache = new Map<string, AyahStudy>();

function readCached(key: string): StudyState {
  const cached = studyCache.get(key);
  return cached ? { status: 'ready', data: cached } : { status: 'loading' };
}

function useAyahStudy(
  surah: number,
  ayah: number,
  edition: string,
  enabled: boolean,
): StudyState {
  const key = `${surah}:${ayah}:${edition}`;
  // The key travels with the state, so switching ayah or edition shows the
  // skeleton immediately instead of the previous text.
  const [entry, setEntry] = useState(() => ({ key, state: readCached(key) }));
  const state = entry.key === key ? entry.state : readCached(key);

  useEffect(() => {
    if (!enabled || studyCache.has(key)) return;

    const controller = new AbortController();

    fetch(`/api/ayah?surah=${surah}&ayah=${ayah}&edition=${edition}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر تحميل التفسير');
        return response.json() as Promise<AyahStudy>;
      })
      .then((data) => {
        studyCache.set(key, data);
        setEntry({ key, state: { status: 'ready', data } });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setEntry({ key, state: { status: 'error' } });
      });

    return () => controller.abort();
  }, [ayah, edition, enabled, key, surah]);

  return state;
}

const tabs: { value: StudyTab; label: string; icon: typeof BookOpenIcon }[] = [
  { value: 'tafsir', label: 'التفسير', icon: BookOpenIcon },
  { value: 'translation', label: 'الترجمة', icon: LanguagesIcon },
  { value: 'notes', label: 'ملاحظاتي', icon: PencilIcon },
  { value: 'image', label: 'صورة', icon: ImageIcon },
];

type AyahStudyPanelProps = {
  surah: Surah;
  ayah: Ayah;
  initialTab: StudyTab;
  onClose: () => void;
};

export function AyahStudyPanel({ surah, ayah, initialTab, onClose }: AyahStudyPanelProps) {
  const hydrated = useHydrated();
  const [tab, setTab] = useState<StudyTab>(initialTab);
  const [edition, setEdition] = useState(DEFAULT_TAFSIR_EDITION);
  const closeRef = useRef<HTMLButtonElement>(null);
  const text = stripBasmala(ayah.text, surah.number, ayah.numberInSurah);
  const study = useAyahStudy(surah.number, ayah.numberInSurah, edition, tab !== 'notes');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    // preventScroll keeps RTL pages from jumping sideways when the dialog's
    // close button takes focus.
    closeRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  if (!hydrated) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="إغلاق"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/45 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`تفسير سورة ${surah.name} — الآية ${toArabicDigits(ayah.numberInSurah)}`}
        className="relative flex max-h-[88vh] w-full min-w-0 max-w-2xl flex-col overflow-hidden rounded-t-[1.75rem] border border-border bg-surface shadow-lift sm:max-h-[82vh] sm:rounded-[1.75rem]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.28em] text-muted">مشكاة</p>
            <p className="mt-1 truncate font-display text-base font-semibold">
              سورة {surah.name} · الآية {toArabicDigits(ayah.numberInSurah)}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="icon-btn shrink-0"
            aria-label="إغلاق النافذة"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="border-b border-border/70 bg-surface-2/40 px-5 py-4">
          <p
            className={`quran-text text-center text-foreground ${
              text.length > 220 ? 'line-clamp-3' : ''
            }`}
            style={{ '--quran-size': '1.45rem' } as React.CSSProperties}
          >
            {text}
          </p>
        </div>

        <div role="tablist" aria-label="محتوى الآية" className="flex gap-1 overflow-x-auto px-3 pt-3">
          {tabs.map((item) => {
            const active = tab === item.value;
            const Icon = item.icon;

            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.value)}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-[11px] font-medium transition-colors sm:px-3 sm:text-xs ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted hover:bg-foreground/5 hover:text-foreground'
                }`}
              >
                <Icon size={15} className="max-[380px]:hidden" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-[9rem] flex-1 overflow-y-auto px-5 py-4">
          {tab === 'tafsir' ? (
            <TafsirTab study={study} edition={edition} onEditionChange={setEdition} />
          ) : null}
          {tab === 'translation' ? <TranslationTab study={study} /> : null}
          {tab === 'notes' ? (
            <NotesTab key={`${surah.number}:${ayah.numberInSurah}`} surah={surah} ayah={ayah} />
          ) : null}
          {tab === 'image' ? (
            <ImageTab
              key={`${surah.number}:${ayah.numberInSurah}`}
              surah={surah}
              ayah={ayah}
              text={text}
            />
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Skeleton() {
  return (
    <div className="space-y-2.5" aria-label="جارٍ التحميل">
      {[100, 96, 88, 70].map((width) => (
        <div
          key={width}
          className="h-3.5 animate-pulse rounded-full bg-foreground/10"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

function LoadError() {
  return (
    <p className="rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-sm text-muted">
      تعذر تحميل المحتوى. تأكد من الاتصال ثم أغلق النافذة وافتحها مرة أخرى.
    </p>
  );
}

function TafsirTab({
  study,
  edition,
  onEditionChange,
}: {
  study: StudyState;
  edition: string;
  onEditionChange: (edition: string) => void;
}) {
  const current = getTafsirEdition(edition) ?? TAFSIR_EDITIONS[0];

  return (
    <div>
      <div
        role="group"
        aria-label="اختيار التفسير"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {TAFSIR_EDITIONS.map((item) => {
          const active = item.id === edition;

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onEditionChange(item.id)}
              title={item.fullName}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-accent/50 bg-accent/10 text-accent'
                  : 'border-border bg-surface text-muted hover:border-accent/40 hover:text-foreground'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] leading-5 text-muted">
        {current.fullName} — {current.author}
      </p>
      <p className="mt-0.5 text-[10px] leading-5 text-muted/75">{current.note}</p>

      <div className="mt-3">
        {study.status === 'loading' ? <Skeleton /> : null}
        {study.status === 'error' ? <LoadError /> : null}
        {study.status === 'ready' && !study.data.tafsir ? (
          <p className="text-sm text-muted">لا يوجد تفسير مسجّل لهذه الآية في هذا الكتاب.</p>
        ) : null}
        {study.status === 'ready' && study.data.tafsir ? (
          <p className="text-[15px] leading-8 text-foreground/90">{study.data.tafsir}</p>
        ) : null}
      </div>
    </div>
  );
}

function TranslationTab({ study }: { study: StudyState }) {
  if (study.status === 'loading') return <Skeleton />;
  if (study.status === 'error') return <LoadError />;
  if (!study.data.translation) {
    return <p className="text-sm text-muted">لا توجد ترجمة مسجّلة لهذه الآية.</p>;
  }

  return (
    <div>
      <p dir="ltr" className="text-left text-[15px] leading-7 text-foreground/90">
        {study.data.translation}
      </p>
      <p className="mt-4 text-[10px] text-muted">Saheeh International</p>
    </div>
  );
}

const NOTE_LIMIT = 2000;

function NotesTab({ surah, ayah }: { surah: Surah; ayah: Ayah }) {
  const note = useAyahNote(surah.number, ayah.numberInSurah);
  const storedText = note?.text ?? '';
  // null means "not edited in this session", so the stored note is shown and
  // updates from another tab still appear.
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const value = draft ?? storedText;

  const flush = (text: string) => {
    if (text === storedText && note) return;
    if (!text.trim() && !note) return;
    saveAyahNote({ surah: surah.number, ayah: ayah.numberInSurah, text });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  useEffect(() => {
    if (draft === null || draft === storedText) return;

    const timeout = window.setTimeout(() => {
      saveAyahNote({ surah: surah.number, ayah: ayah.numberInSurah, text: draft });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1600);
    }, 650);

    return () => window.clearTimeout(timeout);
  }, [ayah.numberInSurah, draft, storedText, surah.number]);

  return (
    <div>
      <label htmlFor="ayah-note" className="text-xs font-medium text-muted">
        ملاحظة خاصة بك على الآية
      </label>
      <textarea
        id="ayah-note"
        value={value}
        onChange={(event) => setDraft(event.target.value.slice(0, NOTE_LIMIT))}
        onBlur={() => {
          if (draft !== null) flush(draft);
        }}
        rows={6}
        placeholder="اكتب تدبّرًا، سؤالًا، أو فكرة ربطتها بالآية…"
        className="mt-2 w-full resize-y rounded-xl border border-border bg-surface-2/40 px-3.5 py-3 text-sm leading-7 outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
      />

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[10px] text-muted">
          {saved ? (
            <span className="inline-flex items-center gap-1 text-primary">
              <CheckIcon size={12} /> تم الحفظ على هذا الجهاز
            </span>
          ) : (
            `${toArabicDigits(value.length)} / ${toArabicDigits(NOTE_LIMIT)} حرف`
          )}
        </span>

        {note ? (
          <button
            type="button"
            onClick={() => {
              removeAyahNote(surah.number, ayah.numberInSurah);
              setDraft('');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted transition-colors hover:border-red-400/60 hover:text-red-500"
          >
            <TrashIcon size={13} />
            حذف الملاحظة
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ImageTab({ surah, ayah, text }: { surah: Surah; ayah: Ayah; text: string }) {
  const [image, setImage] = useState<AyahImageResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [shared, setShared] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const families = readFontFamilies();
    const dark = document.documentElement.classList.contains('dark');

    renderAyahImage({
      text,
      surahName: surah.name,
      ayahNumber: toArabicDigits(ayah.numberInSurah),
      footer: window.location.host,
      dark,
      ...families,
    })
      .then((result) => {
        if (cancelled) return;
        setImage(result);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [ayah.numberInSurah, surah.name, text]);

  const filename = `mishkat-${surah.number}-${ayah.numberInSurah}.png`;

  const download = () => {
    if (!image) return;
    const link = document.createElement('a');
    link.href = image.dataUrl;
    link.download = filename;
    link.click();
  };

  const share = async () => {
    if (!image) return;

    try {
      const file = dataUrlToFile(image.dataUrl, filename);

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `سورة ${surah.name} — الآية ${toArabicDigits(ayah.numberInSurah)}`,
        });
        setShared(true);
        window.setTimeout(() => setShared(false), 1800);
        return;
      }

      download();
    } catch {
      // The reader dismissed the share sheet; nothing to do.
    }
  };

  if (status === 'loading') {
    return (
      <div className="space-y-3" aria-label="جارٍ تجهيز الصورة">
        <div className="mx-auto aspect-[4/5] w-full max-w-[280px] animate-pulse rounded-xl bg-foreground/10" />
        <div className="mx-auto h-3.5 w-40 animate-pulse rounded-full bg-foreground/10" />
      </div>
    );
  }

  if (status === 'error' || !image) {
    return (
      <p className="rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-sm text-muted">
        تعذر تجهيز الصورة على هذا المتصفح. جرّب تحديث الصفحة ثم أعد المحاولة.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.dataUrl}
        alt={`صورة آية من سورة ${surah.name}`}
        className="w-full max-w-[280px] rounded-xl border border-border shadow-soft"
      />

      {image.truncated ? (
        <p className="mt-3 text-center text-[10px] leading-5 text-muted">
          الآية طويلة، فالصورة تعرض جزءًا منها. افتح الآية لقراءتها كاملة.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          <DownloadIcon size={15} />
          تنزيل الصورة
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-foreground"
        >
          {shared ? <CheckIcon size={15} className="text-primary" /> : <ShareIcon size={15} />}
          {shared ? 'تمت المشاركة' : 'مشاركة'}
        </button>
      </div>
    </div>
  );
}

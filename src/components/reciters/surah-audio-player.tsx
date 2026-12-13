'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PauseIcon, PlayIcon, SearchIcon } from '@/components/icons';
import {
  normalizeArabic,
  toArabicDigits,
  toLatinDigits,
  type SurahMeta,
} from '@/lib/quran';
import { getSurahAudioUrl, type SurahAudioReciter } from '@/lib/surah-audio';

type SurahAudioPlayerProps = {
  reciter: SurahAudioReciter;
  availableSurahs: SurahMeta[];
};

export function SurahAudioPlayer({ reciter, availableSurahs }: SurahAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [selected, setSelected] = useState<number | null>(
    availableSurahs[0]?.number ?? null,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filteredSurahs = useMemo(() => {
    const term = normalizeArabic(query);
    if (!term) return availableSurahs;

    const latinTerm = query.trim().toLowerCase();
    const numericTerm = toLatinDigits(query).replace(/\D/g, '');

    return availableSurahs.filter((surah) => {
      if (numericTerm && String(surah.number) === numericTerm) return true;
      return (
        normalizeArabic(surah.name).includes(term) ||
        surah.englishName.toLowerCase().includes(latinTerm)
      );
    });
  }, [availableSurahs, query]);

  const currentSurah =
    availableSurahs.find((surah) => surah.number === selected) ?? null;
  const currentUrl = currentSurah ? getSurahAudioUrl(reciter, currentSurah.number) : null;

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (!audio) return;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, []);

  // Give the native controls a source on first render without downloading it.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || selected === null || audio.getAttribute('src')) return;
    audio.src = getSurahAudioUrl(reciter, selected);
    audio.load();
  }, [reciter, selected]);

  function toggleSurah(surahNumber: number) {
    const audio = audioRef.current;
    if (!audio) return;

    setError(null);

    if (selected === surahNumber) {
      if (audio.paused) {
        void audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
      return;
    }

    setSelected(surahNumber);
    setIsPlaying(false);
    audio.src = getSurahAudioUrl(reciter, surahNumber);
    audio.load();
    void audio.play().catch(() => setIsPlaying(false));
  }

  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-border/70 bg-surface/40 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-accent">
              الاستماع الآن
            </p>
            <h2 className="mt-1 truncate font-display text-xl font-semibold sm:text-2xl">
              {currentSurah ? `سورة ${currentSurah.name}` : 'اختر سورة للاستماع'}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {currentSurah
                ? `${toArabicDigits(currentSurah.numberOfAyahs)} آية — السورة ${toArabicDigits(currentSurah.number)}`
                : `${toArabicDigits(availableSurahs.length)} سورة متاحة بصوت ${reciter.name}`}
            </p>
          </div>

          {currentUrl ? (
            <a
              href={currentUrl}
              download
              className="btn btn-outline !px-3 !py-2 text-[11px]"
            >
              تحميل السورة
            </a>
          ) : null}
        </div>

        <audio
          ref={audioRef}
          controls
          preload="none"
          className="mt-4 w-full"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onError={() => {
            setIsPlaying(false);
            setError('تعذّر تشغيل هذه التلاوة. جرّب سورة أخرى أو أعد المحاولة.');
          }}
        />

        {error ? (
          <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </div>

      <div className="p-5 sm:p-6">
        <label className="relative flex items-center">
          <SearchIcon size={15} className="pointer-events-none absolute start-3 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث باسم السورة أو رقمها"
            aria-label="البحث في السور المتاحة"
            className="h-10 w-full rounded-full border border-border bg-surface ps-9 pe-4 text-xs text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
          />
        </label>

        <div className="mt-4 grid max-h-[30rem] gap-2 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSurahs.map((surah) => {
            const active = selected === surah.number;
            const playing = active && isPlaying;

            return (
              <button
                key={surah.number}
                type="button"
                onClick={() => toggleSurah(surah.number)}
                aria-pressed={active}
                className={`group flex items-center gap-3 rounded-xl border p-2.5 text-start transition-colors ${
                  active
                    ? 'border-accent/60 bg-accent/10'
                    : 'border-border bg-surface hover:border-accent/40 hover:bg-accent/5'
                }`}
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold ${
                    active
                      ? 'bg-accent/20 text-accent'
                      : 'bg-primary/10 text-primary'
                  }`}
                >
                  {toArabicDigits(surah.number)}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {surah.name}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    {toArabicDigits(surah.numberOfAyahs)} آية
                  </span>
                </span>

                <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-accent transition-colors group-hover:bg-accent/10">
                  {playing ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
                </span>
              </button>
            );
          })}
        </div>

        {filteredSurahs.length === 0 ? (
          <p className="mt-6 text-center text-xs text-muted">
            لا توجد سورة مطابقة لبحثك.
          </p>
        ) : null}
      </div>
    </div>
  );
}

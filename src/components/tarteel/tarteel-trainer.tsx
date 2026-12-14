'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckIcon,
  ClockIcon,
  HeadphonesIcon,
  LayersIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  StopIcon,
  TrashIcon,
} from '@/components/icons';
import { getAyahAudioSources } from '@/lib/audio';
import { reciters } from '@/lib/reciters';
import { surahs, toArabicDigits } from '@/lib/quran';
import {
  clearTarteelSessions,
  saveTarteelSession,
  useHydrated,
  useTarteelSessions,
} from '@/lib/storage';

type SurahPayload = {
  number: number;
  name: string;
  total: number;
  ayahs: { number: number; numberInSurah: number; text: string }[];
};

type RecordedMeta = { surah: number; from: number; to: number };

const MAX_RANGE = 10;

const selectClass =
  'mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none transition-colors focus:border-accent';

function surahName(number: number): string {
  return surahs.find((surah) => surah.number === number)?.name ?? '';
}

function relativeDate(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);

  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `قبل ${toArabicDigits(minutes)} دقيقة`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `قبل ${toArabicDigits(hours)} ساعة`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `قبل ${toArabicDigits(days)} يوم`;

  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(
    new Date(timestamp),
  );
}

export function TarteelTrainer() {
  const hydrated = useHydrated();
  const sessions = useTarteelSessions();

  const [surahNumber, setSurahNumber] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(1);
  const [selectedAyah, setSelectedAyah] = useState(1);
  const [reciterId, setReciterId] = useState(reciters[0].id);

  const [surahData, setSurahData] = useState<SurahPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const cacheRef = useRef(new Map<number, SurahPayload>());

  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sourcesRef = useRef<string[]>([]);
  const sourceIndexRef = useRef(0);

  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [recordedMeta, setRecordedMeta] = useState<RecordedMeta | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const recordingUrlRef = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const discardRef = useRef(false);

  const reciter = reciters.find((item) => item.id === reciterId) ?? reciters[0];
  const total = surahData?.total ?? 1;
  const rangeEnd = Math.min(total, fromAyah + MAX_RANGE - 1);

  const rangeAyahs = useMemo(
    () =>
      (surahData?.ayahs ?? []).filter(
        (ayah) => ayah.numberInSurah >= fromAyah && ayah.numberInSurah <= toAyah,
      ),
    [surahData, fromAyah, toAyah],
  );

  const activeAyah =
    rangeAyahs.find((ayah) => ayah.numberInSurah === selectedAyah) ?? rangeAyahs[0] ?? null;

  // Load the surah once and keep it in memory for the rest of the visit.
  useEffect(() => {
    if (cacheRef.current.has(surahNumber)) return;

    const controller = new AbortController();

    fetch(`/api/surah?number=${surahNumber}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر تحميل السورة');
        return response.json() as Promise<SurahPayload>;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        cacheRef.current.set(surahNumber, payload);
        setSurahData(payload);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setLoadError('تعذر تحميل نص السورة. تحقق من اتصالك ثم أعد المحاولة.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [surahNumber, reloadToken]);

  // Live timer while the microphone is recording.
  useEffect(() => {
    if (!recording) return;

    const timer = window.setInterval(() => {
      if (startedAtRef.current) {
        setRecordedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [recording]);

  // Release the microphone and any recorded blob when leaving the page.
  useEffect(() => {
    const audio = audioRef.current;

    return () => {
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== 'inactive') recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      audio?.pause();
      if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    };
  }, []);

  const stopReference = () => {
    audioRef.current?.pause();
    setPlaying(false);
  };

  const replaceRecordingUrl = (url: string | null) => {
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    recordingUrlRef.current = url;
    setRecordingUrl(url);
  };

  const clearRecording = () => {
    replaceRecordingUrl(null);
    setRecordedSeconds(0);
    setRecordedMeta(null);
  };

  const discardRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      discardRef.current = true;
      recorderRef.current.stop();
    }
    clearRecording();
  };

  const playAyah = (ayah: SurahPayload['ayahs'][number]) => {
    const audio = audioRef.current;
    if (!audio) return;

    sourcesRef.current = getAyahAudioSources(reciter, ayah.number);
    sourceIndexRef.current = 0;
    setAudioError(null);
    setPlaying(true);
    audio.src = sourcesRef.current[0];
    audio.play().catch(() => setPlaying(false));
  };

  const playReference = () => {
    if (!activeAyah) return;

    if (playing) {
      stopReference();
      return;
    }

    playAyah(activeAyah);
  };

  const handleAudioError = () => {
    const audio = audioRef.current;
    if (!audio) return;

    const nextIndex = sourceIndexRef.current + 1;
    if (nextIndex < sourcesRef.current.length) {
      sourceIndexRef.current = nextIndex;
      audio.src = sourcesRef.current[nextIndex];
      audio.play().catch(() => handleAudioError());
      return;
    }

    setPlaying(false);
    setAudioError('تعذر تشغيل التلاوة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.');
  };

  const stepAyah = (delta: number) => {
    if (!activeAyah) return;

    const index = rangeAyahs.findIndex(
      (ayah) => ayah.numberInSurah === activeAyah.numberInSurah,
    );
    const target = rangeAyahs[Math.min(rangeAyahs.length - 1, Math.max(0, index + delta))];

    if (!target) return;

    setSelectedAyah(target.numberInSurah);
    if (playing) playAyah(target);
  };

  const chooseSurah = (value: number) => {
    const cached = cacheRef.current.get(value) ?? null;

    discardRecording();
    stopReference();
    setSurahNumber(value);
    setSurahData(cached);
    setLoading(cached === null);
    setLoadError(null);
    setFromAyah(1);
    setToAyah(1);
    setSelectedAyah(1);
    setAudioError(null);
  };

  const chooseFrom = (value: number) => {
    discardRecording();
    stopReference();
    setFromAyah(value);
    setToAyah((current) => Math.min(total, Math.max(value, current)));
    setSelectedAyah(value);
  };

  const chooseTo = (value: number) => {
    discardRecording();
    stopReference();
    setToAyah(Math.max(fromAyah, value));
  };

  const chooseReciter = (value: string) => {
    stopReference();
    setReciterId(value);
  };

  const startRecording = async () => {
    if (recording) return;

    setMicError(null);
    setSavedNotice(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('متصفحك لا يدعم التسجيل الصوتي. جرّب متصفحًا أحدث.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      discardRef.current = false;
      startedAtRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        chunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecording(false);

        if (discardRef.current) {
          discardRef.current = false;
          return;
        }

        replaceRecordingUrl(URL.createObjectURL(blob));
        setRecordedSeconds(
          Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
        );
        setRecordedMeta({ surah: surahNumber, from: fromAyah, to: toAyah });
      };

      stopReference();
      clearRecording();
      setRecordedSeconds(0);
      setRecording(true);
      recorder.start();
    } catch {
      setRecording(false);
      setMicError(
        'لم نتمكن من الوصول إلى الميكروفون. اسمح بالوصول من إعدادات المتصفح ثم حاول مرة أخرى.',
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const saveSession = (mastered: boolean) => {
    if (!recordedMeta) return;

    saveTarteelSession({
      surah: recordedMeta.surah,
      from: recordedMeta.from,
      to: recordedMeta.to,
      mastered,
    });
    setSavedNotice(
      mastered
        ? 'سُجّلت التلاوة كمتقنة — أحسنت، واصل.'
        : 'سُجّلت المحاولة في سجلك، والتكرار يعينك.',
    );
    clearRecording();
  };

  const masteredCount = sessions.filter((session) => session.mastered).length;
  const uniqueSurahs = new Set(sessions.map((session) => session.surah)).size;

  return (
    <div className="mt-8 space-y-4">
      <div className="surface-card p-5 sm:p-6">
        <div className="flex items-center gap-2 text-primary">
          <LayersIcon size={17} />
          <h2 className="font-display text-lg font-semibold">اختر مقطعك</h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-[11px] font-medium text-muted">السورة</span>
            <select
              value={surahNumber}
              onChange={(event) => chooseSurah(Number(event.target.value))}
              aria-label="السورة"
              className={selectClass}
            >
              {surahs.map((surah) => (
                <option key={surah.number} value={surah.number}>
                  {toArabicDigits(surah.number)}. سورة {surah.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-muted">من الآية</span>
            <select
              value={fromAyah}
              onChange={(event) => chooseFrom(Number(event.target.value))}
              disabled={!surahData}
              aria-label="من الآية"
              className={`${selectClass} disabled:opacity-60`}
            >
              {Array.from({ length: total }, (_, index) => index + 1).map((ayah) => (
                <option key={ayah} value={ayah}>
                  {toArabicDigits(ayah)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-muted">إلى الآية</span>
            <select
              value={toAyah}
              onChange={(event) => chooseTo(Number(event.target.value))}
              disabled={!surahData}
              aria-label="إلى الآية"
              className={`${selectClass} disabled:opacity-60`}
            >
              {Array.from(
                { length: Math.max(1, rangeEnd - fromAyah + 1) },
                (_, index) => fromAyah + index,
              ).map((ayah) => (
                <option key={ayah} value={ayah}>
                  {toArabicDigits(ayah)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-muted">القارئ المرجعي</span>
            <select
              value={reciter.id}
              onChange={(event) => chooseReciter(event.target.value)}
              aria-label="القارئ المرجعي"
              className={selectClass}
            >
              {reciters.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-3 text-[10px] leading-5 text-muted">
          اختر حتى {toArabicDigits(MAX_RANGE)} آيات في المرة. يحفظ الموقع اختيارك داخل
          الجلسة فقط، ولا يرسل صوتك أو تقدمك إلى أي خادم.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="surface-card overflow-hidden">
          <div className="border-b border-border/70 bg-surface-2/40 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-primary">
                  <HeadphonesIcon size={16} />
                  <h2 className="font-display text-base font-semibold">استمع وقلّد</h2>
                </div>
                <p className="mt-1 text-[10px] text-muted">
                  {surahData
                    ? `سورة ${surahData.name} · الآيات ${toArabicDigits(fromAyah)}–${toArabicDigits(toAyah)}`
                    : 'جارٍ تجهيز النص…'}
                </p>
              </div>

              <button
                type="button"
                onClick={playReference}
                disabled={!activeAyah}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                {playing ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
                {playing ? 'إيقاف' : 'استمع'}
              </button>
            </div>
          </div>

          <div className="max-h-80 min-h-40 overflow-y-auto px-5 py-4 sm:px-6">
            {loading ? (
              <div className="space-y-3" aria-label="جارٍ تحميل الآيات">
                <div className="h-6 w-3/4 animate-pulse rounded-lg bg-foreground/[0.06]" />
                <div className="h-6 w-full animate-pulse rounded-lg bg-foreground/[0.06]" />
                <div className="h-6 w-2/3 animate-pulse rounded-lg bg-foreground/[0.06]" />
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-xs leading-6 text-muted">
                {loadError}
                <button
                  type="button"
                  onClick={() => {
                    setLoadError(null);
                    setLoading(true);
                    setReloadToken((token) => token + 1);
                  }}
                  className="ms-2 font-medium text-primary transition-colors hover:text-accent"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {rangeAyahs.map((ayah) => {
                  const active = activeAyah?.numberInSurah === ayah.numberInSurah;

                  return (
                    <button
                      key={ayah.number}
                      type="button"
                      onClick={() => {
                        stopReference();
                        setSelectedAyah(ayah.numberInSurah);
                      }}
                      className={`block w-full rounded-xl px-3 py-2 text-right transition-colors ${
                        active
                          ? 'bg-primary/[0.08] text-foreground'
                          : 'text-foreground/85 hover:bg-foreground/[0.04]'
                      }`}
                    >
                      <span className="font-quran text-[21px] leading-[2.2]">
                        {ayah.text}
                      </span>
                      <span
                        className={`mx-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full border align-middle text-[9px] ${
                          active
                            ? 'border-accent/60 bg-accent/15 text-accent'
                            : 'border-border text-muted'
                        }`}
                      >
                        {toArabicDigits(ayah.numberInSurah)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 px-5 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => stepAyah(-1)}
              disabled={!activeAyah || activeAyah.numberInSurah <= fromAyah}
              className="rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground disabled:opacity-40"
            >
              الآية السابقة
            </button>
            <p className="text-[10px] text-muted">
              {activeAyah ? `الآية ${toArabicDigits(activeAyah.numberInSurah)}` : '—'}
            </p>
            <button
              type="button"
              onClick={() => stepAyah(1)}
              disabled={!activeAyah || activeAyah.numberInSurah >= toAyah}
              className="rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-foreground disabled:opacity-40"
            >
              الآية التالية
            </button>
          </div>

          {audioError ? (
            <p className="border-t border-border/70 px-5 py-2.5 text-[10px] text-red-500 sm:px-6">
              {audioError}
            </p>
          ) : null}
        </div>

        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-center gap-2 text-primary">
            <MicIcon size={17} />
            <h2 className="font-display text-base font-semibold">سجّل تلاوتك</h2>
          </div>
          <p className="mt-2 text-xs leading-6 text-muted">
            اقرأ المقطع بصوتك، ثم استمع لتسجيلك وقارنه بالشيخ. التسجيل يبقى على جهازك
            ويُحذف عند مغادرة الصفحة.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {recording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-600"
              >
                <StopIcon size={13} />
                أوقف التسجيل · {toArabicDigits(recordedSeconds)} ث
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={!activeAyah}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                <MicIcon size={14} />
                {recordingUrl ? 'أعد التسجيل' : 'ابدأ التسجيل'}
              </button>
            )}

            {recording ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] text-red-500">
                <span className="size-2 animate-pulse rounded-full bg-red-500" />
                الميكروفون يعمل الآن
              </span>
            ) : null}
          </div>

          {recordingUrl ? (
            <div className="mt-4 rounded-2xl border border-border bg-surface-2/40 p-3">
              <p className="text-[10px] leading-5 text-muted">
                تسجيلك من سورة {surahName(recordedMeta?.surah ?? surahNumber)} · الآيات{' '}
                {toArabicDigits(recordedMeta?.from ?? fromAyah)}–
                {toArabicDigits(recordedMeta?.to ?? toAyah)} ·{' '}
                {toArabicDigits(recordedSeconds)} ثانية
              </p>

              <audio controls src={recordingUrl} className="mt-2 w-full" />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => saveSession(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                  <CheckIcon size={12} />
                  أتقنت التلاوة
                </button>
                <button
                  type="button"
                  onClick={() => saveSession(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-[11px] font-medium text-muted transition-colors hover:border-accent/50 hover:text-foreground"
                >
                  <RepeatIcon size={12} />
                  أحتاج تكرارًا
                </button>
                <button
                  type="button"
                  onClick={clearRecording}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-[11px] text-muted transition-colors hover:border-red-400/50 hover:text-red-400"
                >
                  <TrashIcon size={12} />
                  احذف
                </button>
              </div>
            </div>
          ) : null}

          {micError ? (
            <p className="mt-4 rounded-xl border border-red-400/30 bg-red-500/[0.06] px-4 py-3 text-[10px] leading-6 text-red-500">
              {micError}
            </p>
          ) : null}

          {savedNotice ? (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.07] px-4 py-3 text-[11px] leading-6 text-primary">
              <CheckIcon size={14} />
              {savedNotice}
            </p>
          ) : null}

          <p className="mt-4 border-t border-border/70 pt-3 text-[10px] leading-5 text-muted">
            التقييم ذاتي: أنت من يقرر الإتقان. لا يوجد تحليل صوتي آلي، ولا يُحفظ الصوت
            في سجل التدريب — يُحفظ فقط تاريخ المحاولة والمقطع.
          </p>
        </div>
      </div>

      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-primary">
            <ClockIcon size={17} />
            <h2 className="font-display text-base font-semibold">سجل التدريب</h2>
          </div>
          {hydrated && sessions.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('هل تريد مسح سجل تدريب الترتيل كاملًا؟')) {
                  clearTarteelSessions();
                  setSavedNotice(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-red-400/50 hover:text-red-400"
            >
              <TrashIcon size={11} />
              مسح السجل
            </button>
          ) : null}
        </div>

        {!hydrated ? (
          <div className="mt-4 space-y-2" aria-label="جارٍ تحميل السجل">
            <div className="h-16 animate-pulse rounded-xl bg-foreground/[0.06]" />
            <div className="h-16 animate-pulse rounded-xl bg-foreground/[0.06]" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface-2/40 px-4 py-3 text-xs leading-6 text-muted">
            لا توجد محاولات بعد. اختر مقطعًا، استمع له، ثم سجّل تلاوتك وعلّمها إن أتقنتها.
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { value: sessions.length, label: 'محاولة' },
                { value: masteredCount, label: 'متقنة' },
                { value: uniqueSurahs, label: 'سورة' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-border bg-surface-2/40 px-3 py-2.5 text-center"
                >
                  <p className="font-display text-xl font-semibold text-primary">
                    {toArabicDigits(stat.value)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">{stat.label}</p>
                </div>
              ))}
            </div>

            <ul className="mt-4 divide-y divide-border/60">
              {sessions.slice(0, 8).map((session) => (
                <li key={session.id} className="flex items-center gap-3 py-3">
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                      session.mastered
                        ? 'bg-primary/10 text-primary'
                        : 'bg-foreground/[0.05] text-muted'
                    }`}
                  >
                    {session.mastered ? <CheckIcon size={14} /> : <RepeatIcon size={14} />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">
                      سورة {surahName(session.surah)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      الآيات {toArabicDigits(session.from)}–
                      {toArabicDigits(session.to)} · {relativeDate(session.createdAt)}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 text-[10px] ${
                      session.mastered ? 'text-accent' : 'text-muted'
                    }`}
                  >
                    {session.mastered ? 'متقنة' : 'للمراجعة'}
                  </span>
                </li>
              ))}
            </ul>

            {sessions.length > 8 ? (
              <p className="mt-2 text-[10px] text-muted">
                تُعرض آخر {toArabicDigits(8)} محاولات من أصل{' '}
                {toArabicDigits(sessions.length)}.
              </p>
            ) : null}
          </>
        )}
      </div>

      <audio
        ref={audioRef}
        preload="none"
        onEnded={() => setPlaying(false)}
        onError={handleAudioError}
        className="hidden"
      />
    </div>
  );
}

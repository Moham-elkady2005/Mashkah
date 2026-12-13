import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRightIcon, HeadphonesIcon } from '@/components/icons';
import { SurahAudioPlayer } from '@/components/reciters/surah-audio-player';
import { getSurahMeta, toArabicDigits, type SurahMeta } from '@/lib/quran';
import { getSurahAudioReciter } from '@/lib/surah-audio';

const RECITER_ID = 'omar-diaa-al-din';

export const metadata: Metadata = {
  title: 'عمر ضياء الدين — تلاوات سور كاملة',
  description:
    'استمع إلى تلاوات كاملة بصوت القارئ عمر ضياء الدين برواية حفص عن عاصم. ٥٨ سورة متاحة للاستماع والتحميل.',
  alternates: { canonical: `/reciters/${RECITER_ID}` },
};

export default function OmarDiaaPage() {
  const reciter = getSurahAudioReciter(RECITER_ID);
  if (!reciter) notFound();

  const availableSurahs = reciter.surahs
    .map((surahNumber) => getSurahMeta(surahNumber))
    .filter((surah): surah is SurahMeta => surah !== undefined);

  return (
    <>
      <section className="pattern-bg border-b border-border/70">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <Link
            href="/reciters"
            className="inline-flex items-center gap-2 text-xs font-medium text-muted transition-colors hover:text-accent"
          >
            <ArrowRightIcon size={14} />
            كل القرّاء
          </Link>

          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <span className="chip">
                <HeadphonesIcon size={13} />
                تلاوات سور كاملة
              </span>
              <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
                {reciter.name}
              </h1>
              <p className="mt-2 text-sm text-muted">{reciter.englishName}</p>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
                استمع إلى تلاوات كاملة بصوت {reciter.name} برواية حفص عن عاصم. المتاح حاليًا{' '}
                {toArabicDigits(reciter.surahs.length)} سورة، ويمكنك تشغيل السورة أو تحميلها
                مباشرة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="chip">رواية حفص عن عاصم</span>
              <span className="chip">{toArabicDigits(reciter.surahs.length)} سورة</span>
              <span className="chip">{toArabicDigits(reciter.bitrate)} kbps</span>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-accent/25 bg-accent/5 p-4 text-xs leading-6 text-muted">
            <strong className="font-semibold text-foreground">ملاحظة:</strong> تلاوات هذا
            القارئ متاحة للسور كاملة فقط، وليست مقسمة آية بآية. لذلك لا تظهر معه مزامنة
            الآيات أو الانتقال بين الآيات أثناء التشغيل.
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <SurahAudioPlayer reciter={reciter} availableSurahs={availableSurahs} />

        <p className="mt-6 text-center text-[11px] leading-6 text-muted/80">
          الصوتيات مقدمة عبر{' '}
          <a
            href={reciter.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-accent hover:underline"
          >
            {reciter.sourceName}
          </a>
          .{reciter.bitrate === 320 ? ' جودة الصوت ٣٢٠ kbps.' : ''}
        </p>
      </section>
    </>
  );
}

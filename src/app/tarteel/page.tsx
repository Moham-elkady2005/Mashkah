import type { Metadata } from 'next';
import { TarteelTrainer } from '@/components/tarteel/tarteel-trainer';

export const metadata: Metadata = {
  title: 'تدريب الترتيل',
  description:
    'تدرّب على الترتيل بخطوات بسيطة: اختر مقطعًا، استمع لقارئ مرجعي، سجّل تلاوتك على جهازك، ثم استمع لها وقيّمها بنفسك. التسجيل لا يُرفع لأي خادم.',
  alternates: { canonical: '/tarteel' },
};

export default function TarteelPage() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">اختبار التلاوة</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">تدريب الترتيل</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        استمع للآية من قارئ مرجعي، سجّل تلاوتك بنفسك، ثم قارن واستمع مرة أخرى. تقييمك
        ذاتي، وأي تسجيل يبقى داخل جهازك ولا يُرفع إلى أي مكان.
      </p>

      <TarteelTrainer />
    </section>
  );
}

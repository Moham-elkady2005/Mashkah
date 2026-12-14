import type { Metadata } from 'next';
import { AdhkarPanel } from '@/components/adhkar/adhkar-panel';

export const metadata: Metadata = {
  title: 'الأذكار والأدعية',
  description:
    'أذكار الصباح والمساء وأذكار النوم والسفر والهم والحزن من حصن المسلم، مع عدّاد تكرار يُحفظ على جهازك ويُصفَّر كل يوم.',
  alternates: { canonical: '/adhkar' },
};

export default function AdhkarPage() {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">حصن المسلم</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">الأذكار والأدعية</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        أذكار الصباح والمساء وباقي أدعية اليوم، بعدّاد تكرار بسيط. اضغط على الذكر كلما
        قلته، وسيعلّم لك الموقع ما أتممته، ثم يبدأ من جديد مع يوم جديد.
      </p>

      <AdhkarPanel />
    </section>
  );
}

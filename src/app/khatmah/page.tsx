import type { Metadata } from 'next';
import { KhatmahPlanner } from '@/components/khatmah-planner';

export const metadata: Metadata = {
  title: 'خطة الختمة',
  description:
    'خطّط لختم القرآن الكريم في ٣٠ أو ٦٠ أو ٩٠ يومًا، مع وِرد يومي واضح وتتبع لتقدمك يومًا بيوم.',
  alternates: { canonical: '/khatmah' },
};

export default function KhatmahPage() {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">وِردك اليومي</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">خطة الختمة</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        حدّد المدة التي تريد ختم القرآن فيها، وسنقسم لك المصحف إلى أجزاء متساوية، صفحةً
        بصفحة، ونحفظ تقدمك على جهازك دون حساب.
      </p>

      <KhatmahPlanner />
    </section>
  );
}

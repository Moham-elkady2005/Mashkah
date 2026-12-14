import type { Metadata } from 'next';
import { PrayerPanel } from '@/components/prayer-panel';

export const metadata: Metadata = {
  title: 'مواقيت الصلاة والقبلة',
  description:
    'مواقيت الصلوات الخمس حسب مدينتك، مع اتجاه القبلة محسوبًا من موقعك — يعمل دون حساب ودون تخزين لموقعك.',
  alternates: { canonical: '/prayer' },
};

export default function PrayerPage() {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">مواقيت الصلاة</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">مواقيت الصلاة والقبلة</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        اختر مدينتك أو استخدم موقعك الحالي، لتعرف مواقيت اليوم والصلاة القادمة واتجاه القبلة.
        الموقع يُستخدم لحساب المواقيت فقط ولا يُرسل إلى خادمنا.
      </p>

      <PrayerPanel />
    </section>
  );
}

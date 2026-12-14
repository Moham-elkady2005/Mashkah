import type { Metadata } from 'next';
import { DailyWird } from '@/components/wird/daily-wird';
import { getDailyHadith } from '@/lib/hadith';

export const metadata: Metadata = {
  title: 'الورد اليومي',
  description:
    'وِردك اليومي في مكان واحد: صفحة القرآن، أذكار الصباح والمساء، حديث اليوم، وسلسلة الأيام المكتملة — كلها على جهازك.',
  alternates: { canonical: '/wird' },
};

export default async function WirdPage() {
  const dailyHadith = await getDailyHadith();

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">وِردك اليومي</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">الورد اليومي</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
        ثلاث خطوات صغيرة كل يوم: صفحة من القرآن، أذكار الصباح والمساء، وحديث تتأمله. تابع
        تقدمك وسلسلتك دون حساب، وكل شيء محفوظ على جهازك.
      </p>

      <DailyWird dailyHadith={dailyHadith} />
    </section>
  );
}

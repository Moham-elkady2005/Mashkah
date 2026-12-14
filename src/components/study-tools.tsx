import Link from 'next/link';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CalendarIcon,
  CompassIcon,
  MicIcon,
  ScrollIcon,
  SparkleIcon,
  SunIcon,
} from '@/components/icons';

const tools = [
  {
    href: '/wird',
    icon: SparkleIcon,
    title: 'الورد اليومي',
    description: 'صفحة القرآن، أذكار الصباح والمساء، وحديث اليوم في لوحة واحدة مع سلسلة إنجازك.',
  },
  {
    href: '/khatmah',
    icon: CalendarIcon,
    title: 'خطة الختمة',
    description: 'قسّم المصحف إلى وِرد يومي، وتابع الأيام التي أتممتها حتى الختم.',
  },
  {
    href: '/prayer',
    icon: CompassIcon,
    title: 'المواقيت والقبلة',
    description: 'مواقيت الصلوات الخمس حسب مدينتك، واتجاه القبلة من موقعك.',
  },
  {
    href: '/hadith',
    icon: ScrollIcon,
    title: 'مكتبة الأحاديث',
    description: 'رياض الصالحين والأربعون النووية والقدسية، مع بحث عربي وقراءة مريحة.',
  },
  {
    href: '/adhkar',
    icon: SunIcon,
    title: 'الأذكار والأدعية',
    description: 'حصن المسلم كاملًا بعدّاد تكرار يُحفظ على جهازك ويُصفَّر مع كل يوم جديد.',
  },
  {
    href: '/tarteel',
    icon: MicIcon,
    title: 'تدريب الترتيل',
    description: 'استمع لقارئ مرجعي، سجّل تلاوتك، ثم قارن وقيّم نفسك دون رفع الصوت لأي خادم.',
  },
  {
    href: '/surah/1',
    icon: BookOpenIcon,
    title: 'التفسير والملاحظات',
    description: 'تفسير ميسّر وترجمة إنجليزية لكل آية، ومساحة لتدبّرك الخاص.',
  },
];

export function StudyTools() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="chip">أدوات</span>
          <h2 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
            ما يعينك على الورد والتدبّر
          </h2>
        </div>
        <p className="max-w-sm text-xs leading-6 text-muted">
          كلها تعمل على جهازك دون حساب، وتبقى محفوظة عندك وحدك.
        </p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group flex flex-col rounded-2xl border border-border bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon size={19} />
              </span>
              <h3 className="mt-4 font-display text-base font-semibold">{tool.title}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-6 text-muted">{tool.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                افتح
                <ArrowLeftIcon size={13} />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

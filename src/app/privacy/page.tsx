import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية',
  description:
    'سياسة الخصوصية لتطبيق وموقع مشكاة للقرآن الكريم: لا نجمع بياناتك الشخصية، وكل إعداداتك ومحفوظاتك تبقى على جهازك.',
  alternates: { canonical: '/privacy' },
};

const sections = [
  {
    title: 'نبذة مختصرة',
    body: [
      'مشكاة تطبيق وموقع لقراءة القرآن الكريم والاستماع إليه وتدبّر معانيه. لا يتطلب حسابًا ولا تسجيل دخول، ولا يحتوي على إعلانات، ولا نستخدم أدوات تتبّع أو تحليلات.',
    ],
  },
  {
    title: 'البيانات المحفوظة على جهازك',
    body: [
      'كل ما تحفظه داخل مشكاة يبقى محفوظًا محليًا على جهازك (في ذاكرة المتصفح أو التطبيق)، ولا يُرسل إلى خوادمنا:',
    ],
    list: [
      'إعدادات القراءة: الخط، حجم النص، المظهر الفاتح أو الداكن، القارئ المفضّل.',
      'آخر موضع قراءة، والمحفوظات، والملاحظات، وخطة الختمة، والورد اليومي، وسجل الترتيل.',
      'المدينة المختارة لحساب مواقيت الصلاة.',
    ],
  },
  {
    title: 'الموقع الجغرافي',
    body: [
      'لا نطلب إذن الموقع إلا إذا اخترت أنت زر «استخدم موقعي» في صفحة مواقيت الصلاة. في هذه الحالة يُستخدم موقعك لحساب مواقيت الصلاة واتجاه القبلة فقط، ويُحفظ على جهازك، وتُرسل الإحداثيات إلى خدمة Aladhan لحساب المواقيت. يمكنك رفض الإذن أو اختيار موقع تقريبي فقط، أو تجاهل الخيار واختيار مدينتك يدويًا دون إرسال أي موقع.',
    ],
  },
  {
    title: 'خدمات خارجية',
    body: [
      'لتشغيل بعض المزايا يتصل التطبيق بخدمات خارجية قد تستلم بيانات تقنية اعتيادية مثل عنوان IP ونوع الجهاز والمتصفح، وفق سياسات الخصوصية الخاصة بها:',
    ],
    list: [
      'استضافة الموقع: Vercel.',
      'صور صفحات المصحف: شبكة jsDelivr.',
      'تلاوات القرآن: Islamic Network و Way2Quran.',
      'مواقيت الصلاة: Aladhan API.',
    ],
  },
  {
    title: 'عدم مشاركة البيانات',
    body: [
      'نحن لا نجمع بياناتك الشخصية ولا نبيعها ولا نشاركها مع أي جهة لأغراض تجارية أو إعلانية. لا توجد إعلانات ولا ملفات تعريف ارتباط تتبعية.',
    ],
  },
  {
    title: 'حذف البيانات',
    body: [
      'لأن البيانات كلها محفوظة على جهازك، يمكنك حذفها في أي وقت بمسح بيانات التطبيق من إعدادات الهاتف أو مسح بيانات الموقع من المتصفح. لا توجد بيانات حساب على خوادمنا تحتاج إلى حذف.',
    ],
  },
  {
    title: 'خصوصية الأطفال',
    body: [
      'مشكاة مناسب لجميع الأعمار ولا يجمع أي معلومات شخصية من الأطفال أو من غيرهم.',
    ],
  },
  {
    title: 'تعديلات السياسة',
    body: [
      'قد نحدّث هذه السياسة عند إضافة مزايا جديدة، وسيظهر تاريخ آخر تحديث في أعلى الصفحة.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="chip">الخصوصية</span>
      <h1 className="mt-4 font-display text-4xl font-semibold">سياسة الخصوصية</h1>
      <p className="mt-3 text-xs text-muted">آخر تحديث: ٢٠ ديسمبر ٢٠٢٦</p>

      <div className="mt-8 space-y-5">
        {sections.map((section) => (
          <article key={section.title} className="surface-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-foreground">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm leading-7 text-muted">
                {paragraph}
              </p>
            ))}
            {section.list ? (
              <ul className="mt-3 list-disc space-y-2 ps-5 text-sm leading-7 text-muted">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}

        <article className="surface-card p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-foreground">تواصل معنا</h2>
          <p className="mt-3 text-sm leading-7 text-muted">
            لأي استفسار عن الخصوصية راسلنا على{' '}
            <a
              href="mailto:elkadymohamed880@gmail.com"
              className="text-accent underline-offset-4 hover:underline"
            >
              elkadymohamed880@gmail.com
            </a>
            .
          </p>
        </article>
      </div>
    </section>
  );
}

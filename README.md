# مشكاة — القرآن الكريم (Mashkah)

تجربة قراءة واستماع حديثة للقرآن الكريم، مبنية على **Next.js 16**، وواجهة عربية
بالكامل (RTL) برسم عثماني وتلاوات مختارة، مع حفظ موضع القراءة والمحفوظات على جهاز
المستخدم. الموقع متاح كتطبيق أندرويد/آيفون عبر **Capacitor**.

## المزايا

- فهرس ١١٤ سورة مع بحث بالاسم أو الرقم وتصفية مكية/مدنية، وتبويب «الأجزاء»
  للانتقال مباشرة إلى أول صفحة في أي جزء.
- صفحة قراءة لكل سورة بالرسم العثماني (`quran-uthmani`) بأسلوب صفحة المصحف المتصلة،
  مع فاصل رقم الآية وعلامات السجود.
- مصحف مصوَّر (٦٠٤ صفحة) بنسختين: الصفحة العادية، والمصحف الملوّن بأحكام التجويد،
  مع تقليب الصفحات بالسحب بالإصبع، وعرض مكبّر، وتكبير/تصغير، وانتقال سريع بسورة أو
  جزء أو رقم صفحة.
- لوحة دراسة لكل آية: أربعة تفاسير (الميسر، السعدي، البغوي، ابن كثير)، ترجمة إنجليزية
  (Saheeh International)، ملاحظات شخصية، وتوليد صورة للآية.
- مشغل صوت متصل آية بآية: تشغيل/إيقاف، السابق/التالي، تكرار الآية، سرعة التلاوة، مستوى
  الصوت، والتمرير التلقائي إلى الآية الحالية.
- اختيار القارئ (١٧ قارئًا برواية حفص) مع حفظ الاختيار في الرابط وفي `localStorage`،
  و fallback تلقائي للجودة الأدنى عند فشل الملف.
- مكتبة حديث: رياض الصالحين، والأربعون النووية، والأربعون القدسية.
- أذكار الصباح والمساء وأذكار اليوم، وورد يومي يجمع ورد الختمة والأذكار وحديثًا متبدّلًا.
- مدرّب تلاوة بتسجيل محلي (بدون إرسال الصوت لأي خادم) وتقييم ذاتي.
- حفظ آخر موضع قراءة تلقائيًا، ومحفوظات للآيات على الجهاز، ووضع ليلي، وتحكم في حجم
  الخط ونوعه، ومواقيت الصلاة واتجاه القبلة.
- دعم `Media Session` (أزرار التشغيل على شاشة القفل) واختصارات لوحة المفاتيح.
- SEO: صفحات ثابتة لكل سورة وصفحة مصحف، metadata وJSON-LD، sitemap وrobots.

## التشغيل

```bash
npm install
cp .env.example .env.local   # على Windows: copy .env.example .env.local
npm run dev
```

ثم افتح <http://localhost:3000>.

### المتغيرات

| المتغير | الوصف |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | رابط الموقع العام (canonical / sitemap / robots). |
| `CAPACITOR_SERVER_URL` | رابط الموقع الذي يحمّله تطبيق الجوال داخل WebView. |

## البناء

```bash
npm run build
npm run start
```

الصفحات تُبنى مسبقًا (`generateStaticParams`) ويُخزَّن نص السور عبر `use cache` لمدة
طويلة، بينما تُحدَّث آية اليوم كل ساعة.

## البيانات والصوت

كل نصوص المشروع تُنزَّل مرة واحدة بسكربتات وتُحفظ داخل المستودع، فلا يعتمد التشغيل
على أي API خارجي للبيانات:

- نص القرآن: `src/data/quran.json` من
  `https://api.alquran.cloud/v1/surah/{number}/quran-uthmani`.
- ترجمة الآيات: `src/data/translation.json` من Quran.com (Saheeh International).
- التفاسير: `public/tafsir/<edition>/<surah>.json` لأربع نسخ:
  `muyassar` (١٦)، `saadi` (٩١)، `baghawi` (٩٤)، `ibn-kathir` (١٤) من Quran.com.
- الحديث والأذكار: `src/data/hadith.json` و`src/data/adhkar.json`.
- فهرس صفحات المصحف (السور والأجزاء): `src/data/mushaf-pages.json`.
- صور المصحف: من مشروع Quran SVG (صفحات عادية) و SakinaDevGroup (نسخة التجويد)، عبر
  jsDelivr مع تثبيت نسخة المستودع.
- الصوت: `https://cdn.islamic.network/quran/audio/{bitrate}/{reciter}/{globalAyah}.mp3`

لتحديث البيانات من المصدر:

```bash
node scripts/fetch-quran.mjs          # نص القرآن
node scripts/fetch-surahs.mjs         # فهرس السور
node scripts/fetch-translations.mjs   # الترجمة الإنجليزية
node scripts/fetch-tafsir.mjs         # التفاسير الأربعة (public/tafsir)
node scripts/fetch-hadith.mjs         # رياض الصالحين والأربعون
node scripts/fetch-adhkar.mjs         # الأذكار
```

`fetch-tafsir.mjs` يقبل أسماء النسخ، مثل `node scripts/fetch-tafsir.mjs saadi ibn-kathir`،
لتحديث نسخة واحدة دون إعادة تنزيل الجميع.

## تطبيق الجوال

```bash
npm run cap:sync      # ينسخ ملفات الويب إلى مشروعي أندرويد و iOS
npm run cap:android   # يفتح المشروع في Android Studio
```

- إعدادات Capacitor في `capacitor.config.ts` (المعرّف `app.mashkah.quran`).
- أيقونات التطبيق وشاشات البداية في `assets/`، وتُولَّد لمشاريع الجوال عبر
  `npx capacitor-assets generate`.
- سير العمل `.github/workflows/android.yml` يبني APK تجريبيًا في GitHub Actions
  مستخدمًا `CAPACITOR_SERVER_URL`.

## البنية

```
src/
  app/                 # الصفحات (App Router)
  components/          # الواجهة
  components/reading/  # مشغل الصوت وصفحة القراءة
  components/mushaf/   # عارض المصحف المصوَّر
  data/                # البيانات المنزَّلة (قرآن، ترجمة، حديث، أذكار)
  lib/                 # API، التخزين، النصوص، القراء، التفاسير
public/tafsir/         # نصوص التفاسير مقسَّمة لكل سورة
assets/                # أيقونات التطبيق وشاشات البداية
android/ ios/          # مشاريع Capacitor
```

## الترخيص

نص القرآن والتلاوات من [AlQuran Cloud](https://alquran.cloud/api) و
[Islamic Network](https://islamic.network)، والتفاسير والترجمة من
[Quran.com](https://quran.com)، والأحاديث والأذكار من مستودعات مفتوحة مذكورة في
سكربتات التنزيل. يُرجى مراعاة شروط استخدام كل مصدر.

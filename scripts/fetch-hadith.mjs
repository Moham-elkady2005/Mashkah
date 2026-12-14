/**
 * Downloads the hadith collections used by /hadith and writes one normalized
 * file to src/data/hadith.json.
 *
 * Sources (both permit reuse):
 *  - Riyad as-Salihin: github.com/AhmedBaset/hadith-json
 *  - An-Nawawi's Forty and the Forty Hadith Qudsi: github.com/fawazahmed0/hadith-api
 *
 * Run once with: node scripts/fetch-hadith.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'src', 'data', 'hadith.json');

const RIYAD_URL =
  'https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/other_books/riyad_assalihin.json';
const NAWAWI_URL =
  'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nawawi.json';
const QUDSI_URL =
  'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-qudsi.json';

const clean = (value) =>
  String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\u0640/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function build() {
  const [riyad, nawawi, qudsi] = await Promise.all([
    getJson(RIYAD_URL),
    getJson(NAWAWI_URL),
    getJson(QUDSI_URL),
  ]);

  const collections = [];
  const chapters = [];
  const hadiths = [];

  // رياض الصالحين: the source groups hadiths into 20 books, including a large
  // "كتاب المقدمات" (chapter 0).
  const riyadChapters = riyad.chapters.map((chapter) => ({
    id: chapter.id,
    arabic: chapter.arabic,
  }));

  for (const chapter of riyadChapters) {
    chapters.push({
      id: `riyad-${chapter.id}`,
      collection: 'riyad',
      number: chapter.id,
      title: clean(chapter.arabic),
    });
  }

  for (const hadith of riyad.hadiths) {
    hadiths.push({
      id: `riyad-${hadith.idInBook}`,
      collection: 'riyad',
      chapter: hadith.chapterId ?? 0,
      number: hadith.idInBook,
      text: clean(hadith.arabic),
    });
  }

  collections.push({
    id: 'riyad',
    title: 'رياض الصالحين',
    author: 'الإمام يحيى بن شرف النووي',
    description:
      'مختارات من الأحاديث النبوية في العقيدة والأخلاق والآداب والعبادات، مرتّبة على أبواب ليسهل الرجوع إليها.',
    chapters: riyadChapters.map((chapter) => ({ id: chapter.id, title: clean(chapter.arabic) })),
    hadithCount: riyad.hadiths.length,
    chapterCount: riyadChapters.length,
  });

  const smallCollections = [
    {
      id: 'nawawi',
      title: 'الأربعون النووية',
      author: 'الإمام يحيى بن شرف النووي',
      description:
        'اثنان وأربعون حديثًا جامعة لأصول الدين وقواعد الشريعة، اختارها الإمام النووي ليجمع بها مقاصد الإسلام.',
      data: nawawi,
    },
    {
      id: 'qudsi',
      title: 'الأربعون القدسية',
      author: 'جمعها المحدّثون',
      description:
        'أربعون حديثًا قدسيًا يرويها النبي ﷺ عن ربّه، في الرحمة والتوبة والإخلاص وحسن الظن بالله.',
      data: qudsi,
    },
  ];

  for (const collection of smallCollections) {
    const chapterId = 1;
    chapters.push({
      id: `${collection.id}-${chapterId}`,
      collection: collection.id,
      number: chapterId,
      title: 'الأحاديث',
    });

    for (const hadith of collection.data.hadiths) {
      hadiths.push({
        id: `${collection.id}-${hadith.hadithnumber}`,
        collection: collection.id,
        chapter: chapterId,
        number: hadith.hadithnumber,
        text: clean(hadith.text),
      });
    }

    collections.push({
      id: collection.id,
      title: collection.title,
      author: collection.author,
      description: collection.description,
      chapters: [{ id: chapterId, title: 'الأحاديث' }],
      hadithCount: collection.data.hadiths.length,
      chapterCount: 1,
    });
  }

  // Keep the file ordered by collection, then by book order.
  const collectionOrder = new Map(collections.map((item, index) => [item.id, index]));
  hadiths.sort(
    (a, b) =>
      collectionOrder.get(a.collection) - collectionOrder.get(b.collection) ||
      a.chapter - b.chapter ||
      a.number - b.number,
  );

  const payload = {
    source: 'https://github.com/AhmedBaset/hadith-json + https://github.com/fawazahmed0/hadith-api',
    collections: collections.map(({ chapters: _chapters, ...meta }) => meta),
    chapters,
    hadiths,
  };

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(payload), 'utf8');

  const missing = hadiths.filter(
    (hadith) => !chapters.some((chapter) => chapter.id === `${hadith.collection}-${hadith.chapter}`),
  );

  console.log(`Wrote ${OUT}`);
  console.log(`Collections: ${collections.length}, chapters: ${chapters.length}, hadiths: ${hadiths.length}`);
  for (const collection of collections) {
    console.log(`- ${collection.title}: ${collection.hadithCount} hadith, ${collection.chapterCount} chapters`);
  }
  if (missing.length) console.warn(`WARN: ${missing.length} hadith without a chapter`);
  console.log(`Size: ${(JSON.stringify(payload).length / 1024 / 1024).toFixed(2)} MB`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

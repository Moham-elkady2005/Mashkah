/**
 * Downloads Hisn al-Muslim adhkar and writes src/data/adhkar.json.
 * Source: github.com/rn0x/Adhkar-json (the same adhkar as hisnmuslim.com).
 *
 * Run once with: node scripts/fetch-adhkar.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'src', 'data', 'adhkar.json');
const URL = 'https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json';

const clean = (value) =>
  String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/\u0640/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

async function build() {
  const response = await fetch(URL);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${URL}`);
  const raw = await response.json();

  const categories = raw.map((category) => ({
    id: category.id,
    title: clean(category.category),
    items: (category.array ?? []).map((item) => ({
      id: item.id,
      text: clean(item.text),
      count: Number.isFinite(Number(item.count)) && Number(item.count) > 0 ? Number(item.count) : 1,
    })),
  }));

  const payload = {
    source: 'https://github.com/rn0x/Adhkar-json',
    categories,
  };

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(payload), 'utf8');

  const totalItems = categories.reduce((sum, category) => sum + category.items.length, 0);
  console.log(`Wrote ${OUT}`);
  console.log(`Categories: ${categories.length}, adhkar: ${totalItems}`);
  console.log(`Size: ${(JSON.stringify(payload).length / 1024).toFixed(0)} KB`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

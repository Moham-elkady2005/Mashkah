/**
 * Downloads several Arabic tafsir editions for all 114 surahs and writes one
 * small file per surah under public/tafsir/<edition>/<surah>.json.
 *
 * Keys inside each file are ayah numbers ("1", "2", ...), so the API can serve
 * a single ayah without loading the whole edition. The files are committed, so
 * the site never calls a third-party API at runtime.
 *
 * Run with: node scripts/fetch-tafsir.mjs [editionId ...]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputRoot = resolve(__dirname, '..', 'public', 'tafsir');
const surahsData = resolve(__dirname, '..', 'src', 'data', 'surahs.json');

/**
 * Quran.com tafsir ids. The list is ordered from the shortest, most concise
 * edition to the longest; the reader can switch between them in the panel.
 */
export const EDITIONS = [
  { id: 'muyassar', apiId: 16 },
  { id: 'saadi', apiId: 91 },
  { id: 'baghawi', apiId: 94 },
  { id: 'ibn-kathir', apiId: 14 },
];

const requested = process.argv.slice(2);
const editions = requested.length
  ? EDITIONS.filter((edition) => requested.includes(edition.id))
  : EDITIONS;

if (!editions.length) {
  console.error(`Unknown edition. Choose from: ${EDITIONS.map((item) => item.id).join(', ')}`);
  process.exit(1);
}

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

/** Footnote markers and inline markup are noise in a reading panel. */
function clean(html) {
  return html
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url, attempts = 7) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });

    if (response.ok) return response.json();

    if (response.status === 429 || response.status >= 500) {
      const wait = 1500 * attempt;
      console.warn(`  ${response.status} — retrying in ${wait}ms (attempt ${attempt}/${attempts})`);
      await sleep(wait);
      continue;
    }

    throw new Error(`Request failed with ${response.status}: ${url}`);
  }

  throw new Error(`Giving up after ${attempts} attempts: ${url}`);
}

const surahs = JSON.parse(await readFile(surahsData, 'utf8'));

for (const edition of editions) {
  const editionDir = resolve(outputRoot, edition.id);
  await mkdir(editionDir, { recursive: true });

  let totalChars = 0;

  for (const surah of surahs) {
    const url = `https://api.quran.com/api/v4/tafsirs/${edition.apiId}/by_chapter/${surah.number}?per_page=400&page=1`;
    const payload = await fetchJson(url);
    const entries = payload.tafsirs ?? [];

    // The API returns one entry per tafsir passage, keyed by the first ayah of
    // the passage only (e.g. 56:1, 56:4, 56:7). Expand each entry across the
    // ayahs it covers so every ayah can be looked up on its own.
    const passages = entries
      .map((entry) => ({
        ayah: Number(entry.verse_key.split(':')[1]),
        text: clean(entry.text ?? ''),
      }))
      .filter((entry) => Number.isInteger(entry.ayah) && entry.text)
      .sort((a, b) => a.ayah - b.ayah);

    const ayahs = {};

    passages.forEach((passage, index) => {
      const next = passages[index + 1];
      const last = next ? next.ayah - 1 : surah.numberOfAyahs;

      for (let ayah = passage.ayah; ayah <= last; ayah += 1) {
        ayahs[String(ayah)] = passage.text;
        totalChars += passage.text.length;
      }
    });

    await writeFile(
      resolve(editionDir, `${surah.number}.json`),
      `${JSON.stringify(ayahs)}\n`,
      'utf8',
    );

    if (surah.number % 10 === 0) {
      console.log(`${edition.id}: surah ${surah.number}/114`);
    }

    await sleep(120);
  }

  console.log(`${edition.id}: done (${(totalChars / 1_000_000).toFixed(1)}M chars)`);
}

console.log('\nAll requested tafsir editions are ready.');

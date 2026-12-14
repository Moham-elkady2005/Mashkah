/**
 * Downloads التفسير الميسر (Tafsir Muyassar, id 16) for all 114 surahs from the
 * Quran.com API and stores it in src/data/tafsir.json.
 *
 * Keys are "surah:ayah" so a lookup never scans the whole file, and the text is
 * stripped of HTML so it can be rendered as plain paragraphs.
 *
 * Run with: node scripts/fetch-tafsir.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const output = resolve(__dirname, '..', 'src', 'data', 'tafsir.json');
const surahsData = resolve(__dirname, '..', 'src', 'data', 'surahs.json');

const TAFSIR_ID = 16;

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
const tafsir = {};

for (const surah of surahs) {
  const url = `https://api.quran.com/api/v4/tafsirs/${TAFSIR_ID}/by_chapter/${surah.number}?per_page=400&page=1`;
  const payload = await fetchJson(url);
  const entries = payload.tafsirs ?? [];

  // The API returns one entry per tafsir passage, keyed by the first ayah of the
  // passage only (e.g. 56:1, 56:4, 56:7). Expand each entry across the ayahs it
  // covers so every ayah can be looked up on its own.
  const passages = entries
    .map((entry) => ({
      ayah: Number(entry.verse_key.split(':')[1]),
      text: clean(entry.text ?? ''),
    }))
    .filter((entry) => Number.isInteger(entry.ayah) && entry.text)
    .sort((a, b) => a.ayah - b.ayah);

  passages.forEach((passage, index) => {
    const next = passages[index + 1];
    const last = next ? next.ayah - 1 : surah.numberOfAyahs;

    for (let ayah = passage.ayah; ayah <= last; ayah += 1) {
      tafsir[`${surah.number}:${ayah}`] = passage.text;
    }
  });

  if (surah.number % 10 === 0) console.log(`surah ${surah.number}/114`);
  await sleep(140);
}

await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(tafsir)}\n`, 'utf8');

console.log(`\nWrote ${Object.keys(tafsir).length} tafsir entries to ${output}`);

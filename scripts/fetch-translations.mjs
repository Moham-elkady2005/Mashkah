/**
 * Downloads the Saheeh International English translation (id 20) for all 114
 * surahs from the Quran.com API and stores it in src/data/translation.json.
 *
 * The translations endpoint omits verse keys, so entries are zipped with the
 * ayah order from surahs.json.
 *
 * Run with: node scripts/fetch-translations.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const output = resolve(__dirname, '..', 'src', 'data', 'translation.json');
const surahsData = resolve(__dirname, '..', 'src', 'data', 'surahs.json');

const TRANSLATION_ID = 20;

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

/** Strips footnotes and markup, keeping the readable sentence. */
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
const translation = {};
let missing = 0;

for (const surah of surahs) {
  const url = `https://api.quran.com/api/v4/quran/translations/${TRANSLATION_ID}?chapter_number=${surah.number}`;
  const payload = await fetchJson(url);
  const entries = payload.translations ?? [];

  if (entries.length !== surah.numberOfAyahs) {
    console.warn(
      `  surah ${surah.number}: expected ${surah.numberOfAyahs}, received ${entries.length}`,
    );
  }

  entries.forEach((entry, index) => {
    const text = clean(entry.text ?? '');
    if (!text) {
      missing += 1;
      return;
    }
    translation[`${surah.number}:${index + 1}`] = text;
  });

  if (surah.number % 10 === 0) console.log(`surah ${surah.number}/114`);
  await sleep(140);
}

await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(translation)}\n`, 'utf8');

console.log(
  `\nWrote ${Object.keys(translation).length} translation entries (${missing} skipped) to ${output}`,
);

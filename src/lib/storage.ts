'use client';

import { useSyncExternalStore } from 'react';
import { dateKey } from './date-key';
import { DEFAULT_RECITER_ID } from './reciters';

export type QuranFont = 'amiri' | 'scheherazade';

export type Settings = {
  reciterId: string;
  fontSize: number;
  quranFont: QuranFont;
  autoScroll: boolean;
  showTranslation: boolean;
};

export const FONT_SIZE_MIN = 24;
export const FONT_SIZE_MAX = 48;

export const defaultSettings: Settings = {
  reciterId: DEFAULT_RECITER_ID,
  fontSize: 32,
  quranFont: 'amiri',
  autoScroll: true,
  showTranslation: false,
};

const SETTINGS_KEY = 'mishkat:settings';
const LAST_READ_KEY = 'mishkat:last-read';
const BOOKMARKS_KEY = 'mishkat:bookmarks';
const THEME_KEY = 'mishkat:theme';

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!canUseStorage()) return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or disabled; the app still works without persistence.
  }
}

type Store<T> = {
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  invalidate: () => void;
};

/**
 * A tiny external store around a localStorage key. Snapshots are cached so
 * useSyncExternalStore receives a stable reference between writes.
 */
function createStore<T>(key: string, parse: (raw: unknown) => T, serverValue: T): Store<T> {
  let cached: T;
  let hasCache = false;
  const eventName = `mishkat:store:${key}`;

  const getSnapshot = (): T => {
    if (!hasCache) {
      cached = parse(canUseStorage() ? readJson<unknown>(key, undefined) : undefined);
      hasCache = true;
    }

    return cached;
  };

  const subscribe = (listener: () => void) => {
    const onChange = (event: Event) => {
      if (event instanceof StorageEvent && event.key !== null && event.key !== key) return;
      hasCache = false;
      listener();
    };

    window.addEventListener(eventName, onChange);
    window.addEventListener('storage', onChange);

    return () => {
      window.removeEventListener(eventName, onChange);
      window.removeEventListener('storage', onChange);
    };
  };

  const invalidate = () => {
    hasCache = false;
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(eventName));
  };

  return {
    getSnapshot,
    getServerSnapshot: () => serverValue,
    subscribe,
    invalidate,
  };
}

function parseSettings(raw: unknown): Settings {
  const stored = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  const size = Number(stored.fontSize);

  return {
    reciterId:
      typeof stored.reciterId === 'string' && stored.reciterId
        ? stored.reciterId
        : defaultSettings.reciterId,
    fontSize: Number.isFinite(size)
      ? Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, size))
      : defaultSettings.fontSize,
    quranFont: stored.quranFont === 'scheherazade' ? 'scheherazade' : 'amiri',
    autoScroll: stored.autoScroll !== false,
    showTranslation: stored.showTranslation === true,
  };
}

const EMPTY_BOOKMARKS: Bookmark[] = [];

const settingsStore = createStore<Settings>(SETTINGS_KEY, parseSettings, defaultSettings);

const bookmarksStore = createStore<Bookmark[]>(
  BOOKMARKS_KEY,
  (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (item): item is Bookmark =>
            Boolean(item) &&
            typeof item.surah === 'number' &&
            typeof item.ayah === 'number' &&
            typeof item.text === 'string',
        )
      : EMPTY_BOOKMARKS,
  EMPTY_BOOKMARKS,
);

const lastReadStore = createStore<LastRead | null>(
  LAST_READ_KEY,
  (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const value = raw as LastRead;
    return typeof value.surah === 'number' && typeof value.ayah === 'number' ? value : null;
  },
  null,
);

export function useSettingsSnapshot(): Settings {
  return useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getSnapshot,
    settingsStore.getServerSnapshot,
  );
}

export function updateSettings(patch: Partial<Settings>): void {
  const next = { ...settingsStore.getSnapshot(), ...patch };
  writeJson(SETTINGS_KEY, next);
  settingsStore.invalidate();
}

export function resetSettings(): void {
  writeJson(SETTINGS_KEY, defaultSettings);
  settingsStore.invalidate();
}

export type LastRead = {
  surah: number;
  surahName: string;
  ayah: number;
  at: number;
};

export function useLastReadSnapshot(): LastRead | null {
  return useSyncExternalStore(
    lastReadStore.subscribe,
    lastReadStore.getSnapshot,
    lastReadStore.getServerSnapshot,
  );
}

export function writeLastRead(value: LastRead): void {
  writeJson(LAST_READ_KEY, value);
  lastReadStore.invalidate();
}

export type Bookmark = {
  surah: number;
  surahName: string;
  ayah: number;
  text: string;
  createdAt: number;
};

export function useBookmarksSnapshot(): Bookmark[] {
  return useSyncExternalStore(
    bookmarksStore.subscribe,
    bookmarksStore.getSnapshot,
    bookmarksStore.getServerSnapshot,
  );
}

export function isBookmarked(bookmarks: Bookmark[], surah: number, ayah: number): boolean {
  return bookmarks.some((item) => item.surah === surah && item.ayah === ayah);
}

export function toggleBookmark(bookmark: Omit<Bookmark, 'createdAt'>): Bookmark[] {
  const current = bookmarksStore.getSnapshot();
  const exists = isBookmarked(current, bookmark.surah, bookmark.ayah);
  const next = exists
    ? current.filter((item) => !(item.surah === bookmark.surah && item.ayah === bookmark.ayah))
    : [{ ...bookmark, createdAt: Date.now() }, ...current];

  writeJson(BOOKMARKS_KEY, next);
  bookmarksStore.invalidate();
  return next;
}

export function removeBookmark(surah: number, ayah: number): Bookmark[] {
  const next = bookmarksStore
    .getSnapshot()
    .filter((item) => !(item.surah === surah && item.ayah === ayah));

  writeJson(BOOKMARKS_KEY, next);
  bookmarksStore.invalidate();
  return next;
}

export function clearBookmarks(): void {
  writeJson(BOOKMARKS_KEY, []);
  bookmarksStore.invalidate();
}

export type AyahNote = {
  surah: number;
  ayah: number;
  text: string;
  updatedAt: number;
};

const NOTES_KEY = 'mishkat:notes';
const EMPTY_NOTES: AyahNote[] = [];

const notesStore = createStore<AyahNote[]>(
  NOTES_KEY,
  (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (item): item is AyahNote =>
            Boolean(item) &&
            typeof item.surah === 'number' &&
            typeof item.ayah === 'number' &&
            typeof item.text === 'string',
        )
      : EMPTY_NOTES,
  EMPTY_NOTES,
);

export function useNotesSnapshot(): AyahNote[] {
  return useSyncExternalStore(
    notesStore.subscribe,
    notesStore.getSnapshot,
    notesStore.getServerSnapshot,
  );
}

export function getAyahNote(
  notes: AyahNote[],
  surah: number,
  ayah: number,
): AyahNote | undefined {
  return notes.find((note) => note.surah === surah && note.ayah === ayah);
}

/** Reads one note reactively without exposing the whole notes list. */
export function useAyahNote(surah: number, ayah: number): AyahNote | null {
  const notes = useNotesSnapshot();
  return getAyahNote(notes, surah, ayah) ?? null;
}

/**
 * Saves a note. Blank text removes the note instead of storing an empty entry,
 * which keeps the notes store and the panel in sync with what the reader sees.
 */
export function saveAyahNote(note: Omit<AyahNote, 'updatedAt'>): AyahNote[] {
  const text = note.text.trim();
  const current = notesStore.getSnapshot().filter(
    (item) => !(item.surah === note.surah && item.ayah === note.ayah),
  );

  const next = text
    ? [{ ...note, text, updatedAt: Date.now() }, ...current].sort(
        (a, b) => b.updatedAt - a.updatedAt,
      )
    : current;

  writeJson(NOTES_KEY, next);
  notesStore.invalidate();
  return next;
}

export function removeAyahNote(surah: number, ayah: number): AyahNote[] {
  const next = notesStore
    .getSnapshot()
    .filter((item) => !(item.surah === surah && item.ayah === ayah));

  writeJson(NOTES_KEY, next);
  notesStore.invalidate();
  return next;
}

export type Theme = 'light' | 'dark';

let themeCache: Theme | null = null;
const THEME_EVENT = 'mishkat:theme-changed';

function resolveTheme(): Theme {
  if (!canUseStorage()) return 'light';

  const stored = window.localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getThemeSnapshot(): Theme {
  if (!themeCache) themeCache = resolveTheme();
  return themeCache;
}

function getThemeServerSnapshot(): Theme {
  return 'light';
}

function subscribeTheme(listener: () => void): () => void {
  const onChange = () => {
    themeCache = null;
    listener();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_KEY) onChange();
  };

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = () => {
    if (!window.localStorage.getItem(THEME_KEY)) onChange();
  };

  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  media.addEventListener('change', onSystemChange);

  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    media.removeEventListener('change', onSystemChange);
  };
}

export function useThemeSnapshot(): Theme {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeServerSnapshot);
}

export function setTheme(theme: Theme): void {
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors.
    }
  }

  themeCache = theme;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(THEME_EVENT));
}

export function toggleTheme(): void {
  setTheme(getThemeSnapshot() === 'dark' ? 'light' : 'dark');
}

const emptySubscribe = () => () => {};

/** False during SSR and hydration, true afterwards — without effects. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

const subscribeToUrl = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};

/** Reads a URL search param without opting the whole page into CSR. */
export function useUrlParam(name: string): string | null {
  return useSyncExternalStore(
    subscribeToUrl,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );
}

export type KhatmahPlan = {
  /** Gregorian date (yyyy-mm-dd) the plan starts on. */
  startDate: string;
  /** How many days the reader wants to finish the Quran in. */
  days: number;
  /** 0-based day indexes already completed. */
  completed: number[];
};

const KHATMAH_KEY = 'mishkat:khatmah';

function parseKhatmah(raw: unknown): KhatmahPlan | null {
  if (!raw || typeof raw !== 'object') return null;

  const value = raw as Partial<KhatmahPlan>;
  const days = Number(value.days);

  if (
    typeof value.startDate !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.startDate) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365
  ) {
    return null;
  }

  const completed = Array.isArray(value.completed)
    ? [...new Set(value.completed.filter((day): day is number => Number.isInteger(day) && day >= 0 && day < days))].sort((a, b) => a - b)
    : [];

  return { startDate: value.startDate, days, completed };
}

const khatmahStore = createStore<KhatmahPlan | null>(KHATMAH_KEY, parseKhatmah, null);

export function useKhatmahPlan(): KhatmahPlan | null {
  return useSyncExternalStore(
    khatmahStore.subscribe,
    khatmahStore.getSnapshot,
    khatmahStore.getServerSnapshot,
  );
}

export function saveKhatmahPlan(plan: KhatmahPlan): void {
  writeJson(KHATMAH_KEY, plan);
  khatmahStore.invalidate();
}

export function toggleKhatmahDay(day: number): void {
  const plan = khatmahStore.getSnapshot();
  if (!plan) return;

  const done = plan.completed.includes(day);
  const completed = done
    ? plan.completed.filter((item) => item !== day)
    : [...plan.completed, day].sort((a, b) => a - b);

  writeJson(KHATMAH_KEY, { ...plan, completed });
  khatmahStore.invalidate();
}

export function clearKhatmahPlan(): void {
  writeJson(KHATMAH_KEY, null);
  khatmahStore.invalidate();
}

export type PrayerLocation =
  | { kind: 'city'; id: string }
  | { kind: 'geo'; lat: number; lng: number; label: string };

const LOCATION_KEY = 'mishkat:prayer-location';

function parseLocation(raw: unknown): PrayerLocation | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<PrayerLocation>;

  if (value.kind === 'city' && typeof value.id === 'string' && value.id) {
    return { kind: 'city', id: value.id };
  }

  if (
    value.kind === 'geo' &&
    typeof value.lat === 'number' &&
    typeof value.lng === 'number' &&
    typeof value.label === 'string'
  ) {
    return { kind: 'geo', lat: value.lat, lng: value.lng, label: value.label };
  }

  return null;
}

const locationStore = createStore<PrayerLocation | null>(
  LOCATION_KEY,
  parseLocation,
  null,
);

export function usePrayerLocation(): PrayerLocation | null {
  return useSyncExternalStore(
    locationStore.subscribe,
    locationStore.getSnapshot,
    locationStore.getServerSnapshot,
  );
}

export function savePrayerLocation(location: PrayerLocation): void {
  writeJson(LOCATION_KEY, location);
  locationStore.invalidate();
}

export type AdhkarProgress = {
  /** Local date the counts belong to. A new day starts from zero. */
  date: string;
  /** Keyed by `${categoryId}:${dhikrId}`. */
  counts: Record<string, number>;
};

const ADHKAR_KEY = 'mishkat:adhkar';
const EMPTY_ADHKAR: AdhkarProgress = { date: '', counts: {} };

function parseAdhkar(raw: unknown): AdhkarProgress {
  if (!raw || typeof raw !== 'object') return EMPTY_ADHKAR;

  const value = raw as Partial<AdhkarProgress>;
  const counts: Record<string, number> = {};

  if (value.counts && typeof value.counts === 'object') {
    for (const [key, count] of Object.entries(value.counts)) {
      if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
        counts[key] = Math.floor(count);
      }
    }
  }

  return {
    date: typeof value.date === 'string' ? value.date : '',
    counts,
  };
}

const adhkarStore = createStore<AdhkarProgress>(ADHKAR_KEY, parseAdhkar, EMPTY_ADHKAR);

export function useAdhkarProgress(): AdhkarProgress {
  return useSyncExternalStore(
    adhkarStore.subscribe,
    adhkarStore.getSnapshot,
    adhkarStore.getServerSnapshot,
  );
}

/** Counts one repetition and stops at the dhikr's required total. */
export function incrementAdhkar(key: string, target: number): void {
  const today = dateKey();
  const current = adhkarStore.getSnapshot();
  const counts = current.date === today ? { ...current.counts } : {};
  const value = counts[key] ?? 0;

  if (value >= target) return;

  counts[key] = Math.min(target, value + 1);
  writeJson(ADHKAR_KEY, { date: today, counts });
  adhkarStore.invalidate();
}

export function resetAdhkarToday(): void {
  writeJson(ADHKAR_KEY, { date: dateKey(), counts: {} });
  adhkarStore.invalidate();
}

export type TarteelSession = {
  id: string;
  surah: number;
  from: number;
  to: number;
  mastered: boolean;
  createdAt: number;
};

const TARTEEL_KEY = 'mishkat:tarteel';
const EMPTY_TARTEEL: TarteelSession[] = [];

const tarteelStore = createStore<TarteelSession[]>(
  TARTEEL_KEY,
  (raw) =>
    Array.isArray(raw)
      ? raw
          .filter(
            (item): item is TarteelSession =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.surah === 'number' &&
              typeof item.from === 'number' &&
              typeof item.to === 'number' &&
              typeof item.mastered === 'boolean' &&
              typeof item.createdAt === 'number',
          )
          .slice(0, 200)
      : EMPTY_TARTEEL,
  EMPTY_TARTEEL,
);

export function useTarteelSessions(): TarteelSession[] {
  return useSyncExternalStore(
    tarteelStore.subscribe,
    tarteelStore.getSnapshot,
    tarteelStore.getServerSnapshot,
  );
}

export function saveTarteelSession(
  session: Omit<TarteelSession, 'id' | 'createdAt'>,
): TarteelSession {
  const saved: TarteelSession = {
    ...session,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };

  writeJson(TARTEEL_KEY, [saved, ...tarteelStore.getSnapshot()].slice(0, 200));
  tarteelStore.invalidate();
  return saved;
}

export function clearTarteelSessions(): void {
  writeJson(TARTEEL_KEY, []);
  tarteelStore.invalidate();
}

export type WirdProgress = {
  /** Days where the Quran portion, adhkar and hadith were all completed. */
  days: string[];
  /** Days the reader marked the daily hadith as read. */
  hadithDays: string[];
};

const WIRD_KEY = 'mishkat:wird';
const EMPTY_WIRD: WirdProgress = { days: [], hadithDays: [] };

function parseDateList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value.filter(
        (item): item is string =>
          typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item),
      ),
    ),
  ]
    .sort()
    .slice(-400);
}

function parseWird(raw: unknown): WirdProgress {
  if (!raw || typeof raw !== 'object') return EMPTY_WIRD;
  const value = raw as Partial<WirdProgress>;

  return {
    days: parseDateList(value.days),
    hadithDays: parseDateList(value.hadithDays),
  };
}

const wirdStore = createStore<WirdProgress>(WIRD_KEY, parseWird, EMPTY_WIRD);

export function useWirdProgress(): WirdProgress {
  return useSyncExternalStore(
    wirdStore.subscribe,
    wirdStore.getSnapshot,
    wirdStore.getServerSnapshot,
  );
}

export function setHadithReadToday(read: boolean): void {
  const today = dateKey();
  const current = wirdStore.getSnapshot();
  const hadithDays = read
    ? [...new Set([...current.hadithDays, today])].sort()
    : current.hadithDays.filter((day) => day !== today);

  writeJson(WIRD_KEY, { ...current, hadithDays });
  wirdStore.invalidate();
}

export function markWirdDay(day: string = dateKey()): void {
  const current = wirdStore.getSnapshot();
  if (current.days.includes(day)) return;

  writeJson(WIRD_KEY, {
    ...current,
    days: [...current.days, day].sort().slice(-400),
  });
  wirdStore.invalidate();
}


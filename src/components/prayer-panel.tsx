'use client';

import { useEffect, useState } from 'react';
import { CompassIcon, MapPinIcon } from '@/components/icons';
import {
  DEFAULT_CITY_ID,
  formatClock,
  getPrayerCity,
  parseClock,
  prayerCities,
  qiblaBearing,
} from '@/lib/prayer';
import { toArabicDigits } from '@/lib/quran';
import {
  savePrayerLocation,
  useHydrated,
  usePrayerLocation,
  type PrayerLocation,
} from '@/lib/storage';

const PRAYER_KEYS: { key: string; label: string; prayer: boolean }[] = [
  { key: 'Fajr', label: 'الفجر', prayer: true },
  { key: 'Sunrise', label: 'الشروق', prayer: false },
  { key: 'Dhuhr', label: 'الظهر', prayer: true },
  { key: 'Asr', label: 'العصر', prayer: true },
  { key: 'Maghrib', label: 'المغرب', prayer: true },
  { key: 'Isha', label: 'العشاء', prayer: true },
];

type PrayerEntry = {
  key: string;
  label: string;
  prayer: boolean;
  hours: number;
  minutes: number;
};

type PrayerData = {
  entries: PrayerEntry[];
  hijri: string;
  timezone: string;
};

type Fetched = { key: string; data: PrayerData };

type Datum = {
  timings: Record<string, string>;
  date: { hijri?: { day?: string; month?: { ar?: string }; year?: string } };
  meta?: { timezone?: string };
};

export function PrayerPanel() {
  const hydrated = useHydrated();
  const savedLocation = usePrayerLocation();
  const [now, setNow] = useState<number | null>(null);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const location: PrayerLocation = savedLocation ?? { kind: 'city', id: DEFAULT_CITY_ID };
  const city = location.kind === 'city' ? getPrayerCity(location.id) : undefined;
  const lat = location.kind === 'geo' ? location.lat : (city?.lat ?? 30.0444);
  const lng = location.kind === 'geo' ? location.lng : (city?.lng ?? 31.2357);
  const method = city?.method ?? 5;

  const today = now === null ? null : new Date(now);
  const dateKey = today
    ? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    : '';
  const requestKey = `${lat.toFixed(4)},${lng.toFixed(4)},${method},${dateKey},${attempt}`;

  // Reading the clock in an effect keeps the prerendered page deterministic and
  // avoids a hydration mismatch. The panel shows a skeleton until this runs.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const frame = window.requestAnimationFrame(tick);
    const timer = window.setInterval(tick, 30_000);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!today) return;

    const controller = new AbortController();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const url = new URL(`https://api.aladhan.com/v1/timings/${day}-${month}-${today.getFullYear()}`);
    url.searchParams.set('latitude', String(lat));
    url.searchParams.set('longitude', String(lng));
    url.searchParams.set('method', String(method));

    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر جلب المواقيت');
        return response.json() as Promise<{ data: Datum }>;
      })
      .then((payload) => {
        const datum = payload.data;
        const entries = PRAYER_KEYS.flatMap(({ key, label, prayer }) => {
          const clock = parseClock(datum.timings?.[key] ?? '');
          if (!clock) return [];
          return [{ key, label, prayer, ...clock }];
        });

        if (!entries.length) throw new Error('مواقيت غير متاحة');

        const hijri = datum.date?.hijri;
        const hijriLabel = hijri?.day
          ? `${toArabicDigits(hijri.day)} ${hijri.month?.ar ?? ''} ${toArabicDigits(hijri.year ?? '')}`.trim()
          : '';

        setFetched({
          key: requestKey,
          data: { entries, hijri: hijriLabel, timezone: datum.meta?.timezone ?? '' },
        });
        setFailedKey(null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setFailedKey(requestKey);
      });

    return () => controller.abort();
    // `today` is derived from `now`; the date key covers the day change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, method, dateKey, attempt, requestKey]);

  if (!hydrated || !today) {
    return (
      <div className="mt-8 space-y-4" aria-label="جارٍ التحميل">
        <div className="h-40 animate-pulse rounded-2xl bg-foreground/[0.06]" />
        <div className="h-56 animate-pulse rounded-2xl bg-foreground/[0.06]" />
      </div>
    );
  }

  const data = fetched?.key === requestKey ? fetched.data : null;
  const failed = failedKey === requestKey;

  const nowMinutes = today.getHours() * 60 + today.getMinutes();
  const next = data
    ? (data.entries.find((entry) => entry.prayer && entry.hours * 60 + entry.minutes > nowMinutes) ??
      null)
    : null;
  const nextTomorrow = Boolean(data && !next);
  const nextEntry = data ? (next ?? data.entries.find((entry) => entry.key === 'Fajr') ?? null) : null;
  const minutesLeft = nextEntry
    ? (nextEntry.hours * 60 + nextEntry.minutes - nowMinutes + 1440) % 1440
    : 0;

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('المتصفح لا يدعم تحديد الموقع. اختر مدينتك من القائمة.');
      return;
    }

    setLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        savePrayerLocation({
          kind: 'geo',
          lat: Number(position.coords.latitude.toFixed(4)),
          lng: Number(position.coords.longitude.toFixed(4)),
          label: 'موقعي الحالي',
        });
        setLocating(false);
      },
      () => {
        setGeoError('لم نتمكن من الوصول إلى موقعك. اختر مدينتك من القائمة.');
        setLocating(false);
      },
      { timeout: 10_000, maximumAge: 600_000 },
    );
  };

  const locationLabel =
    location.kind === 'geo' ? location.label : `${city?.name ?? 'القاهرة'}، ${city?.country ?? 'مصر'}`;
  const bearing = qiblaBearing(lat, lng);

  return (
    <div className="mt-8 space-y-5">
      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="prayer-city" className="text-[10px] uppercase tracking-[0.24em] text-muted">
              الموقع
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <MapPinIcon size={16} className="shrink-0 text-accent" />
              <select
                id="prayer-city"
                value={location.kind === 'city' ? location.id : ''}
                onChange={(event) => {
                  if (!event.target.value) return;
                  savePrayerLocation({ kind: 'city', id: event.target.value });
                }}
                className="w-full max-w-xs rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
              >
                {location.kind === 'geo' ? <option value="">موقعي الحالي</option> : null}
                {prayerCities.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {item.country}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-[11px] font-medium text-muted transition-colors hover:border-accent/50 hover:text-foreground disabled:opacity-60"
          >
            <CompassIcon size={14} />
            {locating ? 'جارٍ التحديد…' : 'استخدم موقعي'}
          </button>
        </div>

        {geoError ? <p className="mt-2 text-[11px] text-red-400">{geoError}</p> : null}

        <div className="mt-5 rounded-2xl border border-accent/20 bg-accent/[0.06] px-4 py-4">
          {data && nextEntry ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-muted">الصلاة القادمة</p>
                <p className="mt-1 font-display text-2xl font-semibold">
                  {nextEntry.label}
                  {nextTomorrow ? (
                    <span className="ms-2 text-xs font-normal text-muted">غدًا</span>
                  ) : null}
                </p>
              </div>
              <div className="text-end">
                <p className="font-display text-xl font-semibold text-primary">
                  {formatClock(nextEntry.hours, nextEntry.minutes)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {minutesLeft > 0
                    ? minutesLeft >= 60
                      ? `بعد ${toArabicDigits(Math.floor(minutesLeft / 60))} س ${toArabicDigits(minutesLeft % 60)} د`
                      : `بعد ${toArabicDigits(minutesLeft)} د`
                    : 'حان الوقت الآن'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">
              {failed ? 'تعذر جلب المواقيت لهذا الموقع.' : 'جارٍ جلب المواقيت…'}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span>{locationLabel}</span>
            {data?.hijri ? <span>· {data.hijri} هـ</span> : null}
            {data?.timezone ? <span>· {data.timezone}</span> : null}
          </div>
        </div>

        {failed ? (
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="mt-3 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-foreground"
          >
            إعادة المحاولة
          </button>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-[1.3fr_1fr]">
        <div className="surface-card p-5 sm:p-6">
          <p className="text-sm font-semibold">مواقيت اليوم</p>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {PRAYER_KEYS.map(({ key, label, prayer }) => {
              const entry = data?.entries.find((item) => item.key === key);
              const isNext = nextEntry?.key === key && data !== null;

              return (
                <li
                  key={key}
                  className={`rounded-xl border px-3 py-2.5 ${
                    isNext ? 'border-accent/40 bg-accent/[0.07]' : 'border-border/70'
                  } ${prayer ? '' : 'opacity-70'}`}
                >
                  <p className="text-[11px] text-muted">{label}</p>
                  <p className="mt-0.5 font-display text-base font-semibold">
                    {entry ? formatClock(entry.hours, entry.minutes) : '—'}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[10px] leading-5 text-muted">
            تُحسب المواقيت عبر Aladhan وفق طريقة الحساب المعتمدة في المدينة المختارة، وقد
            تختلف دقائق قليلة عن مسجدك.
          </p>
        </div>

        <div className="surface-card p-5 sm:p-6">
          <div className="flex items-center gap-1.5 text-primary">
            <CompassIcon size={16} />
            <p className="text-sm font-semibold">اتجاه القبلة</p>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <div className="relative size-36 rounded-full border border-border bg-surface-2/50">
              <svg viewBox="0 0 200 200" className="size-full" aria-hidden="true">
                <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" strokeOpacity="0.15" />
                <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeOpacity="0.1" />
                {Array.from({ length: 36 }, (_, index) => {
                  const angle = (index * 10 * Math.PI) / 180;
                  const inner = index % 9 === 0 ? 72 : 84;
                  return (
                    <line
                      key={index}
                      x1={100 + Math.sin(angle) * inner}
                      y1={100 - Math.cos(angle) * inner}
                      x2={100 + Math.sin(angle) * 92}
                      y2={100 - Math.cos(angle) * 92}
                      stroke="currentColor"
                      strokeOpacity={index % 9 === 0 ? 0.35 : 0.15}
                      strokeWidth={index % 9 === 0 ? 2 : 1}
                    />
                  );
                })}
                <text x="100" y="30" textAnchor="middle" fontSize="13" fill="currentColor" opacity="0.6">
                  شمال
                </text>
                <text x="174" y="105" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.45">
                  شرق
                </text>
                <text x="100" y="180" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.45">
                  جنوب
                </text>
                <text x="26" y="105" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.45">
                  غرب
                </text>
                <g transform={`rotate(${bearing} 100 100)`}>
                  <line
                    x1="100"
                    y1="118"
                    x2="100"
                    y2="46"
                    stroke="#0c4a3b"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="text-primary"
                    style={{ stroke: 'var(--primary)' }}
                  />
                  <path d="M100 34 L92 52 L108 52 Z" fill="var(--accent)" />
                </g>
                <circle cx="100" cy="100" r="6" fill="var(--primary)" />
              </svg>
            </div>
          </div>

          <p className="mt-4 text-center text-sm">
            <span className="font-display text-xl font-semibold text-primary">
              {toArabicDigits(Math.round(bearing))}°
            </span>
            <span className="ms-1.5 text-xs text-muted">من الشمال</span>
          </p>
          <p className="mt-2 text-center text-[10px] leading-5 text-muted">
            ثبّت أعلى الشاشة على الشمال، ثم اتجه مع السهم. لا تحتاج إنترنت لهذا الحساب.
          </p>
        </div>
      </div>
    </div>
  );
}

export type PrayerCity = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  /** Aladhan calculation method id. */
  method: number;
};

/**
 * A short list of major cities so the page works without a location permission.
 * The method follows the convention commonly used in each country.
 */
export const prayerCities: PrayerCity[] = [
  { id: 'cairo', name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357, method: 5 },
  { id: 'alexandria', name: 'الإسكندرية', country: 'مصر', lat: 31.2001, lng: 29.9187, method: 5 },
  { id: 'giza', name: 'الجيزة', country: 'مصر', lat: 30.0131, lng: 31.2089, method: 5 },
  { id: 'mansoura', name: 'المنصورة', country: 'مصر', lat: 31.0409, lng: 31.3785, method: 5 },
  { id: 'asyut', name: 'أسيوط', country: 'مصر', lat: 27.1809, lng: 31.1837, method: 5 },
  { id: 'makkah', name: 'مكة المكرمة', country: 'السعودية', lat: 21.4225, lng: 39.8262, method: 4 },
  { id: 'madinah', name: 'المدينة المنورة', country: 'السعودية', lat: 24.5247, lng: 39.5692, method: 4 },
  { id: 'riyadh', name: 'الرياض', country: 'السعودية', lat: 24.7136, lng: 46.6753, method: 4 },
  { id: 'jeddah', name: 'جدة', country: 'السعودية', lat: 21.4858, lng: 39.1925, method: 4 },
  { id: 'dammam', name: 'الدمام', country: 'السعودية', lat: 26.4207, lng: 50.0888, method: 4 },
  { id: 'dubai', name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708, method: 16 },
  { id: 'abudhabi', name: 'أبو ظبي', country: 'الإمارات', lat: 24.4539, lng: 54.3773, method: 16 },
  { id: 'doha', name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.531, method: 10 },
  { id: 'kuwait', name: 'مدينة الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774, method: 9 },
  { id: 'manama', name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.586, method: 8 },
  { id: 'muscat', name: 'مسقط', country: 'عُمان', lat: 23.588, lng: 58.3829, method: 8 },
  { id: 'sanaa', name: 'صنعاء', country: 'اليمن', lat: 15.3694, lng: 44.191, method: 4 },
  { id: 'amman', name: 'عمّان', country: 'الأردن', lat: 31.9539, lng: 35.9106, method: 3 },
  { id: 'quds', name: 'القدس', country: 'فلسطين', lat: 31.7683, lng: 35.2137, method: 3 },
  { id: 'gaza', name: 'غزة', country: 'فلسطين', lat: 31.5017, lng: 34.4668, method: 3 },
  { id: 'beirut', name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018, method: 3 },
  { id: 'damascus', name: 'دمشق', country: 'سوريا', lat: 33.5138, lng: 36.2765, method: 3 },
  { id: 'baghdad', name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661, method: 3 },
  { id: 'khartoum', name: 'الخرطوم', country: 'السودان', lat: 15.5007, lng: 32.5599, method: 5 },
  { id: 'tripoli', name: 'طرابلس', country: 'ليبيا', lat: 32.8872, lng: 13.1913, method: 5 },
  { id: 'tunis', name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815, method: 3 },
  { id: 'algiers', name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588, method: 3 },
  { id: 'rabat', name: 'الرباط', country: 'المغرب', lat: 34.0209, lng: -6.8416, method: 3 },
  { id: 'casablanca', name: 'الدار البيضاء', country: 'المغرب', lat: 33.5731, lng: -7.5898, method: 3 },
  { id: 'istanbul', name: 'إستانبول', country: 'تركيا', lat: 41.0082, lng: 28.9784, method: 13 },
  { id: 'london', name: 'لندن', country: 'بريطانيا', lat: 51.5074, lng: -0.1278, method: 3 },
  { id: 'paris', name: 'باريس', country: 'فرنسا', lat: 48.8566, lng: 2.3522, method: 12 },
  { id: 'berlin', name: 'برلين', country: 'ألمانيا', lat: 52.52, lng: 13.405, method: 3 },
  { id: 'newyork', name: 'نيويورك', country: 'أمريكا', lat: 40.7128, lng: -74.006, method: 2 },
  { id: 'toronto', name: 'تورونتو', country: 'كندا', lat: 43.6532, lng: -79.3832, method: 2 },
  { id: 'kualalumpur', name: 'كوالالمبور', country: 'ماليزيا', lat: 3.139, lng: 101.6869, method: 11 },
  { id: 'jakarta', name: 'جاكرتا', country: 'إندونيسيا', lat: -6.2088, lng: 106.8456, method: 11 },
  { id: 'karachi', name: 'كراتشي', country: 'باكستان', lat: 24.8607, lng: 67.0011, method: 1 },
  { id: 'islamabad', name: 'إسلام آباد', country: 'باكستان', lat: 33.6844, lng: 73.0479, method: 1 },
  { id: 'dhaka', name: 'دكا', country: 'بنغلاديش', lat: 23.8103, lng: 90.4125, method: 1 },
  { id: 'lagos', name: 'لاغوس', country: 'نيجيريا', lat: 6.5244, lng: 3.3792, method: 3 },
];

export const DEFAULT_CITY_ID = 'cairo';

export function getPrayerCity(id: string): PrayerCity | undefined {
  return prayerCities.find((city) => city.id === id);
}

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const RAD = Math.PI / 180;

/**
 * Initial bearing (degrees clockwise from true north) from a coordinate to the
 * Kaaba. Computed locally so the qibla works offline.
 */
export function qiblaBearing(lat: number, lng: number): number {
  const phi = lat * RAD;
  const deltaLng = (KAABA_LNG - lng) * RAD;
  const kaabaPhi = KAABA_LAT * RAD;

  const y = Math.sin(deltaLng);
  const x = Math.cos(phi) * Math.tan(kaabaPhi) - Math.sin(phi) * Math.cos(deltaLng);
  const bearing = Math.atan2(y, x) / RAD;

  return (bearing + 360) % 360;
}

/** Aladhan returns values like "05:12" or "05:12 (EET)". */
export function parseClock(value: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  return { hours, minutes };
}

export function formatClock(hours: number, minutes: number): string {
  return new Intl.DateTimeFormat('ar-EG', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(2000, 0, 1, hours, minutes));
}

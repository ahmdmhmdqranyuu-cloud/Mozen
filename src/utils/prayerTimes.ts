import { CityLocation, DstMode, HighLatitudeRule, PrayerKey, PrayerTime } from '../types';
import { WORLD_CITIES } from '../data/worldCitiesData';

export const CITIES_LIST: CityLocation[] = WORLD_CITIES;

export const DST_MODE_STORAGE_KEY = 'moazen_dst_mode_v1';

export interface CalculationMethodInfo {
  id: string;
  name: string;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number;
}

export interface AsrMethodInfo {
  id: 'standard' | 'hanafi';
  name: string;
}

export interface HighLatitudeRuleInfo {
  id: HighLatitudeRule;
  name: string;
  description: string;
}

export interface DaylightSavingStatus {
  isSystemSummerTime: boolean;
  standardWinterOffsetHours: number;
  currentSystemOffsetHours: number;
  effectiveOffsetHours: number;
  activeMode: DstMode;
  timeZoneName: string;
}

export interface PrayerDiagnosticsEntry {
  timestamp: string;
  cityName: string;
  latitude: number;
  longitude: number;
  methodId: string;
  asrMethod: 'standard' | 'hanafi';
  highLatitudeRule: HighLatitudeRule;
  dstMode: DstMode;
  adjustments: Partial<Record<PrayerKey, number>>;
  chronologyValid: boolean;
  warnings: string[];
}

export interface RamadanImsakiaDay {
  dayNumber: number;
  hijriDate: string;
  gregorianDateStr: string;
  imsak: string;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  fastingDurationStr: string;
  isToday: boolean;
  date: Date;
}

export interface NextPrayerInfo {
  nextPrayer: PrayerTime;
  countdownStr: string;
  secondsStr: string;
  isNextDay: boolean;
}

export interface ActiveIqamaCountdown {
  prayerKey: PrayerKey;
  prayerName: string;
  azanTimeStr: string;
  iqamaTimeStr: string;
  iqamaTimestamp: Date;
  remainingSeconds: number;
  minutes: number;
  seconds: number;
  countdownStr: string;
  progressPercent: number;
}

export interface NightThirdsInfo {
  maghribTime: Date;
  fajrTime: Date;
  firstThirdEnd: Date;
  midnight: Date;
  lastThirdStart: Date;
  durationMs: number;
  firstThirdEndFormatted: string;
  midnightFormatted: string;
  lastThirdStartFormatted: string;
}

export const HIGH_LATITUDE_RULES: HighLatitudeRuleInfo[] = [
  {
    id: 'angle_based',
    name: 'القاعدة الزاوية (Angle Based - الموصى بها)',
    description: 'تقدير الفجر والعشاء بنسبة الزاوية ÷ 60 من طول الليل عند خطوط العرض العليا',
  },
  {
    id: 'one_seventh',
    name: 'سبُع الليل (One-Seventh of Night)',
    description: 'حساب الفجر قبل الشروق بسبع الليل والعشاء بعد المغرب بسبع الليل',
  },
  {
    id: 'middle_of_night',
    name: 'منتصف الليل (Middle of Night)',
    description: 'تقسيم الليل إلى نصفين متساويين في المناطق القطبية',
  },
  {
    id: 'safe_latitude',
    name: 'الحد الآمن ±48° (Safe Latitude Fallback)',
    description: 'اعتماد خط عرض آمن (±48.5°) عند انعدام الشفق أو شمس منتصف الليل',
  },
];

export const CALCULATION_METHODS: CalculationMethodInfo[] = [
  {
    id: 'egypt',
    name: 'الهيئة العامة المصرية للمساحة (الفجر 19.5°، العشاء 17.5°)',
    fajrAngle: 19.5,
    ishaAngle: 17.5,
    ishaInterval: 0,
  },
  {
    id: 'makkah',
    name: 'جامعة أم القرى - مكة المكرمة (الفجر 18.5°، العشاء 90 دقيقة)',
    fajrAngle: 18.5,
    ishaAngle: 0,
    ishaInterval: 90,
  },
  {
    id: 'mwl',
    name: 'رابطة العالم الإسلامي (الفجر 18°، العشاء 17°)',
    fajrAngle: 18,
    ishaAngle: 17,
    ishaInterval: 0,
  },
  {
    id: 'dubai',
    name: 'الشؤون الإسلامية بدبي والإمارات والخليج (الفجر 18.2°، العشاء 18.2°)',
    fajrAngle: 18.2,
    ishaAngle: 18.2,
    ishaInterval: 0,
  },
  {
    id: 'uoif',
    name: 'اتحاد المنظمات الإسلامية في فرنسا - UOIF (الفجر 12°، العشاء 12°)',
    fajrAngle: 12,
    ishaAngle: 12,
    ishaInterval: 0,
  },
  {
    id: 'karachi',
    name: 'جامعة العلوم الإسلامية بكراتشي (الفجر 18°، العشاء 18°)',
    fajrAngle: 18,
    ishaAngle: 18,
    ishaInterval: 0,
  },
  {
    id: 'isna',
    name: 'الجمعية الإسلامية لأمريكا الشمالية - ISNA (الفجر 15°، العشاء 15°)',
    fajrAngle: 15,
    ishaAngle: 15,
    ishaInterval: 0,
  },
  {
    id: 'kuwait',
    name: 'وزارة الأوقاف والشؤون الإسلامية بالكويت (الفجر 18°، العشاء 17.5°)',
    fajrAngle: 18,
    ishaAngle: 17.5,
    ishaInterval: 0,
  },
  {
    id: 'qatar',
    name: 'وزارة الأوقاف والشؤون الإسلامية بقطر (الفجر 18°، العشاء 90 دقيقة)',
    fajrAngle: 18,
    ishaAngle: 0,
    ishaInterval: 90,
  },
  {
    id: 'diyanet',
    name: 'رئاسة الشؤون الدينية التركية - Diyanet (الفجر 18°، العشاء 17°)',
    fajrAngle: 18,
    ishaAngle: 17,
    ishaInterval: 0,
  },
];

export const ASR_METHODS: AsrMethodInfo[] = [
  {
    id: 'standard',
    name: 'جمهور الفقهاء (الشافعي، المالكي، الحنبلي) - ظل الشيء مثله',
  },
  {
    id: 'hanafi',
    name: 'المذهب الحنفي - ظل الشيء مثليه',
  },
];

export const DEFAULT_IQAMA_MINUTES: Record<PrayerKey, number> = {
  fajr: 15,
  sunrise: 0,
  duha: 0,
  dhuhr: 15,
  asr: 15,
  maghrib: 7,
  isha: 15,
};

const MAX_DIAGNOSTICS = 40;
const diagnosticsLog: PrayerDiagnosticsEntry[] = [];
let lastDiagnosticsSignature = '';

function recordDiagnostics(entry: PrayerDiagnosticsEntry) {
  const sig = `${entry.timestamp.slice(0, 10)}|${entry.cityName}|${entry.latitude.toFixed(3)},${entry.longitude.toFixed(3)}|${entry.methodId}|${entry.asrMethod}|${entry.highLatitudeRule}|${entry.dstMode}|${JSON.stringify(entry.adjustments)}`;
  if (sig !== lastDiagnosticsSignature || entry.warnings.length !== 0) {
    lastDiagnosticsSignature = sig;
    diagnosticsLog.push(entry);
    if (diagnosticsLog.length > MAX_DIAGNOSTICS) {
      diagnosticsLog.splice(0, diagnosticsLog.length - MAX_DIAGNOSTICS);
    }
  }
}

export function getPrayerDiagnostics(): PrayerDiagnosticsEntry[] {
  return [...diagnosticsLog];
}

export function getSavedDstMode(): DstMode {
  try {
    const val = localStorage.getItem(DST_MODE_STORAGE_KEY);
    if (val === 'auto' || val === 'summer' || val === 'winter') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export function setSavedDstMode(mode: DstMode): void {
  try {
    localStorage.setItem(DST_MODE_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent('dstModeChanged', { detail: mode }));
  } catch {
    // ignore
  }
}

function estimateTimezoneOffsetFromLng(longitude: number): number {
  if (!Number.isFinite(longitude)) return 0;
  const approx = Math.round(Math.max(-180, Math.min(180, longitude)) / 15);
  return Math.max(-12, Math.min(14, approx));
}

function getTimezoneOffsetHours(date: Date, timeZone?: string, fallbackLng?: number): number {
  if (timeZone && timeZone.trim().length > 0) {
    try {
      const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
      const tzDate = new Date(date.toLocaleString('en-US', { timeZone }));
      const diffHours = (tzDate.getTime() - utcDate.getTime()) / 3600000;
      if (Number.isFinite(diffHours)) return diffHours;
    } catch {
      // fallback
    }
  }
  if (typeof fallbackLng === 'number' && Number.isFinite(fallbackLng)) {
    return estimateTimezoneOffsetFromLng(fallbackLng);
  }
  return -date.getTimezoneOffset() / 60;
}

export function detectDaylightSavingStatus(
  date: Date = new Date(),
  timeZone?: string,
  longitude?: number
): DaylightSavingStatus {
  const hasExplicitTz = Boolean(timeZone && timeZone.trim().length > 0);
  const resolvedTz = hasExplicitTz
    ? timeZone!.trim()
    : typeof longitude === 'number' && Number.isFinite(longitude)
    ? `UTC${estimateTimezoneOffsetFromLng(longitude) >= 0 ? '+' : ''}${estimateTimezoneOffsetFromLng(longitude)}`
    : (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '') ||
      'Africa/Cairo';

  const jan = new Date(date.getFullYear(), 0, 15, 12, 0, 0);
  const jul = new Date(date.getFullYear(), 6, 15, 12, 0, 0);
  const janOffset = getTimezoneOffsetHours(jan, hasExplicitTz ? resolvedTz : undefined, longitude);
  const julOffset = getTimezoneOffsetHours(jul, hasExplicitTz ? resolvedTz : undefined, longitude);
  const currentOffset = getTimezoneOffsetHours(
    date,
    hasExplicitTz ? resolvedTz : undefined,
    longitude
  );

  const winterOffset = Math.min(janOffset, julOffset);
  const isSummer = Math.abs(julOffset - janOffset) >= 0.5 && currentOffset > winterOffset + 0.25;
  const activeMode = getSavedDstMode();

  let effectiveOffset = currentOffset;
  if (activeMode === 'summer') {
    effectiveOffset = winterOffset + 1;
  } else if (activeMode === 'winter') {
    effectiveOffset = winterOffset;
  }

  return {
    isSystemSummerTime: isSummer,
    standardWinterOffsetHours: winterOffset,
    currentSystemOffsetHours: currentOffset,
    effectiveOffsetHours: effectiveOffset,
    activeMode,
    timeZoneName: resolvedTz,
  };
}

export function isEgyptCity(city?: Partial<CityLocation> | null): boolean {
  if (!city) return false;
  const code = (city.countryCode || '').trim().toUpperCase();
  if (code === 'EG') return true;
  const tz = (city.timezone || '').trim();
  if (tz === 'Africa/Cairo') return true;
  const country = `${city.country || ''} ${city.countryEn || ''}`.trim().toLowerCase();
  if (country.includes('مصر') || country.includes('egypt')) return true;
  return false;
}

export function resolveCalculationMethodId(methodId?: string): string {
  const normalized = (methodId || 'egypt').trim().toLowerCase();
  if (
    normalized === 'egypt' ||
    normalized === 'egas' ||
    normalized === 'egyptian' ||
    normalized.includes('egyptian_general_authority') ||
    normalized.includes('egypt')
  ) {
    return 'egypt';
  }
  if (normalized === 'umm_al_qura' || normalized === 'makkah' || normalized.includes('qura')) {
    return 'makkah';
  }
  if (normalized === 'uae' || normalized === 'gulf' || normalized === 'dubai') {
    return 'dubai';
  }
  if (normalized === 'france' || normalized === 'uoif') {
    return 'uoif';
  }
  if (normalized === 'muslim_world_league' || normalized === 'mwl') {
    return 'mwl';
  }
  if (normalized === 'north_america' || normalized === 'isna') {
    return 'isna';
  }
  return CALCULATION_METHODS.some((m) => m.id === normalized) ? normalized : 'egypt';
}

export function resolveRecommendedMethodForCity(
  city?: Partial<CityLocation> | null,
  fallbackMethod?: string
): string {
  if (isEgyptCity(city)) {
    return 'egypt';
  }
  if (city?.recommendedMethod) {
    return resolveCalculationMethodId(city.recommendedMethod);
  }
  return resolveCalculationMethodId(fallbackMethod || 'egypt');
}

function sanitizeCoordinates(city?: Partial<CityLocation>): {
  latitude: number;
  longitude: number;
  warnings: string[];
} {
  const warnings: string[] = [];
  let latitude = Number(city?.latitude);
  let longitude = Number(city?.longitude);

  if (Number.isFinite(latitude)) {
    if (latitude < -90 || latitude > 90) {
      warnings.push(`Out-of-range latitude ${latitude}, clamped to [-90, 90]`);
      latitude = Math.max(-90, Math.min(90, latitude));
    }
  } else {
    warnings.push(`Invalid latitude "${String(city?.latitude)}", fallback to Makkah 21.4225`);
    latitude = 21.4225;
  }

  if (Number.isFinite(longitude)) {
    if (longitude < -180 || longitude > 180) {
      warnings.push(`Out-of-range longitude ${longitude}, clamped to [-180, 180]`);
      longitude = Math.max(-180, Math.min(180, longitude));
    }
  } else {
    warnings.push(`Invalid longitude "${String(city?.longitude)}", fallback to Makkah 39.8262`);
    longitude = 39.8262;
  }

  return { latitude, longitude, warnings };
}

function sanitizeManualAdjustments(
  adjustments?: Partial<Record<PrayerKey, number>>
): Partial<Record<PrayerKey, number>> {
  if (!adjustments) return {};
  const keys: PrayerKey[] = ['fajr', 'sunrise', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const sanitized: Partial<Record<PrayerKey, number>> = {};
  for (const k of keys) {
    const val = adjustments[k];
    if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
      sanitized[k] = Math.max(-60, Math.min(60, Math.round(val)));
    }
  }
  return sanitized;
}

export function validatePrayerChronology(prayers: PrayerTime[]): boolean {
  const map = new Map<PrayerKey, number>();
  for (const p of prayers) {
    const ms = p.timestamp.getTime();
    if (!Number.isFinite(ms)) return false;
    map.set(p.key, ms);
  }
  const fajr = map.get('fajr') ?? 0;
  const sunrise = map.get('sunrise') ?? 0;
  const duha = map.get('duha') ?? 0;
  const dhuhr = map.get('dhuhr') ?? 0;
  const asr = map.get('asr') ?? 0;
  const maghrib = map.get('maghrib') ?? 0;
  const isha = map.get('isha') ?? 0;

  return (
    fajr < sunrise &&
    sunrise <= duha &&
    duha < dhuhr &&
    dhuhr < asr &&
    asr < maghrib &&
    maghrib < isha
  );
}

function computeSolarEphemeris(
  year: number,
  month: number,
  day: number
): { declinationDeg: number; eqOfTimeMin: number } {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    B -
    1524.5 -
    2451545;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const fixAngle = (deg: number) => {
    const mod = deg % 360;
    return mod < 0 ? mod + 360 : mod;
  };

  const g = fixAngle(357.529 + 0.98560028 * jd);
  const q = fixAngle(280.459 + 0.98564736 * jd);
  const L = fixAngle(q + 1.915 * Math.sin(toRad(g)) + 0.02 * Math.sin(toRad(2 * g)));
  const e = 23.439 - 0.00000036 * jd;
  const RA =
    fixAngle(toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L))))) /
    15;
  const decl = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));

  let eqT = q / 15 - RA;
  if (eqT > 12) eqT -= 24;
  if (eqT < -12) eqT += 24;

  return {
    declinationDeg: decl,
    eqOfTimeMin: eqT * 60,
  };
}

export function calculatePrayerTimes(
  city: CityLocation,
  date: Date = new Date(),
  methodId: string = 'egypt',
  asrMethod: 'standard' | 'hanafi' = 'standard',
  manualAdjustments: Partial<Record<PrayerKey, number>> = {},
  dstModeOverride?: DstMode,
  highLatitudeRule: HighLatitudeRule = 'angle_based'
): PrayerTime[] {
  const resolvedId = resolveCalculationMethodId(methodId);
  const method = CALCULATION_METHODS.find((m) => m.id === resolvedId) || CALCULATION_METHODS[0];
  const { latitude, longitude, warnings } = sanitizeCoordinates(city);
  const dstStatus = detectDaylightSavingStatus(date, city?.timezone, longitude);
  const activeDstMode = dstModeOverride || dstStatus.activeMode;

  let tzOffsetHours = dstStatus.currentSystemOffsetHours;
  if (activeDstMode === 'summer') {
    tzOffsetHours = dstStatus.standardWinterOffsetHours + 1;
  } else if (activeDstMode === 'winter') {
    tzOffsetHours = dstStatus.standardWinterOffsetHours;
  }

  const { declinationDeg, eqOfTimeMin } = computeSolarEphemeris(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );

  const effectiveLat =
    highLatitudeRule === 'safe_latitude' && Math.abs(latitude) > 48.5
      ? latitude >= 0
        ? 48.5
        : -48.5
      : Math.max(-89.9, Math.min(89.9, latitude));

  if (Math.abs(latitude) > 48.5) {
    warnings.push(`High latitude detected (${latitude.toFixed(2)}°); applying rule: ${highLatitudeRule}`);
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const latRad = toRad(effectiveLat);
  const declRad = toRad(declinationDeg);
  const solarNoonMin = 720 - 4 * longitude - eqOfTimeMin + tzOffsetHours * 60;

  const computeHourAngle = (angleDeg: number) => {
    const denom = Math.cos(latRad) * Math.cos(declRad);
    if (Math.abs(denom) < 1e-9) {
      return { deg: 90, clampedLow: true, clampedHigh: false };
    }
    const cosVal = (Math.sin(toRad(-angleDeg)) - Math.sin(latRad) * Math.sin(declRad)) / denom;
    if (cosVal > 1) return { deg: 0, clampedLow: false, clampedHigh: true };
    if (cosVal < -1) return { deg: 180, clampedLow: true, clampedHigh: false };
    return { deg: toDeg(Math.acos(cosVal)), clampedLow: false, clampedHigh: false };
  };

  const sunHA = computeHourAngle(0.833);
  let sunriseMin: number;
  let sunsetMin: number;
  if (sunHA.clampedLow || sunHA.clampedHigh) {
    const safeLatRad = toRad(latitude >= 0 ? 48.5 : -48.5);
    const denom = Math.cos(safeLatRad) * Math.cos(declRad);
    const cosVal = Math.max(
      -0.99,
      Math.min(0.99, (Math.sin(toRad(-0.833)) - Math.sin(safeLatRad) * Math.sin(declRad)) / denom)
    );
    const safeDeg = toDeg(Math.acos(cosVal));
    sunriseMin = solarNoonMin - (safeDeg / 15) * 60;
    sunsetMin = solarNoonMin + (safeDeg / 15) * 60;
  } else {
    sunriseMin = solarNoonMin - (sunHA.deg / 15) * 60;
    sunsetMin = solarNoonMin + (sunHA.deg / 15) * 60;
  }

  const nightDurationMin = Math.max(120, sunriseMin + 1440 - sunsetMin);
  const dhuhrMin = solarNoonMin + 2;
  const duhaRawMin = solarNoonMin - (computeHourAngle(-4.5).deg / 15) * 60;
  const duhaBaseMin = Math.max(sunriseMin + 15, Math.min(dhuhrMin - 10, duhaRawMin));

  const nightPortion = (angleDeg: number, rule: HighLatitudeRule) => {
    switch (rule) {
      case 'middle_of_night':
        return nightDurationMin * 0.5;
      case 'one_seventh':
        return nightDurationMin / 7;
      default:
        return (angleDeg / 60) * nightDurationMin;
    }
  };

  const fajrHA = computeHourAngle(method.fajrAngle);
  let fajrMin = solarNoonMin - (fajrHA.deg / 15) * 60;
  if (
    (fajrHA.clampedLow ||
      fajrHA.clampedHigh ||
      sunriseMin - fajrMin > nightPortion(method.fajrAngle, 'angle_based') + 240) &&
    (fajrHA.clampedLow || fajrHA.clampedHigh)
  ) {
    fajrMin = sunriseMin - nightPortion(method.fajrAngle, highLatitudeRule);
  }
  if (fajrMin >= sunriseMin - 10) {
    fajrMin = sunriseMin - nightPortion(method.fajrAngle, highLatitudeRule);
  }

  const asrShadowFactor = asrMethod === 'hanafi' ? 2 : 1;
  const asrAltDeg = toDeg(Math.atan(1 / (asrShadowFactor + Math.tan(Math.abs(latRad - declRad)))));
  const asrDenom = Math.cos(latRad) * Math.cos(declRad);
  const asrCos =
    Math.abs(asrDenom) < 1e-9
      ? 0.5
      : (Math.sin(toRad(asrAltDeg)) - Math.sin(latRad) * Math.sin(declRad)) / asrDenom;
  let asrMin = solarNoonMin + (toDeg(Math.acos(Math.max(-0.999, Math.min(0.999, asrCos)))) / 15) * 60;
  if (asrMin <= dhuhrMin + 15) asrMin = dhuhrMin + 30;
  if (asrMin >= sunsetMin - 10) asrMin = Math.max(dhuhrMin + 20, sunsetMin - 20);

  let ishaMin: number;
  if (method.ishaInterval > 0) {
    ishaMin = sunsetMin + method.ishaInterval;
  } else {
    const ishaHA = computeHourAngle(method.ishaAngle);
    ishaMin =
      ishaHA.clampedLow || ishaHA.clampedHigh
        ? sunsetMin + nightPortion(method.ishaAngle, highLatitudeRule)
        : solarNoonMin + (ishaHA.deg / 15) * 60;
  }
  if (ishaMin <= sunsetMin + 10) {
    ishaMin = sunsetMin + nightPortion(method.ishaAngle || 17, highLatitudeRule);
  }

  const adj = sanitizeManualAdjustments(manualAdjustments);
  const finalSunrise = sunriseMin + (adj.sunrise || 0);
  const finalFajr = Math.min(finalSunrise - 1, fajrMin + (adj.fajr || 0));
  const finalDhuhr = Math.max(finalSunrise + 20, dhuhrMin + (adj.dhuhr || 0));
  const finalDuha = Math.max(finalSunrise + 1, Math.min(finalDhuhr - 1, duhaBaseMin + (adj.duha || 0)));
  const finalAsr = Math.max(finalDhuhr + 1, asrMin + (adj.asr || 0));
  const finalMaghrib = Math.max(finalAsr + 1, sunsetMin + (adj.maghrib || 0));
  const finalIsha = Math.max(finalMaghrib + 1, ishaMin + (adj.isha || 0));

  const formatMin = (min: number, is12Hour: boolean = false) => {
    let total = Math.round(min);
    while (total < 0) total += 1440;
    while (total >= 1440) total -= 1440;
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (is12Hour) {
      return `${h % 12 || 12}:${m.toString().padStart(2, '0')}`;
    }
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  const toDateObj = (min: number) => {
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
    return new Date(midnight.getTime() + Math.round(min) * 60000);
  };

  const now = new Date();
  const list: Array<{ key: PrayerKey; name: string; min: number; icon: PrayerKey }> = [
    { key: 'fajr', name: 'الفجر', min: finalFajr, icon: 'fajr' },
    { key: 'sunrise', name: 'الشروق', min: finalSunrise, icon: 'sunrise' },
    { key: 'duha', name: 'الضحى', min: finalDuha, icon: 'duha' },
    { key: 'dhuhr', name: 'الظهر', min: finalDhuhr, icon: 'dhuhr' },
    { key: 'asr', name: 'العصر', min: finalAsr, icon: 'asr' },
    { key: 'maghrib', name: 'المغرب', min: finalMaghrib, icon: 'maghrib' },
    { key: 'isha', name: 'العشاء', min: finalIsha, icon: 'isha' },
  ];

  const prayers: PrayerTime[] = list.map((item) => {
    const timestamp = toDateObj(item.min);
    return {
      key: item.key,
      name: item.name,
      time: formatMin(item.min, true),
      icon: item.icon,
      isPassed: now.getTime() > timestamp.getTime(),
      isActive: false,
      timestamp,
    };
  });

  const chronologyValid = validatePrayerChronology(prayers);
  if (!chronologyValid) {
    warnings.push(`Prayer chronology anomaly detected for ${city?.name || 'unknown'} (${method.id})`);
  }

  recordDiagnostics({
    timestamp: new Date().toISOString(),
    cityName: city?.name || 'مكة المكرمة',
    latitude,
    longitude,
    methodId: method.id,
    asrMethod,
    highLatitudeRule,
    dstMode: activeDstMode,
    adjustments: adj,
    chronologyValid,
    warnings,
  });

  return prayers;
}

export function calculateRamadanImsakia(
  city: CityLocation,
  methodId: string = 'egypt',
  asrMethod: 'standard' | 'hanafi' = 'standard',
  manualAdjustments: Partial<Record<PrayerKey, number>> = {},
  ramadanStart: Date = new Date(2026, 1, 18),
  dstModeOverride?: DstMode,
  highLatitudeRule: HighLatitudeRule = 'angle_based'
): RamadanImsakiaDay[] {
  const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const monthsAr = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ];
  const now = new Date();
  const result: RamadanImsakiaDay[] = [];

  for (let d = 1; d <= 30; d++) {
    const dateObj = new Date(ramadanStart);
    dateObj.setDate(ramadanStart.getDate() + (d - 1));
    const gregorianDateStr = `${daysAr[dateObj.getDay()]} ${dateObj.getDate()} ${monthsAr[dateObj.getMonth()]}`;

    const prayers = calculatePrayerTimes(
      city,
      dateObj,
      methodId,
      asrMethod,
      manualAdjustments,
      dstModeOverride,
      highLatitudeRule
    );

    const fajr = prayers.find((p) => p.key === 'fajr')!;
    const sunrise = prayers.find((p) => p.key === 'sunrise')!;
    const dhuhr = prayers.find((p) => p.key === 'dhuhr')!;
    const asr = prayers.find((p) => p.key === 'asr')!;
    const maghrib = prayers.find((p) => p.key === 'maghrib')!;
    const isha = prayers.find((p) => p.key === 'isha')!;

    const imsakDate = new Date(fajr.timestamp.getTime() - 600_000);
    const imsakH = imsakDate.getHours();
    const imsakM = imsakDate.getMinutes();
    const imsakStr = `${imsakH % 12 || 12}:${imsakM.toString().padStart(2, '0')}`;

    const fastMs = maghrib.timestamp.getTime() - fajr.timestamp.getTime();
    const fastHours = Math.floor(fastMs / 3_600_000);
    const fastMinutes = Math.floor((fastMs % 3_600_000) / 60_000);
    const fastingDurationStr = `${fastHours} ساعة و ${fastMinutes} دقيقة`;

    const isToday =
      dateObj.getDate() === now.getDate() &&
      dateObj.getMonth() === now.getMonth() &&
      dateObj.getFullYear() === now.getFullYear();

    result.push({
      dayNumber: d,
      hijriDate: `${d} رمضان 1447 هـ`,
      gregorianDateStr,
      imsak: imsakStr,
      fajr: fajr.time,
      sunrise: sunrise.time,
      dhuhr: dhuhr.time,
      asr: asr.time,
      maghrib: maghrib.time,
      isha: isha.time,
      fastingDurationStr,
      isToday,
      date: dateObj,
    });
  }

  return result;
}

export function getNextPrayerInfo(prayers: PrayerTime[]): NextPrayerInfo {
  const now = new Date();
  const next = prayers.find((p) => p.timestamp.getTime() > now.getTime());
  if (!next) {
    const tomorrowFirst = new Date(prayers[0].timestamp);
    tomorrowFirst.setDate(tomorrowFirst.getDate() + 1);
    const diff = tomorrowFirst.getTime() - now.getTime();
    const h = Math.floor(diff / 3_600_000);
    const m = Math.floor((diff % 3_600_000) / 60_000);
    const s = Math.floor((diff % 60_000) / 1000);
    return {
      nextPrayer: prayers[0],
      countdownStr: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`,
      secondsStr: s.toString().padStart(2, '0'),
      isNextDay: true,
    };
  }

  const diff = next.timestamp.getTime() - now.getTime();
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return {
    nextPrayer: next,
    countdownStr: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`,
    secondsStr: s.toString().padStart(2, '0'),
    isNextDay: false,
  };
}

export function getActiveIqamaCountdown(
  prayers: PrayerTime[],
  iqamaIntervals: Partial<Record<PrayerKey, number>> = DEFAULT_IQAMA_MINUTES,
  now: Date = new Date()
): ActiveIqamaCountdown | null {
  for (const p of prayers) {
    if (p.key === 'sunrise' || p.key === 'duha') continue;
    const mins = iqamaIntervals[p.key] ?? DEFAULT_IQAMA_MINUTES[p.key] ?? 15;
    if (mins <= 0) continue;

    const azanDate = p.timestamp;
    const iqamaDate = new Date(azanDate.getTime() + mins * 60_000);
    if (now.getTime() >= azanDate.getTime() && now.getTime() < iqamaDate.getTime()) {
      const diffMs = iqamaDate.getTime() - now.getTime();
      const remainingSeconds = Math.max(0, Math.floor(diffMs / 1000));
      const m = Math.floor(remainingSeconds / 60);
      const s = remainingSeconds % 60;
      const totalSeconds = mins * 60;
      const progressPercent = Math.min(
        100,
        Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100)
      );
      const h12 = iqamaDate.getHours() % 12 || 12;
      const minStr = iqamaDate.getMinutes().toString().padStart(2, '0');

      return {
        prayerKey: p.key,
        prayerName: p.name,
        azanTimeStr: p.time,
        iqamaTimeStr: `${h12}:${minStr}`,
        iqamaTimestamp: iqamaDate,
        remainingSeconds,
        minutes: m,
        seconds: s,
        countdownStr: `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`,
        progressPercent,
      };
    }
  }
  return null;
}

export function calculateIqamaTime(azanDate: Date, iqamaMinutes: number): string {
  const dt = new Date(azanDate.getTime() + iqamaMinutes * 60_000);
  const h = dt.getHours();
  const m = dt.getMinutes();
  return `${h % 12 || 12}:${m.toString().padStart(2, '0')}`;
}

export function calculateNightThirds(
  city: CityLocation,
  date: Date = new Date(),
  methodId: string = 'egypt',
  asrMethod: 'standard' | 'hanafi' = 'standard',
  manualAdjustments: Partial<Record<PrayerKey, number>> = {},
  dstModeOverride?: DstMode,
  highLatitudeRule: HighLatitudeRule = 'angle_based'
): NightThirdsInfo {
  const todayPrayers = calculatePrayerTimes(
    city,
    date,
    methodId,
    asrMethod,
    manualAdjustments,
    dstModeOverride,
    highLatitudeRule
  );
  const maghrib = todayPrayers.find((p) => p.key === 'maghrib') || todayPrayers[5] || todayPrayers[4];

  const tomorrow = new Date(date);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowPrayers = calculatePrayerTimes(
    city,
    tomorrow,
    methodId,
    asrMethod,
    manualAdjustments,
    dstModeOverride,
    highLatitudeRule
  );
  const fajr = tomorrowPrayers.find((p) => p.key === 'fajr') || tomorrowPrayers[0];

  const durationMs = fajr.timestamp.getTime() - maghrib.timestamp.getTime();
  const thirdMs = durationMs / 3;
  const firstThirdEnd = new Date(maghrib.timestamp.getTime() + thirdMs);
  const midnight = new Date(maghrib.timestamp.getTime() + durationMs / 2);
  const lastThirdStart = new Date(fajr.timestamp.getTime() - thirdMs);

  const fmt = (dt: Date) => {
    const h = dt.getHours();
    const m = dt.getMinutes();
    const h12 = h % 12 || 12;
    const ampm = h >= 12 ? 'م' : 'ص';
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  return {
    maghribTime: maghrib.timestamp,
    fajrTime: fajr.timestamp,
    firstThirdEnd,
    midnight,
    lastThirdStart,
    durationMs,
    firstThirdEndFormatted: fmt(firstThirdEnd),
    midnightFormatted: fmt(midnight),
    lastThirdStartFormatted: fmt(lastThirdStart),
  };
}

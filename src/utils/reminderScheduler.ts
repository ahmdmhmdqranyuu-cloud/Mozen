/**
 * Core Reminder Scheduling Engine for:
 * - أذكار الصباح (Morning Azkar)
 * - أذكار المساء (Evening Azkar)
 * - الصلاة على النبي ﷺ (Salawat)
 * - المسحراتي (Musaharati)
 * - مدفع الإفطار (Iftar Cannon - Ramadan only, 10s before Maghrib)
 */

import {
  ComprehensiveRemindersSettings,
  DEFAULT_REMINDERS_SETTINGS,
  MorningAzkarSettings,
  EveningAzkarSettings,
  SalawatSettings,
  MusaharatiSettings,
  IftarCannonSettings,
} from '../types/reminders';
import { CityLocation, UserProfile } from '../types';
import {
  calculatePrayerTimes,
  calculateNightThirds,
  resolveCalculationMethodId,
  resolveRecommendedMethodForCity,
} from './prayerTimes';
import { getPrayerConfig, loadStoredPrayerConfigs } from './prayerSettings';
import { soundService } from './audioPlayer';
import { DEFAULT_QIYAM_REMINDER_TEXT, normalizeQiyamTime } from './qiyamReminders';

import { DEFAULT_IQAMA_VOICE_ID } from './audioRegistry';

const STORAGE_KEY = 'azan_comprehensive_reminders_v1';
const FIRED_STORAGE_KEY = 'moazen_fired_reminders_v2';

export interface ScheduledSlot {
  section:
    | 'morningAzkar'
    | 'eveningAzkar'
    | 'salawat'
    | 'musaharati'
    | 'iftarCannon'
    | 'prePrayerAlert'
    | 'sunrise_alert'
    | 'sunset_alert'
    | 'friday_kahf'
    | 'friday_grooming'
    | 'friday_kahf_read'
    | 'surah_mulk'
    | 'duha_prayer'
    | 'qiyamFirstThird'
    | 'qiyamMidnight'
    | 'qiyamLastThird'
    | 'ruqyah';
  title: string;
  body: string;
  triggerTime: Date;
  audioTrackId: string;
  autoPlay: boolean;
  volumePercent?: number;
  notificationOnly?: boolean;
  repeatIntervalMs?: number;
  prayerKey?: string;
  prayerName?: string;
  prayerTimestamp?: Date;
}

export interface ThreePeriodNightSchedule {
  maghrib: Date;
  nextFajr: Date;
  nightDurationMinutes: number;
  firstThirdTime: Date;
  midnightTime: Date;
  lastThirdTime: Date;
}

export function computeThreePeriodNightSchedule(
  city: CityLocation,
  baseDate: Date = new Date(),
  calcMethod: string = 'egypt',
  asrMethod: 'standard' | 'hanafi' = 'standard',
  adjustments: Partial<Record<import('../types').PrayerKey, number>> = {},
  dstMode?: import('../types').DstMode,
  highLatRule?: import('../types').HighLatitudeRule
): ThreePeriodNightSchedule {
  const nt = calculateNightThirds(
    city,
    baseDate,
    calcMethod,
    asrMethod,
    adjustments,
    dstMode,
    highLatRule || 'angle_based'
  );
  return {
    maghrib: nt.maghribTime,
    nextFajr: nt.fajrTime,
    nightDurationMinutes: Math.round(nt.durationMs / 60000),
    firstThirdTime: nt.firstThirdEnd,
    midnightTime: nt.midnight,
    lastThirdTime: nt.lastThirdStart,
  };
}

export function applyLeadMinutesBefore(targetDate: Date, leadMinutes: number = 0): Date {
  const safeMins = Math.max(0, Math.min(120, Math.round(Number(leadMinutes) || 0)));
  return new Date(targetDate.getTime() - safeMins * 60000);
}

export function areAzkarTimesColliding(morningTime: string, eveningTime: string): boolean {
  return String(morningTime || '').trim() === String(eveningTime || '').trim();
}


/**
 * Checks if current date falls within Ramadan using the Islamic Um-Al-Qura Calendar
 */
export function isRamadanMonth(date: Date = new Date()): boolean {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      month: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month');
    if (monthPart && parseInt(monthPart.value, 10) === 9) {
      return true;
    }
  } catch {
    // fallback
  }

  try {
    const formatter2 = new Intl.DateTimeFormat('en-u-ca-islamic', {
      month: 'numeric',
    });
    const parts2 = formatter2.formatToParts(date);
    const monthPart2 = parts2.find((p) => p.type === 'month');
    if (monthPart2 && parseInt(monthPart2.value, 10) === 9) {
      return true;
    }
  } catch {
    // fallback
  }

  return false;
}

export function getHijriMonthName(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    return formatter.format(date);
  } catch {
    return 'التقويم الهجري';
  }
}

export interface SalawatDailyWindow {
  start: Date;
  end: Date;
  startTimeStr: string;
  endTimeStr: string;
  isAutoAfterFajrIqama: boolean;
}

/**
 * Computes the effective daily active window for Salawat:
 * Continuous 24-hour scheduling by default (00:00 -> 23:59) with no automatic Fajr Iqama delay or silent pause.
 */
export function computeSalawatWindowForDate(
  baseDate: Date,
  config: SalawatSettings,
  _city: CityLocation | null,
  _profile: UserProfile | null
): SalawatDailyWindow {
  const rawStart = config.startTime || '00:00';
  const [startH, startM] = rawStart.split(':').map(Number);
  const start = new Date(baseDate);
  start.setHours(Number.isFinite(startH) ? startH : 0, Number.isFinite(startM) ? startM : 0, 0, 0);

  const rawEnd = config.endTime || '23:59';
  const [endH, endM] = rawEnd.split(':').map(Number);
  const end = new Date(baseDate);
  if (rawEnd === '00:00') {
    end.setHours(23, 59, 59, 999);
  } else {
    end.setHours(Number.isFinite(endH) ? endH : 23, Number.isFinite(endM) ? endM : 59, 59, 999);
  }

  return {
    start,
    end,
    startTimeStr: rawStart,
    endTimeStr: rawEnd,
    isAutoAfterFajrIqama: false,
  };
}

export interface RescheduleLogEntry {
  timestamp: string;
  reason: string;
  cancelledTimers: number;
  clearedFiredKeys: number;
  scheduledSlots: number;
  cityName: string;
  methodId: string;
}

class ReminderScheduler {
  private settings: ComprehensiveRemindersSettings = DEFAULT_REMINDERS_SETTINGS;
  private currentCity: CityLocation | null = null;
  private currentUserProfile: UserProfile | null = null;
  private checkIntervalId: ReturnType<typeof setInterval> | null = null;
  private activeTimeouts: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private firedKeySet: Set<string> = new Set();
  private rescheduleLog: RescheduleLogEntry[] = [];
  private listeners: Set<(settings: ComprehensiveRemindersSettings) => void> = new Set();

  constructor() {
    this.loadSettings();
    this.loadFiredHistory();
    this.initVisibilityAndFocusListeners();
    this.startPeriodicTick();
  }

  private resolveUserProfile(): UserProfile | null {
    if (this.currentUserProfile) return this.currentUserProfile;
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('azan_user_profile');
        if (raw) return JSON.parse(raw) as UserProfile;
      }
    } catch {
      // ignore
    }
    return null;
  }

  public getRescheduleLogs(): RescheduleLogEntry[] {
    return [...this.rescheduleLog];
  }

  public getActiveTimerCount(): number {
    return this.activeTimeouts.size;
  }

  public getFiredKeysSnapshot(): string[] {
    return Array.from(this.firedKeySet);
  }

  public subscribe(listener: (settings: ComprehensiveRemindersSettings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach((fn) => fn(this.settings));
  }

  public getSettings(): ComprehensiveRemindersSettings {
    return { ...this.settings };
  }

  public setUserProfile(profile: UserProfile) {
    this.currentUserProfile = profile;
    if (profile.city) {
      this.currentCity = profile.city;
    }
  }

  public setCity(city: CityLocation) {
    const cityChanged =
      !this.currentCity ||
      this.currentCity.id !== city.id ||
      this.currentCity.latitude !== city.latitude ||
      this.currentCity.longitude !== city.longitude;
    this.currentCity = city;
    if (cityChanged) {
      this.cancelAndRescheduleAll('city_changed');
    } else {
      this.rescheduleAll();
    }
  }

  public updateSettings(
    updater: (prev: ComprehensiveRemindersSettings) => ComprehensiveRemindersSettings
  ) {
    this.settings = updater(this.settings);
    this.saveSettings();
    this.rescheduleAll();
    this.notifyListeners();
  }

  public updateSection<
    K extends Exclude<
      keyof ComprehensiveRemindersSettings,
      'hasCompletedFirstTimeSetup' | 'azkarVolumePercent' | 'defaultsVersion'
    >
  >(
    section: K,
    data: Partial<ComprehensiveRemindersSettings[K]>
  ) {
    this.settings = {
      ...this.settings,
      [section]: {
        ...this.settings[section],
        ...data,
      },
    };
    this.saveSettings();
    this.rescheduleAll();
    this.notifyListeners();
  }

  public setCompletedFirstTimeSetup(completed: boolean = true) {
    this.settings = {
      ...this.settings,
      hasCompletedFirstTimeSetup: completed,
    };
    this.saveSettings();
    this.notifyListeners();
  }

  private loadSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const isV2 = Number(parsed.defaultsVersion || 0) >= 2;
        const isV3 = Number(parsed.defaultsVersion || 0) >= 3;
        const isV4 = Number(parsed.defaultsVersion || 0) >= 4;
        const rawMorning = parsed.morningAzkar || {};
        const rawEvening = parsed.eveningAzkar || {};
        const rawSalawat = parsed.salawat || {};
        const rawSunrise = parsed.sunriseAlert || {};
        const rawSunset = parsed.sunsetAlert || {};
        const rawKahf = parsed.fridayKahf || {};

        const upgradedMorningStart =
          !isV2 && rawMorning.startTime === '06:30'
            ? '08:00'
            : rawMorning.startTime || DEFAULT_REMINDERS_SETTINGS.morningAzkar.startTime;
        const upgradedEveningStart =
          !isV2 && rawEvening.startTime === '17:00'
            ? '21:00'
            : rawEvening.startTime || DEFAULT_REMINDERS_SETTINGS.eveningAzkar.startTime;
        const upgradedSalawatStart =
          !isV3 && (rawSalawat.startTime === '06:00' || rawSalawat.startTime === '08:00' || !rawSalawat.startTime)
            ? '00:00'
            : rawSalawat.startTime || DEFAULT_REMINDERS_SETTINGS.salawat.startTime;
        const upgradedSalawatEnd =
          !isV3 && (rawSalawat.endTime === '22:00' || !rawSalawat.endTime)
            ? '23:59'
            : rawSalawat.endTime || DEFAULT_REMINDERS_SETTINGS.salawat.endTime;
        const upgradedSunriseAudio =
          !isV4 && (!rawSunrise.audioFile || rawSunrise.audioFile === 'salawat_1')
            ? 'sunrise_sunset_tasbih'
            : rawSunrise.audioFile || DEFAULT_REMINDERS_SETTINGS.sunriseAlert!.audioFile;

        this.settings = {
          ...DEFAULT_REMINDERS_SETTINGS,
          ...parsed,
          defaultsVersion: 5,
          azkarVolumePercent: parsed.azkarVolumePercent ?? 100,
          morningAzkar: {
            ...DEFAULT_REMINDERS_SETTINGS.morningAzkar,
            ...rawMorning,
            startTime: upgradedMorningStart,
            volumePercent: rawMorning.volumePercent ?? parsed.azkarVolumePercent ?? 100,
            autoPlaySound: rawMorning.notificationOnly ? false : (rawMorning.autoPlaySound ?? true),
            notificationOnly: Boolean(rawMorning.notificationOnly),
          },
          eveningAzkar: {
            ...DEFAULT_REMINDERS_SETTINGS.eveningAzkar,
            ...rawEvening,
            startTime: upgradedEveningStart,
            volumePercent: rawEvening.volumePercent ?? parsed.azkarVolumePercent ?? 100,
            autoPlaySound: rawEvening.notificationOnly ? false : (rawEvening.autoPlaySound ?? true),
            notificationOnly: Boolean(rawEvening.notificationOnly),
          },
          salawat: {
            ...DEFAULT_REMINDERS_SETTINGS.salawat,
            ...rawSalawat,
            autoAfterFajrIqama: false,
            startTime: upgradedSalawatStart,
            endTime: upgradedSalawatEnd,
            volumePercent: rawSalawat.volumePercent ?? 85,
            autoPlaySound: rawSalawat.notificationOnly ? false : (rawSalawat.autoPlaySound ?? true),
            notificationOnly: Boolean(rawSalawat.notificationOnly),
          },
          musaharati: { ...DEFAULT_REMINDERS_SETTINGS.musaharati, ...parsed.musaharati },
          iftarCannon: {
            ...DEFAULT_REMINDERS_SETTINGS.iftarCannon,
            ...parsed.iftarCannon,
            leadTimeSeconds: 16,
          },
          imsakReminder: {
            ...DEFAULT_REMINDERS_SETTINGS.imsakReminder,
            ...(parsed.imsakReminder || {}),
          },
          iftarReminder: {
            ...DEFAULT_REMINDERS_SETTINGS.iftarReminder,
            ...(parsed.iftarReminder || {}),
          },
          prePrayerAlert: {
            ...DEFAULT_REMINDERS_SETTINGS.prePrayerAlert,
            ...(parsed.prePrayerAlert || {}),
          },
          sunriseAlert: {
            ...DEFAULT_REMINDERS_SETTINGS.sunriseAlert!,
            ...rawSunrise,
            audioFile: upgradedSunriseAudio,
          },
          sunsetAlert: {
            ...DEFAULT_REMINDERS_SETTINGS.sunsetAlert!,
            ...rawSunset,
          },
          fridayKahf: {
            ...DEFAULT_REMINDERS_SETTINGS.fridayKahf!,
            ...rawKahf,
          },
          fridayGrooming: {
            ...DEFAULT_REMINDERS_SETTINGS.fridayGrooming!,
            ...(parsed.fridayGrooming || {}),
          },
          fridayKahfRead: {
            ...DEFAULT_REMINDERS_SETTINGS.fridayKahfRead!,
            ...(parsed.fridayKahfRead || {}),
          },
          surahMulk: {
            ...DEFAULT_REMINDERS_SETTINGS.surahMulk!,
            ...(parsed.surahMulk || {}),
          },
          duhaAlert: {
            ...DEFAULT_REMINDERS_SETTINGS.duhaAlert!,
            ...(parsed.duhaAlert || {}),
            fixedTime: parsed.duhaAlert?.fixedTime || '10:00',
          },
          qiyam: {
            ...DEFAULT_REMINDERS_SETTINGS.qiyam,
            ...(parsed.qiyam || {}),
          },
          ruqyah: {
            ...DEFAULT_REMINDERS_SETTINGS.ruqyah,
            ...(parsed.ruqyah || {}),
          },
        };
      }
    } catch (e) {
      console.warn('Failed to load reminders settings:', e);
      this.settings = DEFAULT_REMINDERS_SETTINGS;
    }
  }

  private saveSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...this.settings, defaultsVersion: 5 })
      );
    } catch (e) {
      console.warn('Failed to save reminders settings:', e);
    }
  }

  private loadFiredHistory() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(FIRED_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          this.firedKeySet = new Set(arr);
        }
      }
    } catch {
      // ignore
    }
  }

  private markAsFired(slotKey: string) {
    this.firedKeySet.add(slotKey);
    try {
      // Keep up to 300 items in history
      const list = Array.from(this.firedKeySet).slice(-300);
      localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  private initVisibilityAndFocusListeners() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          // Immediately re-evaluate schedule when user returns
          this.checkAndTriggerDueReminders();
        }
      });
      window.addEventListener('focus', () => {
        this.checkAndTriggerDueReminders();
      });
    }
  }

  private startPeriodicTick() {
    if (this.checkIntervalId) clearInterval(this.checkIntervalId);
    // Tick every 1 second to accurately catch second-level triggers (such as 16s before Maghrib)
    this.checkIntervalId = setInterval(() => {
      this.checkAndTriggerDueReminders();
    }, 1000);
  }

  /**
   * Cancels all pending timers, clears stale prayer/pre-prayer fired keys on configuration change,
   * recalculates schedules using the latest city/method/Asr/offsets/DST, and records a bounded log.
   */
  public cancelAndRescheduleAll(
    reason: string = 'settings_changed',
    profile?: UserProfile
  ): { cancelledTimers: number; clearedFiredKeys: number; scheduledSlots: number } {
    if (profile) {
      this.setUserProfile(profile);
    }

    const cancelledTimers = this.activeTimeouts.size;
    // Compute & arm replacement schedule first; if calculation throws, prior timers & state remain intact.
    const upcomingSlots = this.rescheduleAll();

    let clearedFiredKeys = 0;
    const keysToDelete: string[] = [];
    this.firedKeySet.forEach((key) => {
      if (
        key.startsWith('preprayer_') ||
        key.startsWith('prePrayerAlert_') ||
        key.startsWith('iftarCannon_') ||
        key.startsWith('sunrise_alert_') ||
        key.startsWith('sunset_alert_') ||
        key.startsWith('duha_prayer_') ||
        key.startsWith('qiyamFirstThird_') ||
        key.startsWith('qiyamMidnight_') ||
        key.startsWith('qiyamLastThird_') ||
        key.startsWith('surah_mulk_') ||
        ((reason === 'friday_kahf_changed' || reason === 'friday_changed') &&
          (key.startsWith('friday_kahf_') ||
            key.startsWith('friday_grooming_') ||
            key.startsWith('friday_kahf_read_')))
      ) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((k) => {
      this.firedKeySet.delete(k);
      clearedFiredKeys++;
    });

    if (clearedFiredKeys > 0) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(
            FIRED_STORAGE_KEY,
            JSON.stringify(Array.from(this.firedKeySet).slice(-300))
          );
        }
      } catch {
        // ignore
      }
    }

    const resolved = this.resolveUserProfile();

    this.rescheduleLog.push({
      timestamp: new Date().toISOString(),
      reason,
      cancelledTimers,
      clearedFiredKeys,
      scheduledSlots: upcomingSlots.length,
      cityName: this.currentCity?.name || resolved?.city?.name || 'غير محدد',
      methodId: resolved?.calculationMethod || 'egypt',
    });
    if (this.rescheduleLog.length > 40) {
      this.rescheduleLog.splice(0, this.rescheduleLog.length - 40);
    }

    return {
      cancelledTimers,
      clearedFiredKeys,
      scheduledSlots: upcomingSlots.length,
    };
  }

  /**
   * Reschedules all active timers cleanly, only replacing existing timers after new slots succeed
   */
  public rescheduleAll(): ScheduledSlot[] {
    // 1. Compute replacement slots BEFORE tearing down valid active timers
    const upcomingSlots = this.calculateUpcomingSlots();

    // 2. Sync with native Android bridge if running in Android app
    this.syncWithAndroidBridge(upcomingSlots);

    // 3. Only now cancel old timers and arm replacement timers
    this.activeTimeouts.forEach((timeout) => clearTimeout(timeout));
    this.activeTimeouts.clear();

    const now = new Date();
    upcomingSlots.forEach((slot) => {
      const diffMs = slot.triggerTime.getTime() - now.getTime();
      // If within the next 24 hours
      if (diffMs > 0 && diffMs < 24 * 3600000) {
        const key = `${slot.section}_${slot.prayerKey || 'slot'}_${slot.triggerTime.getTime()}`;
        const tId = setTimeout(() => {
          const slotKey = `${slot.section}_${slot.prayerKey || 'slot'}_${slot.triggerTime.toISOString().substring(0, 19)}`;
          if (!this.firedKeySet.has(slotKey)) {
            this.markAsFired(slotKey);
            this.triggerSlot(slot);
          }
        }, diffMs);
        this.activeTimeouts.set(key, tId);
      }
    });

    return upcomingSlots;
  }

  /**
   * Computes the scheduled triggers for the next 24-48 hours based on user configuration
   */
  public calculateUpcomingSlots(referenceDate: Date = new Date()): ScheduledSlot[] {
    const slots: ScheduledSlot[] = [];

    // 1. Morning Azkar
    if (this.settings.morningAzkar.enabled) {
      slots.push(...this.computeAzkarSlots('morningAzkar', this.settings.morningAzkar, referenceDate));
    }

    // 2. Evening Azkar
    if (this.settings.eveningAzkar.enabled) {
      slots.push(...this.computeAzkarSlots('eveningAzkar', this.settings.eveningAzkar, referenceDate));
    }

    // 3. Salawat
    if (this.settings.salawat.enabled) {
      slots.push(...this.computeAzkarSlots('salawat', this.settings.salawat, referenceDate));
    }

    // 4. Musaharati
    if (this.settings.musaharati.enabled) {
      slots.push(...this.computeMusaharatiSlots(this.settings.musaharati, referenceDate));
    }

    // 5. Iftar Cannon (Ramadan, 16s before Maghrib)
    if (this.settings.iftarCannon.enabled && this.currentCity) {
      slots.push(...this.computeIftarCannonSlots(this.settings.iftarCannon, referenceDate));
    }

    // 6. Pre-Prayer Warning: «إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا»
    if (this.settings.prePrayerAlert?.enabled && this.currentCity) {
      slots.push(...this.computePrePrayerAlertSlots(referenceDate));
    }

    // 7. Sunrise Alert (Independent from Fajr & prePrayerAlert)
    if (this.settings.sunriseAlert?.enabled && this.currentCity) {
      slots.push(...this.computeSunriseSlots(referenceDate));
    }

    // 7b. Sunset Alert (Calculated dynamically from Maghrib + offset)
    if (this.settings.sunsetAlert?.enabled && this.currentCity) {
      slots.push(...this.computeSunsetSlots(referenceDate));
    }

    // 7c. Friday Reminders (Grooming, Reading Al-Kahf, and Kahf Verses 1-3 Audio)
    if (this.settings.fridayKahf?.enabled) {
      slots.push(...this.computeFridayKahfSlots(referenceDate));
    }
    if (this.settings.fridayGrooming?.enabled) {
      slots.push(...this.computeFridayGroomingSlots(referenceDate));
    }
    if (this.settings.fridayKahfRead?.enabled) {
      slots.push(...this.computeFridayKahfReadSlots(referenceDate));
    }

    // 7d. Daily Surah Al-Mulk Evening Reminder (9:00 PM daily local time)
    if (this.settings.surahMulk?.enabled) {
      slots.push(...this.computeSurahMulkSlots(referenceDate));
    }

    // 8. Duha Prayer Alert (Fixed 10:00 AM user local time globally, independent of Prayer Times widget)
    if (this.settings.duhaAlert?.enabled) {
      slots.push(...this.computeDuhaSlots(referenceDate));
    }

    // 9. Qiyam al-Layl (3 Independent Periods: First Third, Midnight, Last Third)
    if (
      this.currentCity &&
      (this.settings.qiyam?.firstThirdEnabled ||
        this.settings.qiyam?.midnightEnabled ||
        this.settings.qiyam?.lastThirdEnabled)
    ) {
      slots.push(...this.computeQiyamSlots(referenceDate));
    }

    // Sort chronologically
    return slots.sort((a, b) => a.triggerTime.getTime() - b.triggerTime.getTime());
  }


  private computeAzkarSlots(
    section: 'morningAzkar' | 'eveningAzkar' | 'salawat',
    config: MorningAzkarSettings | EveningAzkarSettings | SalawatSettings,
    referenceDate: Date
  ): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const daysToCheck = [0, 1, 2, 3, 4, 5, 6]; // Full 7 days continuously
    const prof = this.resolveUserProfile();

    daysToCheck.forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);

      let startDate: Date;
      let endDate: Date;

      if (section === 'salawat') {
        const win = computeSalawatWindowForDate(
          baseDate,
          config as SalawatSettings,
          this.currentCity,
          prof
        );
        startDate = win.start;
        endDate = win.end;
      } else {
        const [startH, startM] = config.startTime.split(':').map(Number);
        startDate = new Date(baseDate);
        startDate.setHours(Number.isFinite(startH) ? startH : 0, Number.isFinite(startM) ? startM : 0, 0, 0);

        const [endH, endM] = config.endTime.split(':').map(Number);
        endDate = new Date(baseDate);
        endDate.setHours(Number.isFinite(endH) ? endH : 23, Number.isFinite(endM) ? endM : 59, 59, 999);
      }

      let title = '';
      let body = '';
      if (section === 'morningAzkar') {
        title = 'أذكار الصباح المباركة';
        body = 'أصبحنا وأصبح الملك لله والحمد لله.. حان وقت أذكار الصباح لحفظك ويومك المبارك.';
      } else if (section === 'eveningAzkar') {
        title = 'أذكار المساء المباركة';
        body = 'أمسينا وأمسى الملك لله والحمد لله.. حان وقت أذكار المساء لطمأنينة القلب وحفظ الأهل.';
      } else {
        title = 'الصلاة على النبي ﷺ';
        body = '«إن الله وملائكته يصلون على النبي يا أيها الذين آمنوا صلوا عليه وسلموا تسليما».';
      }

      // Morning and Evening Azkar trigger strictly once per day at their designated start time
      const isNotificationOnly = Boolean(config.notificationOnly) || config.autoPlaySound === false;
      const volumePct = Math.max(0, Math.min(100, config.volumePercent ?? 100));

      if (section === 'morningAzkar' || section === 'eveningAzkar' || config.repeatType === 'once') {
        if (startDate.getTime() >= referenceDate.getTime() - 60000) {
          results.push({
            section,
            title,
            body,
            triggerTime: startDate,
            audioTrackId: config.audioFile,
            autoPlay: !isNotificationOnly,
            volumePercent: volumePct,
            notificationOnly: isNotificationOnly,
            repeatIntervalMs: 0,
          });
        }
      } else {
        // Repeating interval (e.g. Salawat every 1 min, 5 min, 15 min, 1 hour, etc.)
        const stepMs =
          config.repeatInterval * (config.repeatUnit === 'hours' ? 3600000 : 60000);

        // Exact interval: minimum 1 minute (60,000 ms)
        const validStepMs = Math.max(60000, stepMs);

        // When evaluating for today, start from the upcoming interval if startDate has already passed
        let currentMs = startDate.getTime();
        if (dayOffset === 0 && referenceDate.getTime() > currentMs) {
          const diff = referenceDate.getTime() - currentMs;
          const stepsToSkip = Math.floor(diff / validStepMs) + 1;
          currentMs += stepsToSkip * validStepMs;
        }

        let current = new Date(currentMs);
        let iteration = 0;
        // Generate discrete slots ahead within [startDate, endDate] across full 24 hours (1440 min max)
        while (current.getTime() <= endDate.getTime() && iteration < 1445) {
          if (current.getTime() >= startDate.getTime() && current.getTime() > referenceDate.getTime()) {
            results.push({
              section,
              title,
              body,
              triggerTime: new Date(current),
              audioTrackId: config.audioFile,
              autoPlay: !isNotificationOnly,
              volumePercent: volumePct,
              notificationOnly: isNotificationOnly,
              repeatIntervalMs: 0,
            });
          }
          current = new Date(current.getTime() + validStepMs);
          iteration++;
        }
      }
    });

    return results;
  }

  private computeMusaharatiSlots(
    config: MusaharatiSettings,
    referenceDate: Date
  ): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const daysToCheck = [0, 1, 2, 3, 4, 5, 6];

    daysToCheck.forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);

      if (config.onlyInRamadan && !isRamadanMonth(baseDate)) {
        return;
      }

      const [h, m] = config.time.split(':').map(Number);
      const triggerTime = new Date(baseDate);
      triggerTime.setHours(h || 3, m || 30, 0, 0);

      results.push({
        section: 'musaharati',
        title: 'نداء المسحراتي المبارك',
        body: 'اصحى يا نايم وحد الدايم.. تسحروا فإن في السحور بركة.',
        triggerTime,
        audioTrackId: config.audioFile,
        autoPlay: true,
      });
    });

    return results;
  }

  private computeIftarCannonSlots(
    config: IftarCannonSettings,
    referenceDate: Date
  ): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    if (!this.currentCity) return results;

    const daysToCheck = [0, 1, 2, 3, 4, 5, 6];

    daysToCheck.forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);

      // Check Ramadan restriction
      const isRamadan = isRamadanMonth(baseDate);
      if (!isRamadan) {
        // Automatically active in the month of Ramadan
        return;
      }

      const prof = this.resolveUserProfile();
      const prayers = calculatePrayerTimes(
        this.currentCity!,
        baseDate,
        prof?.calculationMethod || 'egypt',
        prof?.asrJuristicMethod || 'standard',
        prof?.manualPrayerAdjustments || {},
        prof?.dstMode,
        prof?.highLatitudeRule || 'angle_based'
      );
      const maghribPrayer = prayers.find((p) => p.key === 'maghrib');
      if (!maghribPrayer) return;

      // Start EXACTLY 16 seconds before Maghrib Azan
      const leadSeconds = config.leadTimeSeconds || 16;
      const triggerTime = new Date(maghribPrayer.timestamp.getTime() - leadSeconds * 1000);

      results.push({
        section: 'iftarCannon',
        title: 'مدفع الإفطار .. اضرب!',
        body: 'ذهب الظمأ وابتلت العروق وثبت الأجر إن شاء الله.. صوماً مقبولاً وإفطاراً شهياً.',
        triggerTime,
        audioTrackId: config.audioFile || 'iftar_cannon_1',
        autoPlay: true,
      });
    });

    return results;
  }

  private computePrePrayerAlertSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    if (!this.currentCity) return results;

    const prof = this.resolveUserProfile();
    const storedConfigs = loadStoredPrayerConfigs();
    const defaultLeadMins = this.settings.prePrayerAlert?.minutesBeforePrayer || 15;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      const prayers = calculatePrayerTimes(
        this.currentCity!,
        baseDate,
        prof?.calculationMethod || 'egypt',
        prof?.asrJuristicMethod || 'standard',
        prof?.manualPrayerAdjustments || {},
        prof?.dstMode,
        prof?.highLatitudeRule || 'angle_based'
      );

      prayers.forEach((p) => {
        if (p.key === 'sunrise' || p.key === 'duha') return;
        const pCfg = prof ? getPrayerConfig(prof, p.key) : storedConfigs[p.key];
        const preEnabled = pCfg?.preAlertEnabled ?? (this.settings.prePrayerAlert?.enabled !== false);
        if (!preEnabled) return;

        const leadMins = pCfg?.preAlertMinutes ?? defaultLeadMins;
        const leadMs = Math.max(1, leadMins) * 60 * 1000;
        const triggerTime = new Date(p.timestamp.getTime() - leadMs);

        results.push({
          section: 'prePrayerAlert',
          title: `اقتربت صلاة ${p.name}`,
          body: `«إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا» • متبقي ${leadMins} دقيقة على أذان ${p.name}`,
          triggerTime,
          audioTrackId:
            pCfg?.preAlertVoice || this.settings.prePrayerAlert?.audioFile || 'pre_prayer_15m',
          autoPlay: this.settings.prePrayerAlert?.autoPlaySound !== false,
          prayerKey: p.key,
          prayerName: p.name,
          prayerTimestamp: p.timestamp,
        });
      });
    });

    return results;
  }

  private computeSunriseSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    if (!this.currentCity) return results;
    const cfg = this.settings.sunriseAlert || DEFAULT_REMINDERS_SETTINGS.sunriseAlert!;
    if (!cfg.enabled) return results;

    const prof = this.resolveUserProfile();
    const calcMethod = prof?.calculationMethodManuallySelected
      ? resolveCalculationMethodId(prof.calculationMethod || 'egypt')
      : resolveRecommendedMethodForCity(this.currentCity, prof?.calculationMethod || 'egypt');

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      const prayers = calculatePrayerTimes(
        this.currentCity!,
        baseDate,
        calcMethod,
        prof?.asrJuristicMethod || 'standard',
        prof?.manualPrayerAdjustments || {},
        prof?.dstMode,
        prof?.highLatitudeRule || 'angle_based'
      );
      const sunrise = prayers.find((p) => p.key === 'sunrise');
      if (!sunrise) return;

      const offsetMs = Math.max(-30, Math.min(30, cfg.offsetMinutes || 0)) * 60000;
      const triggerTime = new Date(sunrise.timestamp.getTime() + offsetMs);
      results.push({
        section: 'sunrise_alert',
        prayerKey: 'sunrise',
        prayerName: 'الشروق',
        title: 'تذكير الشروق • وسبح بحمد ربك',
        body: `«وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا» • توقيت الشروق في ${this.currentCity!.name}`,
        triggerTime,
        audioTrackId: cfg.audioFile || 'sunrise_sunset_tasbih',
        autoPlay: !cfg.notificationOnly,
        volumePercent: cfg.volumePercent ?? 85,
        notificationOnly: Boolean(cfg.notificationOnly),
      });
    });

    return results;
  }

  private computeSunsetSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    if (!this.currentCity) return results;
    const cfg = this.settings.sunsetAlert || DEFAULT_REMINDERS_SETTINGS.sunsetAlert!;
    if (!cfg.enabled) return results;

    const prof = this.resolveUserProfile();
    const calcMethod = prof?.calculationMethodManuallySelected
      ? resolveCalculationMethodId(prof.calculationMethod || 'egypt')
      : resolveRecommendedMethodForCity(this.currentCity, prof?.calculationMethod || 'egypt');

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      const prayers = calculatePrayerTimes(
        this.currentCity!,
        baseDate,
        calcMethod,
        prof?.asrJuristicMethod || 'standard',
        prof?.manualPrayerAdjustments || {},
        prof?.dstMode,
        prof?.highLatitudeRule || 'angle_based'
      );
      const maghrib = prayers.find((p) => p.key === 'maghrib');
      if (!maghrib) return;

      const offsetMs = Math.max(-30, Math.min(30, cfg.offsetMinutes || 0)) * 60000;
      const triggerTime = new Date(maghrib.timestamp.getTime() + offsetMs);
      results.push({
        section: 'sunset_alert',
        prayerKey: 'maghrib',
        prayerName: 'الغروب',
        title: 'تذكير الغروب • وسبح بحمد ربك',
        body: `«وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا» • توقيت الغروب في ${this.currentCity!.name}`,
        triggerTime,
        audioTrackId: cfg.audioFile || 'sunrise_sunset_tasbih',
        autoPlay: !cfg.notificationOnly,
        volumePercent: cfg.volumePercent ?? 85,
        notificationOnly: Boolean(cfg.notificationOnly),
      });
    });

    return results;
  }

  private computeFridayKahfSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const cfg = this.settings.fridayKahf || DEFAULT_REMINDERS_SETTINGS.fridayKahf!;
    if (!cfg.enabled) return results;

    const [rawH, rawM] = String(cfg.time || '10:00').split(':').map(Number);
    const hours = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 10;
    const minutes = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      if (baseDate.getDay() !== 5) return;

      const triggerTime = new Date(baseDate);
      triggerTime.setHours(hours, minutes, 0, 0);
      if (triggerTime.getTime() >= referenceDate.getTime() - 60000) {
        results.push({
          section: 'friday_kahf',
          title: 'سورة الكهف – الآيات ١ إلى ٣',
          body: 'نور ما بين الجمعتين • تذكير يوم الجمعة المبارك لقراءة والاستماع إلى سورة الكهف',
          triggerTime,
          audioTrackId: cfg.audioFile || 'kahf_1_3_friday',
          autoPlay: !cfg.notificationOnly,
          volumePercent: cfg.volumePercent ?? 90,
          notificationOnly: Boolean(cfg.notificationOnly),
          repeatIntervalMs: 0,
        });
      }
    });

    return results;
  }

  private computeFridayGroomingSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const cfg = this.settings.fridayGrooming || DEFAULT_REMINDERS_SETTINGS.fridayGrooming!;
    if (!cfg.enabled) return results;

    const [rawH, rawM] = String(cfg.time || '10:30').split(':').map(Number);
    const hours = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 10;
    const minutes = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 30;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      if (baseDate.getDay() !== 5) return;

      const triggerTime = new Date(baseDate);
      triggerTime.setHours(hours, minutes, 0, 0);
      if (triggerTime.getTime() >= referenceDate.getTime() - 60000) {
        results.push({
          section: 'friday_grooming',
          title: 'سنن يوم الجمعة • التطيب والغسل والتبكير',
          body: '«يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا نُودِيَ لِلصَّلَاةِ مِن يَوْمِ الْجُمُعَةِ فَاسْعَوْا إِلَىٰ ذِكْرِ اللَّهِ» • لا تنسَ الاغتسال والتطيب ولبس أحسن الثياب والتبكير إلى المسجد',
          triggerTime,
          audioTrackId: cfg.audioFile || 'friday_dosari_jumuah',
          autoPlay: !cfg.notificationOnly,
          volumePercent: cfg.volumePercent ?? 90,
          notificationOnly: Boolean(cfg.notificationOnly),
          repeatIntervalMs: 0,
        });
      }
    });

    return results;
  }

  private computeFridayKahfReadSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const cfg = this.settings.fridayKahfRead || DEFAULT_REMINDERS_SETTINGS.fridayKahfRead!;
    if (!cfg.enabled) return results;

    const [rawH, rawM] = String(cfg.time || '11:00').split(':').map(Number);
    const hours = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 11;
    const minutes = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      if (baseDate.getDay() !== 5) return;

      const triggerTime = new Date(baseDate);
      triggerTime.setHours(hours, minutes, 0, 0);
      if (triggerTime.getTime() >= referenceDate.getTime() - 60000) {
        results.push({
          section: 'friday_kahf_read',
          title: 'تذكير قراءة سورة الكهف يوم الجمعة',
          body: '«من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين» • خصص دقائق مباركة لقراءة سورة الكهف الآن',
          triggerTime,
          audioTrackId: 'none',
          autoPlay: false,
          volumePercent: 0,
          notificationOnly: true,
          repeatIntervalMs: 0,
        });
      }
    });

    return results;
  }

  private computeSurahMulkSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const cfg = this.settings.surahMulk || DEFAULT_REMINDERS_SETTINGS.surahMulk!;
    if (!cfg.enabled) return results;

    const [rawH, rawM] = String(cfg.time || '21:00').split(':').map(Number);
    const hours = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 21;
    const minutes = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);

      const triggerTime = new Date(baseDate);
      triggerTime.setHours(hours, minutes, 0, 0);
      if (triggerTime.getTime() >= referenceDate.getTime() - 60000) {
        results.push({
          section: 'surah_mulk',
          title: 'ورد سورة الملك اليومي • المنجية من عذاب القبر',
          body: 'الساعة ٩:٠٠ مساءً • «تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ» • داوم على قراءة سورة الملك قبل النوم',
          triggerTime,
          audioTrackId: cfg.audioFile || 'surah_mulk_9pm',
          autoPlay: !cfg.notificationOnly,
          volumePercent: cfg.volumePercent ?? 90,
          notificationOnly: Boolean(cfg.notificationOnly),
          repeatIntervalMs: 0,
        });
      }
    });

    return results;
  }

  private computeDuhaSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    const cfg = this.settings.duhaAlert || DEFAULT_REMINDERS_SETTINGS.duhaAlert!;
    if (!cfg.enabled) return results;

    const [rawH, rawM] = String(cfg.fixedTime || '10:00').split(':').map(Number);
    const hours = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 10;
    const minutes = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;
    const cityLabel = this.currentCity?.name ? ` (${this.currentCity.name})` : '';

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      const triggerTime = new Date(baseDate);
      triggerTime.setHours(hours, minutes, 0, 0);

      if (triggerTime.getTime() >= referenceDate.getTime() - 60000) {
        results.push({
          section: 'duha_prayer',
          prayerKey: 'duha',
          prayerName: 'الضحى',
          title: 'حان الآن وقت صلاة الضحى (صلاة الأوابين)',
          body: `الساعة ١٠:٠٠ صباحاً بالتوقيت المحلي${cityLabel} • «يُجْزِئُ مِنْ ذَلِكَ رَكْعَتَانِ يَرْكَعُهُمَا مِنَ الضُّحَى»`,
          triggerTime,
          audioTrackId: cfg.audioFile || 'duha_surah',
          autoPlay: !cfg.notificationOnly,
          volumePercent: cfg.volumePercent ?? 90,
          notificationOnly: Boolean(cfg.notificationOnly),
        });
      }
    });

    return results;
  }

  private computeQiyamSlots(referenceDate: Date): ScheduledSlot[] {
    const results: ScheduledSlot[] = [];
    if (!this.currentCity) return results;

    const prof = this.resolveUserProfile();
    const calcMethod = prof?.calculationMethodManuallySelected
      ? resolveCalculationMethodId(prof.calculationMethod || 'egypt')
      : resolveRecommendedMethodForCity(this.currentCity, prof?.calculationMethod || 'egypt');
    const qCfg = this.settings.qiyam;
    const masterSoundOn = qCfg?.autoPlaySound !== false;

    [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
      const baseDate = new Date(referenceDate);
      baseDate.setDate(baseDate.getDate() + dayOffset);
      const schedule = computeThreePeriodNightSchedule(
        this.currentCity!,
        baseDate,
        calcMethod,
        prof?.asrJuristicMethod || 'standard',
        prof?.manualPrayerAdjustments || {},
        prof?.dstMode,
        prof?.highLatitudeRule || 'angle_based'
      );

      if (qCfg?.firstThirdEnabled) {
        const leadMins = qCfg.firstThirdLeadMinutes ?? 0;
        const notifOnly = Boolean(qCfg.firstThirdNotificationOnly) || !masterSoundOn;
        results.push({
          section: 'qiyamFirstThird',
          title: 'قيام الليل • الثلث الأول من الليل',
          body: '«يا أيها المزمل * قم الليل إلا قليلا» • طوبى لمن قام لله في أول الليل',
          triggerTime: applyLeadMinutesBefore(schedule.firstThirdTime, leadMins),
          audioTrackId: qCfg.firstThirdAudio || 'qiyam_first_third',
          autoPlay: !notifOnly,
          volumePercent: qCfg.firstThirdVolumePercent ?? 85,
          notificationOnly: notifOnly,
        });
      }

      if (qCfg?.midnightEnabled) {
        const leadMins = qCfg.midnightLeadMinutes ?? 0;
        const notifOnly = Boolean(qCfg.midnightNotificationOnly) || !masterSoundOn;
        results.push({
          section: 'qiyamMidnight',
          title: 'قيام الليل • منتصف الليل الشرعي',
          body: '«تتجافى جنوبهم عن المضاجع» • ساعة هادئة للمناجاة وصلاة الليل',
          triggerTime: applyLeadMinutesBefore(schedule.midnightTime, leadMins),
          audioTrackId: qCfg.midnightAudio || 'qiyam_first_third',
          autoPlay: !notifOnly,
          volumePercent: qCfg.midnightVolumePercent ?? 85,
          notificationOnly: notifOnly,
        });
      }

      if (qCfg?.lastThirdEnabled) {
        const leadMins = qCfg.lastThirdLeadMinutes ?? 0;
        const notifOnly = Boolean(qCfg.lastThirdNotificationOnly) || !masterSoundOn;
        results.push({
          section: 'qiyamLastThird',
          title: 'قيام الليل والأسحار • الثلث الأخير',
          body: '«وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ» • ينزل ربنا تبارك وتعالى كل ليلة إلى سماء الدنيا',
          triggerTime: applyLeadMinutesBefore(schedule.lastThirdTime, leadMins),
          audioTrackId: qCfg.lastThirdAudio || 'qiyam_last_third',
          autoPlay: !notifOnly,
          volumePercent: qCfg.lastThirdVolumePercent ?? 90,
          notificationOnly: notifOnly,
        });
      }
    });

    return results;
  }

  /**
   * Periodic inspector that triggers any reminder within the current window
   */
  private checkAndTriggerDueReminders() {
    const now = new Date();
    const upcoming = this.calculateUpcomingSlots(now);
    const resolvedProf = this.resolveUserProfile();

    // Smart Per-Prayer Pre-Alert & Live Countdown Broadcast
    if (this.currentCity) {
      try {
        const savedProfile = resolvedProf;
        const storedConfigs = loadStoredPrayerConfigs();
        const prayers = calculatePrayerTimes(
          this.currentCity,
          now,
          savedProfile?.calculationMethod,
          savedProfile?.asrJuristicMethod || 'standard',
          savedProfile?.manualPrayerAdjustments || {},
          savedProfile?.dstMode,
          savedProfile?.highLatitudeRule || 'angle_based'
        );

        prayers.forEach((p) => {
          if (p.key === 'sunrise' || p.key === 'duha') return;

          const pCfg = savedProfile
            ? getPrayerConfig(savedProfile, p.key)
            : storedConfigs[p.key];
          const preEnabled =
            pCfg?.preAlertEnabled ?? (this.settings.prePrayerAlert?.enabled !== false);
          const leadMins =
            pCfg?.preAlertMinutes ?? (this.settings.prePrayerAlert?.minutesBeforePrayer || 15);
          const leadMs = Math.max(1, leadMins) * 60 * 1000;
          const diffToPrayerMs = p.timestamp.getTime() - now.getTime();

          // Continuous live countdown broadcast when within configured minutes before prayer
          if (diffToPrayerMs > 0 && diffToPrayerMs <= leadMs) {
            const totalSec = Math.floor(diffToPrayerMs / 1000);
            const m = Math.floor(totalSec / 60);
            const s = totalSec % 60;
            const countdownStr = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('pre_prayer_countdown', {
                  detail: {
                    prayerKey: p.key,
                    prayerName: p.name,
                    diffMs: diffToPrayerMs,
                    remainingSeconds: totalSec,
                    minutes: m,
                    seconds: s,
                    countdownStr,
                    timestamp: p.timestamp,
                    cityName: this.currentCity?.name,
                  },
                })
              );
            }

            // Audio alert once at configured lead time before prayer
            const pDateKey = `preprayer_${leadMins}_${p.key}_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            if (!this.firedKeySet.has(pDateKey)) {
              this.markAsFired(pDateKey);
              const preSoundCfg = resolvedProf?.appSounds?.prePrayer;
              const masterSoundAllowed = resolvedProf?.soundEnabled !== false;
              const preSoundAllowed =
                masterSoundAllowed &&
                this.settings.prePrayerAlert?.autoPlaySound !== false &&
                (preSoundCfg ? preSoundCfg.enabled !== false : true);
              if (preEnabled) {
                if (preSoundAllowed) {
                  soundService.playPrePrayerAlert(
                    undefined,
                    undefined,
                    pCfg?.preAlertVoice || preSoundCfg?.trackId || 'pre_prayer_15m',
                    preSoundCfg?.volumePercent ?? pCfg?.volumePercent ?? 100
                  );
                }
                this.sendNotification(
                  `اقتربت صلاة ${p.name}`,
                  `«إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا» • متبقي حوالي ${m} دقيقة على أذان ${p.name} في ${this.currentCity?.name}`,
                  'prayer'
                );
              }
            }
          }
        });
      } catch {
        // ignore
      }
    }

    upcoming.forEach((slot) => {
      const diffMs = slot.triggerTime.getTime() - now.getTime();
      // If due within the last 15 seconds and hasn't been fired
      if (diffMs <= 500 && diffMs >= -15000) {
        const slotKey = `${slot.section}_${slot.triggerTime.toISOString().substring(0, 19)}`;
        const isDailySection =
          slot.section === 'morningAzkar' ||
          slot.section === 'eveningAzkar' ||
          slot.section === 'sunrise_alert' ||
          slot.section === 'sunset_alert' ||
          slot.section === 'friday_kahf' ||
          slot.section === 'friday_grooming' ||
          slot.section === 'friday_kahf_read' ||
          slot.section === 'surah_mulk' ||
          slot.section === 'duha_prayer' ||
          slot.section === 'qiyamFirstThird' ||
          slot.section === 'qiyamMidnight' ||
          slot.section === 'qiyamLastThird';
        const isNightSection =
          slot.section === 'qiyamFirstThird' ||
          slot.section === 'qiyamMidnight' ||
          slot.section === 'qiyamLastThird';
        // For Qiyam crossing midnight (00:00..05:59), anchor dedup key to the Islamic night start date
        const anchorDate = new Date(slot.triggerTime);
        if (isNightSection && anchorDate.getHours() < 12) {
          anchorDate.setDate(anchorDate.getDate() - 1);
        }
        const dateKey = `${slot.section}_${anchorDate.getFullYear()}-${String(anchorDate.getMonth() + 1).padStart(2, '0')}-${String(anchorDate.getDate()).padStart(2, '0')}`;

        if (isDailySection && this.firedKeySet.has(dateKey)) {
          return;
        }

        // Strict verification: ensure Salawat triggers only inside dynamic Post-Fajr-Iqama -> Midnight (or manual) window
        if (slot.section === 'salawat') {
          const win = computeSalawatWindowForDate(
            now,
            this.settings.salawat,
            this.currentCity,
            resolvedProf
          );
          if (now.getTime() < win.start.getTime() || now.getTime() > win.end.getTime()) {
            return;
          }

          const slotMinuteKey = `salawat_${slot.triggerTime.getFullYear()}-${slot.triggerTime.getMonth() + 1}-${slot.triggerTime.getDate()}_${slot.triggerTime.getHours()}:${slot.triggerTime.getMinutes()}`;
          if (this.firedKeySet.has(slotMinuteKey)) {
            return;
          }
        }

        if (!this.firedKeySet.has(slotKey)) {
          this.markAsFired(slotKey);
          if (isDailySection) {
            this.markAsFired(dateKey);
          }
          if (slot.section === 'salawat') {
            const slotMinuteKey = `salawat_${slot.triggerTime.getFullYear()}-${slot.triggerTime.getMonth() + 1}-${slot.triggerTime.getDate()}_${slot.triggerTime.getHours()}:${slot.triggerTime.getMinutes()}`;
            this.markAsFired(slotMinuteKey);
          }
          this.triggerSlot(slot);
        }
      }
    });
  }

  private logSalawatDiag(stage: string, detail: string) {
    const ts = new Date().toISOString();
    const eventId = `salawat_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    console.info(`[SALAWAT_LOG] ts=${ts} eventId=${eventId} stage=${stage} detail=${detail}`);
  }

  /**
   * Fires the full selected audio file and shows notification
   */
  public triggerSlot(slot: ScheduledSlot) {
    console.log(`[ReminderScheduler] Triggering reminder for ${slot.section}:`, slot.title);
    if (slot.section === 'salawat') {
      this.logSalawatDiag(
        'ALARM_TRIGGERED',
        `track=${slot.audioTrackId} scheduledFor=${slot.triggerTime.toISOString()}`
      );
    }

    const isNativeAndroid =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as {
          AndroidBridge?: { isNativeAndroid?: () => boolean };
          AndroidPrayerBridge?: { isNativeAndroid?: () => boolean };
        }).AndroidBridge?.isNativeAndroid?.() ||
          (window as unknown as { AndroidPrayerBridge?: { isNativeAndroid?: () => boolean } })
            .AndroidPrayerBridge?.isNativeAndroid?.()
      );

    if (!isNativeAndroid) {
      // 1. Play embedded audio only when not configured as notification-only / muted
      if (slot.autoPlay !== false && !slot.notificationOnly) {
        this.playAudioForSection(slot.section, slot.audioTrackId, slot.volumePercent);
      }

      // 2. Dispatch system web notification
      this.sendNotification(slot.title, slot.body, slot.section);
    }

    // 3. Dispatch in-app UI custom event
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('azan_reminder_alert', {
          detail: {
            section: slot.section,
            title: slot.title,
            body: slot.body,
            audioTrackId: slot.audioTrackId,
            autoPlay: slot.autoPlay,
            triggerTime: slot.triggerTime,
          },
        })
      );
    }
  }

  public playAudioForSection(section: string, audioTrackId: string, volumeOverride?: number) {
    const prof = this.resolveUserProfile();
    if (prof?.soundEnabled === false) return;
    const sounds = prof?.appSounds;

    const azkarEnabled = sounds?.azkar ? sounds.azkar.enabled !== false : true;
    const azkarVol =
      sounds?.azkar?.volumePercent ??
      this.settings.azkarVolumePercent ??
      100;
    const preEnabled = sounds?.prePrayer ? sounds.prePrayer.enabled !== false : true;
    const preVol = sounds?.prePrayer?.volumePercent ?? 100;
    const otherEnabled = sounds?.otherAlerts ? sounds.otherAlerts.enabled !== false : true;
    const otherVol = sounds?.otherAlerts?.volumePercent ?? 85;

    switch (section) {
      case 'salawat': {
        if (!otherEnabled || this.settings.salawat.notificationOnly || this.settings.salawat.autoPlaySound === false) {
          this.logSalawatDiag('PLAYBACK_SUPPRESSED', 'salawat sound suppressed or notification-only');
          return;
        }
        const salawatVol = volumeOverride ?? this.settings.salawat.volumePercent ?? otherVol;
        this.logSalawatDiag('PLAYBACK_INIT', `track=${audioTrackId} vol=${salawatVol}`);
        soundService.playSalawat(
          audioTrackId,
          () => this.logSalawatDiag('PLAYBACK_COMPLETED', `track=${audioTrackId}`),
          salawatVol
        );
        break;
      }
      case 'morningAzkar': {
        if (!azkarEnabled || this.settings.morningAzkar.notificationOnly) return;
        const morningVol =
          volumeOverride ?? this.settings.morningAzkar.volumePercent ?? azkarVol;
        soundService.playAzkarSabah(audioTrackId, undefined, morningVol);
        break;
      }
      case 'eveningAzkar': {
        if (!azkarEnabled || this.settings.eveningAzkar.notificationOnly) return;
        const eveningVol =
          volumeOverride ?? this.settings.eveningAzkar.volumePercent ?? azkarVol;
        soundService.playAzkarMassa(audioTrackId, undefined, eveningVol);
        break;
      }
      case 'musaharati':
        if (!otherEnabled) return;
        soundService.playMusaharati(audioTrackId, undefined, volumeOverride ?? otherVol);
        break;
      case 'iftarCannon':
        if (!otherEnabled) return;
        soundService.playIftarCannon(audioTrackId, undefined, volumeOverride ?? otherVol);
        break;
      case 'prePrayerAlert':
      case 'approaching_prayer':
        if (!preEnabled) return;
        soundService.playPrePrayerAlert(
          undefined,
          undefined,
          sounds?.prePrayer?.trackId || audioTrackId || 'pre_prayer_15m',
          volumeOverride ?? preVol
        );
        break;
      case 'sunrise_alert': {
        const sCfg = this.settings.sunriseAlert;
        if (!otherEnabled || sCfg?.notificationOnly) return;
        soundService.playSunriseAlert(
          audioTrackId || sCfg?.audioFile || 'sunrise_sunset_tasbih',
          undefined,
          undefined,
          volumeOverride ?? sCfg?.volumePercent ?? otherVol
        );
        break;
      }
      case 'sunset_alert': {
        const snCfg = this.settings.sunsetAlert;
        if (!otherEnabled || snCfg?.notificationOnly) return;
        soundService.playSunsetAlert(
          audioTrackId || snCfg?.audioFile || 'sunrise_sunset_tasbih',
          undefined,
          undefined,
          volumeOverride ?? snCfg?.volumePercent ?? otherVol
        );
        break;
      }
      case 'friday_kahf': {
        const kCfg = this.settings.fridayKahf;
        if (!azkarEnabled || kCfg?.notificationOnly) return;
        soundService.playFridayKahf(
          audioTrackId || kCfg?.audioFile || 'kahf_1_3_friday',
          undefined,
          undefined,
          volumeOverride ?? kCfg?.volumePercent ?? azkarVol
        );
        break;
      }
      case 'friday_grooming': {
        const gCfg = this.settings.fridayGrooming;
        if (!azkarEnabled || gCfg?.notificationOnly) return;
        soundService.playFridayGrooming(
          audioTrackId || gCfg?.audioFile || 'friday_dosari_jumuah',
          undefined,
          undefined,
          volumeOverride ?? gCfg?.volumePercent ?? azkarVol
        );
        break;
      }
      case 'friday_kahf_read': {
        // Text-only gentle reminder notification without full Quran recitation audio
        break;
      }
      case 'surah_mulk': {
        const mCfg = this.settings.surahMulk;
        if (!azkarEnabled || mCfg?.notificationOnly) return;
        soundService.playSurahMulk(
          audioTrackId || mCfg?.audioFile || 'surah_mulk_9pm',
          undefined,
          undefined,
          volumeOverride ?? mCfg?.volumePercent ?? azkarVol
        );
        break;
      }
      case 'duha_prayer': {
        const dCfg = this.settings.duhaAlert;
        if (dCfg?.notificationOnly) return;
        soundService.playDuha(
          undefined,
          undefined,
          volumeOverride ?? dCfg?.volumePercent ?? 90,
          audioTrackId || dCfg?.audioFile || 'duha_surah'
        );
        break;
      }
      case 'qiyamFirstThird': {
        const qCfg = this.settings.qiyam;
        if (!otherEnabled || qCfg?.firstThirdNotificationOnly || qCfg?.autoPlaySound === false) return;
        soundService.playQiyamFirstThird(
          undefined,
          undefined,
          volumeOverride ?? qCfg?.firstThirdVolumePercent ?? otherVol,
          audioTrackId || qCfg?.firstThirdAudio || 'qiyam_first_third'
        );
        break;
      }
      case 'qiyamMidnight': {
        const qCfg = this.settings.qiyam;
        if (!otherEnabled || qCfg?.midnightNotificationOnly || qCfg?.autoPlaySound === false) return;
        soundService.playQiyamMidnight(
          undefined,
          undefined,
          volumeOverride ?? qCfg?.midnightVolumePercent ?? otherVol,
          audioTrackId || qCfg?.midnightAudio || 'qiyam_first_third'
        );
        break;
      }
      case 'qiyamLastThird': {
        const qCfg = this.settings.qiyam;
        if (!otherEnabled || qCfg?.lastThirdNotificationOnly || qCfg?.autoPlaySound === false) return;
        soundService.playQiyamLastThird(
          undefined,
          undefined,
          volumeOverride ?? qCfg?.lastThirdVolumePercent ?? otherVol,
          audioTrackId || qCfg?.lastThirdAudio || 'qiyam_last_third'
        );
        break;
      }
      case 'ruqyah':
        if (!otherEnabled) return;
        soundService.playRuqyahShariah(undefined, undefined, volumeOverride ?? otherVol);
        break;
      default:
        soundService.playTrack(
          `/audio/${audioTrackId}.mp3`,
          audioTrackId,
          section,
          undefined,
          undefined,
          volumeOverride ?? otherVol
        );
    }
  }


  private sendNotification(title: string, body: string, section: string) {
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    if (Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready.then((registration) => {
            registration.showNotification(title, {
              body,
              icon: '/favicon.ico',
              badge: '/favicon.ico',
              vibrate: [200, 100, 200, 100, 300],
              tag: `azan-${section}`,
              renotify: true,
              data: { section, url: window.location.href },
            } as NotificationOptions);
            if (section === 'salawat') {
              this.logSalawatDiag('NOTIFICATION_DELIVERED', 'channel=web_sw');
            }
          });
        } else {
          new Notification(title, {
            body,
            icon: '/favicon.ico',
            tag: `azan-${section}`,
          });
          if (section === 'salawat') {
            this.logSalawatDiag('NOTIFICATION_DELIVERED', 'channel=web_notification');
          }
        }
      } catch (e) {
        console.warn('Failed to dispatch notification:', e);
        if (section === 'salawat') {
          this.logSalawatDiag('NOTIFICATION_FAILED', String(e));
        }
      }
    } else if (section === 'salawat') {
      this.logSalawatDiag('PERMISSION_FAILURE', `webNotificationPermission=${Notification.permission}`);
    }
  }

  /**
   * Syncs schedule (Azkar reminders + actual Prayer Azan times) with Android Native AlarmManager
   */
  public syncWithAndroidBridge(slots: ScheduledSlot[] = this.calculateUpcomingSlots()) {
    if (typeof window === 'undefined') return;
    const bridge = window as unknown as {
      AndroidBridge?: {
        scheduleAlarm?: (json: string) => void;
        syncNativePrayerConfig?: (json: string) => void;
      };
      Android?: {
        scheduleAlarm?: (json: string) => void;
        syncNativePrayerConfig?: (json: string) => void;
      };
    };
    const targetBridge = bridge.AndroidBridge || bridge.Android;
    if (targetBridge && typeof targetBridge.scheduleAlarm === 'function') {
      try {
        const nowEpochMs = Date.now();
        const salawatCutoffMs = nowEpochMs + 48 * 3600 * 1000;
        const hasCity = Boolean(this.currentCity);
        const priorityPayload: Array<Record<string, unknown>> = [];
        const salawatPayload: Array<Record<string, unknown>> = [];

        slots.forEach((s) => {
          const triggerMs = s.triggerTime.getTime();
          if (triggerMs <= nowEpochMs - 60_000) return;
          if (hasCity && s.section === 'prePrayerAlert') return;
          const mapped = {
            section: s.section,
            title: s.title,
            body: s.body,
            triggerEpochMs: triggerMs,
            audioTrackId: s.audioTrackId,
            autoPlay: s.autoPlay,
            volumePercent: s.volumePercent ?? 90,
            notificationOnly: Boolean(s.notificationOnly),
            floatingWindowEnabled: false,
            lockScreenEnabled: false,
            wakeScreenEnabled: false,
            repeatIntervalMs: s.repeatIntervalMs || 0,
            prayerKey: s.prayerKey || s.section,
            prayerName: s.prayerName || '',
          };
          if (s.section === 'salawat') {
            if (triggerMs <= salawatCutoffMs && salawatPayload.length < 200) {
              salawatPayload.push(mapped);
            }
          } else {
            priorityPayload.push(mapped);
          }
        });

        let savedAzanVoice = 'abdulbasit';
        let savedFajrVoice = 'abdulbasit_fajr';
        let prayerAzanVoices: Record<string, string> = {};
        let extRaw: Record<string, unknown> = {};
        let userCalcMethod = 'egypt';
        let userAsrMethod: 'standard' | 'hanafi' = 'standard';
        let resolvedProf: UserProfile | null = this.resolveUserProfile();

        try {
          const rawStr = localStorage.getItem('moazen_extended_setup_settings_v1');
          if (rawStr) extRaw = JSON.parse(rawStr);
          if (!resolvedProf) {
            const profStr = localStorage.getItem('azan_user_profile');
            if (profStr) resolvedProf = JSON.parse(profStr) as UserProfile;
          }
          if (resolvedProf) {
            if (resolvedProf.azanVoice) savedAzanVoice = resolvedProf.azanVoice;
            if (resolvedProf.fajrAzanVoice) savedFajrVoice = resolvedProf.fajrAzanVoice;
            if (resolvedProf.prayerAzanVoices) prayerAzanVoices = resolvedProf.prayerAzanVoices;
            userCalcMethod = resolvedProf.calculationMethodManuallySelected
              ? resolveCalculationMethodId(resolvedProf.calculationMethod || 'egypt')
              : resolveRecommendedMethodForCity(
                  this.currentCity || resolvedProf.city,
                  resolvedProf.calculationMethod || 'egypt'
                );
            if (resolvedProf.asrJuristicMethod) userAsrMethod = resolvedProf.asrJuristicMethod;
          } else if (this.currentCity) {
            userCalcMethod = resolveRecommendedMethodForCity(this.currentCity, 'egypt');
          }
        } catch {
          // ignore
        }

        const prayerAlerts = (extRaw.prayerAlerts as Record<string, boolean>) || {};
        const azanSoundEnabled = extRaw.azanSoundEnabled !== false;

        // Schedule actual Prayer Azan times for full 7 days continuously using user's exact method/Asr/offsets/DST
        if (this.currentCity) {
          [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
            const d = new Date();
            d.setDate(d.getDate() + dayOffset);
            const prayers = calculatePrayerTimes(
              this.currentCity!,
              d,
              userCalcMethod,
              userAsrMethod,
              resolvedProf?.manualPrayerAdjustments || {},
              resolvedProf?.dstMode,
              resolvedProf?.highLatitudeRule || 'angle_based'
            );
            prayers.forEach((p) => {
              if (p.key === 'sunrise' || p.key === 'duha') return;
              const pCfg = resolvedProf ? getPrayerConfig(resolvedProf, p.key) : undefined;
              if (p.timestamp.getTime() <= nowEpochMs) return;

              const iqamaMinutes =
                pCfg?.iqamaMinutes ??
                resolvedProf?.iqamaIntervals?.[p.key] ??
                (p.key === 'maghrib' ? 7 : 15);
              const customVoice = pCfg?.azanVoice || prayerAzanVoices[p.key];
              const trackId =
                customVoice ||
                (p.key === 'fajr' ? savedFajrVoice : savedAzanVoice);
              const azanAutoPlay =
                azanSoundEnabled &&
                prayerAlerts[p.key] !== false &&
                (pCfg ? pCfg.soundEnabled !== false : true);

              // Pre-Prayer Alert Slot based on per-prayer config (independent of Azan mute)
              if (
                pCfg?.preAlertEnabled ?? (this.settings.prePrayerAlert?.enabled !== false)
              ) {
                const preLead = pCfg?.preAlertMinutes || this.settings.prePrayerAlert?.minutesBeforePrayer || 15;
                const preEpoch = p.timestamp.getTime() - preLead * 60 * 1000;
                if (preEpoch > nowEpochMs) {
                  priorityPayload.push({
                    section: 'prePrayerAlert',
                    prayerKey: p.key,
                    prayerName: p.name,
                    cityName: this.currentCity!.name,
                    title: `اقتربت صلاة ${p.name}`,
                    body: `«إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا» • متبقي ${preLead} دقيقة على أذان ${p.name}`,
                    triggerEpochMs: preEpoch,
                    audioTrackId:
                      pCfg?.preAlertVoice ||
                      resolvedProf?.appSounds?.prePrayer?.trackId ||
                      'pre_prayer_15m',
                    autoPlay: this.settings.prePrayerAlert?.autoPlaySound !== false,
                    floatingWindowEnabled: false,
                    lockScreenEnabled: false,
                    wakeScreenEnabled: false,
                    repeatIntervalMs: 0,
                    volumePercent:
                      resolvedProf?.appSounds?.prePrayer?.volumePercent ??
                      pCfg?.volumePercent ??
                      90,
                  });
                }
              }

              // Prayer Azan Slot (obligatory prayers only; Sunrise & Duha handled independently)
              priorityPayload.push({
                section: 'prayer_azan',
                prayerKey: p.key,
                prayerName: p.name,
                cityName: this.currentCity!.name,
                iqamaDurationMinutes: pCfg?.iqamaEnabled === false ? 0 : iqamaMinutes,
                title: `حان الآن موعد أذان ${p.name}`,
                body: `الله أكبر • حان وقت صلاة ${p.name} حسب توقيت ${this.currentCity!.name}`,
                triggerEpochMs: p.timestamp.getTime(),
                audioTrackId: trackId,
                autoPlay: azanAutoPlay,
                alertMode: pCfg?.alertMode || 'full_azan',
                silentDuringPrayer: Boolean(pCfg?.silentDuringPrayer),
                duaAfterPrayerEnabled: pCfg?.duaAfterPrayerEnabled !== false,
                duaAfterVoice: pCfg?.duaAfterVoice || 'dua_after_azan',
                floatingWindowEnabled: false,
                lockScreenEnabled: false,
                wakeScreenEnabled: false,
                repeatIntervalMs: 0,
                volumePercent: pCfg?.volumePercent ?? 100,
              });

              // Iqama Slot (independent of Azan soundEnabled toggle unless alertMode is silent/vibrate_only)
              const resolvedIqamaVoice =
                pCfg?.iqamaVoice || resolvedProf?.iqamaVoice || DEFAULT_IQAMA_VOICE_ID;
              const iqamaAllowed =
                resolvedProf?.iqamaEnabled !== false &&
                resolvedProf?.iqamaSoundEnabled !== false &&
                (pCfg?.iqamaEnabled ?? true) &&
                resolvedIqamaVoice !== 'none' &&
                pCfg?.alertMode !== 'silent' &&
                pCfg?.alertMode !== 'vibrate_only';
              if (iqamaAllowed) {
                const iqamaEpoch = p.timestamp.getTime() + iqamaMinutes * 60 * 1000;
                if (iqamaEpoch > nowEpochMs) {
                  priorityPayload.push({
                    section: 'iqama',
                    prayerKey: p.key,
                    prayerName: p.name,
                    cityName: this.currentCity!.name,
                    title: `حان وقت إقامة صلاة ${p.name}`,
                    body: `قد قامت الصلاة • حي على الصلاة في ${this.currentCity!.name}`,
                    triggerEpochMs: iqamaEpoch,
                    audioTrackId: resolvedIqamaVoice,
                    autoPlay: true,
                    alertMode: 'full_azan',
                    floatingWindowEnabled: false,
                    lockScreenEnabled: false,
                    wakeScreenEnabled: false,
                    repeatIntervalMs: 0,
                    volumePercent: resolvedProf?.appSounds?.otherAlerts?.volumePercent ?? 85,
                  });
                }
              }
            });
          });
        }

        // Also schedule custom user-configured Qiyam al-Layl reminder time for 7 days
        const customQiyamEnabled = extRaw.qiyamNightAlertEnabled !== false;
        const customQiyamTime = normalizeQiyamTime(
          typeof extRaw.qiyamNightTime === 'string' ? extRaw.qiyamNightTime : '02:30'
        );
        const customQiyamBody =
          (typeof extRaw.qiyamReminderText === 'string' && extRaw.qiyamReminderText.trim()) ||
          DEFAULT_QIYAM_REMINDER_TEXT;
        if (customQiyamEnabled) {
          const [qH, qM] = customQiyamTime.split(':').map(Number);
          [0, 1, 2, 3, 4, 5, 6].forEach((dayOffset) => {
            const qDate = new Date();
            qDate.setDate(qDate.getDate() + dayOffset);
            qDate.setHours(Number.isFinite(qH) ? qH : 2, Number.isFinite(qM) ? qM : 30, 0, 0);
            if (qDate.getTime() > nowEpochMs) {
              priorityPayload.push({
                section: 'qiyamCustom',
                title: 'تنبيه قيام الليل • ورد المناجاة',
                body: customQiyamBody,
                triggerEpochMs: qDate.getTime(),
                audioTrackId: this.settings.qiyam?.lastThirdAudio || 'qiyam_first_third',
                autoPlay: this.settings.qiyam?.autoPlaySound !== false,
                floatingWindowEnabled: false,
                lockScreenEnabled: false,
                wakeScreenEnabled: false,
                repeatIntervalMs: 0,
              });
            }
          });
        }

        const payload = [...priorityPayload, ...salawatPayload].slice(0, 360);

        if (!this.settings.salawat.enabled) {
          try {
            const extBridge = targetBridge as unknown as { stopSectionPlayback?: (sec: string) => void };
            extBridge.stopSectionPlayback?.('salawat');
          } catch {
            // ignore
          }
        }

        // Send priority 7-day prayers + expanded 48h Salawat schedule to Android AlarmManager
        targetBridge.scheduleAlarm(JSON.stringify(payload));

        // Also permanently sync base config with Android so BootReceiver can recalculate autonomously
        if (typeof targetBridge.syncNativePrayerConfig === 'function') {
          const adj = resolvedProf?.manualPrayerAdjustments || {};
          const todayWin = computeSalawatWindowForDate(
            new Date(),
            this.settings.salawat,
            this.currentCity,
            resolvedProf
          );
          const azkarVol = this.settings.azkarVolumePercent ?? 100;
          const salawatVol = this.settings.salawat.volumePercent ?? 85;
          const prayerConfigsMap: Record<string, unknown> = {};
          if (resolvedProf) {
            (['fajr', 'sunrise', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).forEach((k) => {
              prayerConfigsMap[k] = getPrayerConfig(resolvedProf!, k);
            });
          }
          const configPayload = {
            city_latitude: this.currentCity?.latitude || 30.0444,
            city_longitude: this.currentCity?.longitude || 31.2357,
            city_name: this.currentCity?.name || 'القاهرة',
            city_timezone_id: this.currentCity?.timezone || 'Africa/Cairo',
            app_language: resolvedProf?.language || 'ar',
            onboarding_completed: Boolean(
              resolvedProf?.onboardingCompleted ?? this.settings.hasCompletedFirstTimeSetup
            ),
            calc_method: userCalcMethod,
            calc_method_manually_set: Boolean(resolvedProf?.calculationMethodManuallySelected),
            asr_method: userAsrMethod,
            high_latitude_rule: resolvedProf?.highLatitudeRule || 'angle_based',
            azan_voice: savedAzanVoice,
            fajr_voice: savedFajrVoice,
            azanSoundEnabled,
            fajr_sound_enabled: resolvedProf?.appSounds?.fajrAzan?.enabled !== false && azanSoundEnabled,
            fajr_volume_percent: resolvedProf?.appSounds?.fajrAzan?.volumePercent ?? 100,
            regular_azan_volume_percent: resolvedProf?.appSounds?.regularAzan?.volumePercent ?? 100,
            pre_prayer_voice: resolvedProf?.appSounds?.prePrayer?.trackId || 'pre_prayer_15m',
            pre_prayer_minutes: resolvedProf?.prePrayerReminderMinutes || 15,
            pre_prayer_volume_percent: resolvedProf?.appSounds?.prePrayer?.volumePercent ?? 90,
            azkar_sound_enabled: resolvedProf?.appSounds?.azkar?.enabled !== false,
            iqama_enabled: resolvedProf?.iqamaEnabled !== false && resolvedProf?.iqamaSoundEnabled !== false,
            iqama_voice: resolvedProf?.iqamaVoice || DEFAULT_IQAMA_VOICE_ID,
            iqama_voice_manually_selected: Boolean(resolvedProf?.iqamaVoiceManuallySelected),
            other_alerts_volume_percent: resolvedProf?.appSounds?.otherAlerts?.volumePercent ?? 85,
            offset_fajr: adj.fajr ?? 0,
            offset_sunrise: adj.sunrise ?? 0,
            offset_duha: adj.duha ?? 0,
            offset_dhuhr: adj.dhuhr ?? 0,
            offset_asr: adj.asr ?? 0,
            offset_maghrib: adj.maghrib ?? 0,
            offset_isha: adj.isha ?? 0,
            pre_prayer_alert_enabled: this.settings.prePrayerAlert?.enabled !== false,
            salawat_enabled: this.settings.salawat.enabled,
            salawat_auto_after_fajr_iqama: false,
            salawat_time: todayWin.startTimeStr || this.settings.salawat.startTime || '00:00',
            salawat_end_time: todayWin.endTimeStr || this.settings.salawat.endTime || '23:59',
            salawat_repeat_type: this.settings.salawat.repeatType || 'repeat',
            salawat_repeat_interval: this.settings.salawat.repeatInterval || 15,
            salawat_repeat_unit: this.settings.salawat.repeatUnit || 'minutes',
            salawat_audio: this.settings.salawat.audioFile || 'salawat_1',
            salawat_volume_percent: salawatVol,
            salawat_notification_only: Boolean(this.settings.salawat.notificationOnly),
            azkar_volume_percent: azkarVol,
            morning_azkar_enabled: this.settings.morningAzkar.enabled,
            morning_azkar_time: this.settings.morningAzkar.startTime || '08:00',
            morning_azkar_audio: this.settings.morningAzkar.audioFile || 'azkar_sabah_1',
            morning_azkar_volume_percent: this.settings.morningAzkar.volumePercent ?? azkarVol,
            morning_azkar_notification_only: Boolean(this.settings.morningAzkar.notificationOnly),
            evening_azkar_enabled: this.settings.eveningAzkar.enabled,
            evening_azkar_time: this.settings.eveningAzkar.startTime || '21:00',
            evening_azkar_audio: this.settings.eveningAzkar.audioFile || 'azkar_massa_1',
            evening_azkar_volume_percent: this.settings.eveningAzkar.volumePercent ?? azkarVol,
            evening_azkar_notification_only: Boolean(this.settings.eveningAzkar.notificationOnly),
            sunrise_alert_enabled: this.settings.sunriseAlert?.enabled !== false,
            sunrise_alert_offset_minutes: this.settings.sunriseAlert?.offsetMinutes ?? 0,
            sunrise_alert_audio: this.settings.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
            sunrise_alert_volume_percent: this.settings.sunriseAlert?.volumePercent ?? 85,
            sunrise_alert_notification_only: Boolean(this.settings.sunriseAlert?.notificationOnly),
            sunset_alert_enabled: this.settings.sunsetAlert?.enabled !== false,
            sunset_alert_offset_minutes: this.settings.sunsetAlert?.offsetMinutes ?? 0,
            sunset_alert_audio: this.settings.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
            sunset_alert_volume_percent: this.settings.sunsetAlert?.volumePercent ?? 85,
            sunset_alert_notification_only: Boolean(this.settings.sunsetAlert?.notificationOnly),
            friday_kahf_enabled: this.settings.fridayKahf?.enabled !== false,
            friday_kahf_time: this.settings.fridayKahf?.time || '10:00',
            friday_kahf_audio: this.settings.fridayKahf?.audioFile || 'kahf_1_3_friday',
            friday_kahf_volume_percent: this.settings.fridayKahf?.volumePercent ?? 90,
            friday_kahf_notification_only: Boolean(this.settings.fridayKahf?.notificationOnly),
            friday_grooming_enabled: this.settings.fridayGrooming?.enabled !== false,
            friday_grooming_time: this.settings.fridayGrooming?.time || '10:30',
            friday_grooming_audio: this.settings.fridayGrooming?.audioFile || 'friday_dosari_jumuah',
            friday_grooming_volume_percent: this.settings.fridayGrooming?.volumePercent ?? 90,
            friday_grooming_notification_only: Boolean(this.settings.fridayGrooming?.notificationOnly),
            friday_kahf_read_enabled: this.settings.fridayKahfRead?.enabled !== false,
            friday_kahf_read_time: this.settings.fridayKahfRead?.time || '11:00',
            surah_mulk_enabled: this.settings.surahMulk?.enabled !== false,
            surah_mulk_time: this.settings.surahMulk?.time || '21:00',
            surah_mulk_audio: this.settings.surahMulk?.audioFile || 'surah_mulk_9pm',
            surah_mulk_volume_percent: this.settings.surahMulk?.volumePercent ?? 90,
            surah_mulk_notification_only: Boolean(this.settings.surahMulk?.notificationOnly),
            duha_alert_enabled: this.settings.duhaAlert?.enabled !== false,
            duha_fixed_time: this.settings.duhaAlert?.fixedTime || '10:00',
            duha_minutes_after_sunrise: this.settings.duhaAlert?.minutesAfterSunrise ?? 20,
            duha_alert_audio: this.settings.duhaAlert?.audioFile || 'duha_surah',
            duha_alert_volume_percent: this.settings.duhaAlert?.volumePercent ?? 90,
            duha_alert_notification_only: Boolean(this.settings.duhaAlert?.notificationOnly),
            qiyam_first_third_enabled: Boolean(this.settings.qiyam?.firstThirdEnabled),
            qiyam_first_third_audio: this.settings.qiyam?.firstThirdAudio || 'qiyam_first_third',
            qiyam_first_third_volume_percent: this.settings.qiyam?.firstThirdVolumePercent ?? 85,
            qiyam_first_third_lead_minutes: this.settings.qiyam?.firstThirdLeadMinutes ?? 0,
            qiyam_first_third_notification_only: Boolean(this.settings.qiyam?.firstThirdNotificationOnly),
            qiyam_midnight_enabled: Boolean(this.settings.qiyam?.midnightEnabled),
            qiyam_midnight_audio: this.settings.qiyam?.midnightAudio || 'qiyam_first_third',
            qiyam_midnight_volume_percent: this.settings.qiyam?.midnightVolumePercent ?? 85,
            qiyam_midnight_lead_minutes: this.settings.qiyam?.midnightLeadMinutes ?? 0,
            qiyam_midnight_notification_only: Boolean(this.settings.qiyam?.midnightNotificationOnly),
            qiyam_last_third_enabled: Boolean(this.settings.qiyam?.lastThirdEnabled),
            qiyam_last_third_audio: this.settings.qiyam?.lastThirdAudio || 'qiyam_last_third',
            qiyam_last_third_volume_percent: this.settings.qiyam?.lastThirdVolumePercent ?? 90,
            qiyam_last_third_lead_minutes: this.settings.qiyam?.lastThirdLeadMinutes ?? 0,
            qiyam_last_third_notification_only: Boolean(this.settings.qiyam?.lastThirdNotificationOnly),
            qiyam_auto_play_sound: this.settings.qiyam?.autoPlaySound !== false,
            musaharati_enabled: this.settings.musaharati.enabled,
            musaharati_time: this.settings.musaharati.time || '03:30',
            musaharati_audio: this.settings.musaharati.audioFile || 'musaharati_1',
            volume_key_stops_azan: extRaw.volumeDownStopsAzan !== false,
            respect_silent_dnd: extRaw.respectSilentAndDnd !== false,
            iqama_intervals: resolvedProf?.iqamaIntervals || { fajr: 15, dhuhr: 15, asr: 15, maghrib: 7, isha: 15 },
            prayer_configs: prayerConfigsMap,
          };
          targetBridge.syncNativePrayerConfig(JSON.stringify(configPayload));
        }
      } catch (err) {
        console.warn('AndroidBridge sync error:', err);
      }
    }
  }
}

export const reminderScheduler = new ReminderScheduler();

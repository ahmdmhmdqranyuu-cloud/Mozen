export type StatsPeriod = 'daily' | 'monthly' | 'total';

export interface UserPeriodMetrics {
  tasbihCount: number;
  quranPagesIds: number[];
  quranSurahsIds: number[];
  quranAyahsCount: number;
  hadithReadIds: string[];
  azkarCompletedIds: string[];
  sunanCompletedIds: string[];
  quizParticipations: number;
  quizCorrectQuestionIds: string[];
  quizPoints: number;
  recitationListeningSeconds: number;
  recitationSurahsIds: number[];
  recitationTracksKeys: string[];
  sheikhMemorizedKeys: string[];
  sheikhSessionsCount: number;
  sheikhCorrectWordsCount: number;
}

export interface LastReadQuranRecord {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pageNumber: number;
  updatedAt: string;
}

export interface UserStatsState {
  lastUpdatedIso: string;
  daily: Record<string, UserPeriodMetrics>;
  monthly: Record<string, UserPeriodMetrics>;
  total: UserPeriodMetrics;
  lastReadQuran: LastReadQuranRecord | null;
}

export interface RamadanComputedStats {
  fastedDays: number;
  congregationDays: number;
  taraweehDays: number;
  charityDays: number;
  quranDays: number;
  totalDeedsCompleted: number;
}

const STATS_STORAGE_KEY = 'moazen_real_user_stats_v1';

function createEmptyMetrics(): UserPeriodMetrics {
  return {
    tasbihCount: 0,
    quranPagesIds: [],
    quranSurahsIds: [],
    quranAyahsCount: 0,
    hadithReadIds: [],
    azkarCompletedIds: [],
    sunanCompletedIds: [],
    quizParticipations: 0,
    quizCorrectQuestionIds: [],
    quizPoints: 0,
    recitationListeningSeconds: 0,
    recitationSurahsIds: [],
    recitationTracksKeys: [],
    sheikhMemorizedKeys: [],
    sheikhSessionsCount: 0,
    sheikhCorrectWordsCount: 0,
  };
}

function createInitialStats(): UserStatsState {
  return {
    lastUpdatedIso: new Date().toISOString(),
    daily: {},
    monthly: {},
    total: createEmptyMetrics(),
    lastReadQuran: null,
  };
}

function getDayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function addUnique<T>(arr: T[], value: T): { next: T[]; added: boolean } {
  if (arr.includes(value)) {
    return { next: arr, added: false };
  }
  return { next: [...arr, value], added: true };
}

class UserStatsTracker {
  private stats: UserStatsState = createInitialStats();
  private listeners = new Set<(stats: UserStatsState) => void>();

  constructor() {
    this.load();
  }

  private load(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STATS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.stats = {
          ...createInitialStats(),
          ...parsed,
          total: { ...createEmptyMetrics(), ...(parsed.total || {}) },
          daily: parsed.daily || {},
          monthly: parsed.monthly || {},
        };
      }
    } catch (err) {
      console.warn('Failed to load user stats:', err);
      this.stats = createInitialStats();
    }
  }

  private save(): void {
    if (typeof window === 'undefined') return;
    try {
      this.stats.lastUpdatedIso = new Date().toISOString();
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(this.stats));
      this.notify();
    } catch (err) {
      console.warn('Failed to save user stats:', err);
    }
  }

  private notify(): void {
    const snapshot = this.getStats();
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback: (stats: UserStatsState) => void): () => void {
    this.listeners.add(callback);
    callback(this.getStats());
    return () => {
      this.listeners.delete(callback);
    };
  }

  getStats(): UserStatsState {
    return JSON.parse(JSON.stringify(this.stats));
  }

  getMetricsForPeriod(period: StatsPeriod): UserPeriodMetrics {
    const now = new Date();
    if (period === 'daily') {
      const key = getDayKey(now);
      return this.stats.daily[key]
        ? { ...createEmptyMetrics(), ...this.stats.daily[key] }
        : createEmptyMetrics();
    }
    if (period === 'monthly') {
      const key = getMonthKey(now);
      return this.stats.monthly[key]
        ? { ...createEmptyMetrics(), ...this.stats.monthly[key] }
        : createEmptyMetrics();
    }
    return { ...createEmptyMetrics(), ...this.stats.total };
  }

  private ensureCurrentBuckets() {
    const now = new Date();
    const dayKey = getDayKey(now);
    const monthKey = getMonthKey(now);
    if (!this.stats.daily[dayKey]) {
      this.stats.daily[dayKey] = createEmptyMetrics();
    }
    if (!this.stats.monthly[monthKey]) {
      this.stats.monthly[monthKey] = createEmptyMetrics();
    }
    return {
      dayBucket: this.stats.daily[dayKey],
      monthBucket: this.stats.monthly[monthKey],
      totalBucket: this.stats.total,
    };
  }

  recordTasbih(amount: number = 1): void {
    if (amount <= 0) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.tasbihCount += amount;
    monthBucket.tasbihCount += amount;
    totalBucket.tasbihCount += amount;
    this.save();
  }

  recordQuranPageRead(
    pageNumber: number,
    surahNumbers: number[],
    ayahsCountOnPage: number,
    surahName: string,
    ayahNumber: number = 1
  ): void {
    if (pageNumber < 1 || pageNumber > 604) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();

    this.stats.lastReadQuran = {
      surahNumber: surahNumbers[0] || 1,
      surahName,
      ayahNumber,
      pageNumber,
      updatedAt: new Date().toISOString(),
    };

    const dayPage = addUnique(dayBucket.quranPagesIds, pageNumber);
    if (dayPage.added) {
      dayBucket.quranPagesIds = dayPage.next;
      dayBucket.quranAyahsCount += Math.max(1, ayahsCountOnPage);
    }
    surahNumbers.forEach((sNum) => {
      dayBucket.quranSurahsIds = addUnique(dayBucket.quranSurahsIds, sNum).next;
    });

    const monthPage = addUnique(monthBucket.quranPagesIds, pageNumber);
    if (monthPage.added) {
      monthBucket.quranPagesIds = monthPage.next;
      monthBucket.quranAyahsCount += Math.max(1, ayahsCountOnPage);
    }
    surahNumbers.forEach((sNum) => {
      monthBucket.quranSurahsIds = addUnique(monthBucket.quranSurahsIds, sNum).next;
    });

    const totalPage = addUnique(totalBucket.quranPagesIds, pageNumber);
    if (totalPage.added) {
      totalBucket.quranPagesIds = totalPage.next;
      totalBucket.quranAyahsCount += Math.max(1, ayahsCountOnPage);
    }
    surahNumbers.forEach((sNum) => {
      totalBucket.quranSurahsIds = addUnique(totalBucket.quranSurahsIds, sNum).next;
    });

    this.save();
  }

  recordHadithRead(hadithId: string): void {
    if (!hadithId) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.hadithReadIds = addUnique(dayBucket.hadithReadIds, hadithId).next;
    monthBucket.hadithReadIds = addUnique(monthBucket.hadithReadIds, hadithId).next;
    totalBucket.hadithReadIds = addUnique(totalBucket.hadithReadIds, hadithId).next;
    this.save();
  }

  recordAzkarCompleted(azkarId: string): void {
    if (!azkarId) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.azkarCompletedIds = addUnique(dayBucket.azkarCompletedIds, azkarId).next;
    monthBucket.azkarCompletedIds = addUnique(monthBucket.azkarCompletedIds, azkarId).next;
    totalBucket.azkarCompletedIds = addUnique(totalBucket.azkarCompletedIds, azkarId).next;
    this.save();
  }

  recordSunnahCompleted(sunnahId: string): void {
    if (!sunnahId) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.sunanCompletedIds = addUnique(dayBucket.sunanCompletedIds, sunnahId).next;
    monthBucket.sunanCompletedIds = addUnique(monthBucket.sunanCompletedIds, sunnahId).next;
    totalBucket.sunanCompletedIds = addUnique(totalBucket.sunanCompletedIds, sunnahId).next;
    this.save();
  }

  recordQuizSessionStarted(): void {
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.quizParticipations += 1;
    monthBucket.quizParticipations += 1;
    totalBucket.quizParticipations += 1;
    this.save();
  }

  recordQuizAnswer(questionId: string, isCorrect: boolean): void {
    if (!questionId || !isCorrect) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();

    const d = addUnique(dayBucket.quizCorrectQuestionIds, questionId);
    if (d.added) {
      dayBucket.quizCorrectQuestionIds = d.next;
      dayBucket.quizPoints += 10;
    }

    const m = addUnique(monthBucket.quizCorrectQuestionIds, questionId);
    if (m.added) {
      monthBucket.quizCorrectQuestionIds = m.next;
      monthBucket.quizPoints += 10;
    }

    const t = addUnique(totalBucket.quizCorrectQuestionIds, questionId);
    if (t.added) {
      totalBucket.quizCorrectQuestionIds = t.next;
      totalBucket.quizPoints += 10;
    }

    this.save();
  }

  recordRecitationStarted(reciterId: string, surahNumber: number): void {
    if (!surahNumber) return;
    const trackKey = `${reciterId}_${surahNumber}`;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();

    dayBucket.recitationSurahsIds = addUnique(dayBucket.recitationSurahsIds, surahNumber).next;
    dayBucket.recitationTracksKeys = addUnique(dayBucket.recitationTracksKeys, trackKey).next;

    monthBucket.recitationSurahsIds = addUnique(monthBucket.recitationSurahsIds, surahNumber).next;
    monthBucket.recitationTracksKeys = addUnique(monthBucket.recitationTracksKeys, trackKey).next;

    totalBucket.recitationSurahsIds = addUnique(totalBucket.recitationSurahsIds, surahNumber).next;
    totalBucket.recitationTracksKeys = addUnique(totalBucket.recitationTracksKeys, trackKey).next;

    this.save();
  }

  recordRecitationListeningSeconds(seconds: number): void {
    if (seconds <= 0 || seconds > 30) return;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();
    dayBucket.recitationListeningSeconds += seconds;
    monthBucket.recitationListeningSeconds += seconds;
    totalBucket.recitationListeningSeconds += seconds;
    this.save();
  }

  recordSheikhRecitation(
    surahNumber: number,
    ayahNumber: number,
    correctWords: number,
    isMastered: boolean
  ): void {
    if (!surahNumber || !ayahNumber) return;
    const key = `${surahNumber}:${ayahNumber}`;
    const { dayBucket, monthBucket, totalBucket } = this.ensureCurrentBuckets();

    dayBucket.sheikhSessionsCount = (dayBucket.sheikhSessionsCount || 0) + 1;
    monthBucket.sheikhSessionsCount = (monthBucket.sheikhSessionsCount || 0) + 1;
    totalBucket.sheikhSessionsCount = (totalBucket.sheikhSessionsCount || 0) + 1;

    if (correctWords > 0) {
      dayBucket.sheikhCorrectWordsCount = (dayBucket.sheikhCorrectWordsCount || 0) + correctWords;
      monthBucket.sheikhCorrectWordsCount = (monthBucket.sheikhCorrectWordsCount || 0) + correctWords;
      totalBucket.sheikhCorrectWordsCount = (totalBucket.sheikhCorrectWordsCount || 0) + correctWords;
    }

    if (isMastered) {
      dayBucket.sheikhMemorizedKeys = addUnique(dayBucket.sheikhMemorizedKeys || [], key).next;
      monthBucket.sheikhMemorizedKeys = addUnique(monthBucket.sheikhMemorizedKeys || [], key).next;
      totalBucket.sheikhMemorizedKeys = addUnique(totalBucket.sheikhMemorizedKeys || [], key).next;
    }

    this.save();
  }

  computeRamadanStats(logMap: Record<string, any> = {}): RamadanComputedStats {
    const entries = Object.values(logMap);
    const fastedDays = entries.filter((d) => d?.fasted).length;
    const congregationDays = entries.filter((d) => d?.prayedCongregation).length;
    const taraweehDays = entries.filter((d) => d?.taraweeh).length;
    const charityDays = entries.filter((d) => d?.charity).length;
    const quranDays = entries.filter((d) => d?.quranRead).length;
    return {
      fastedDays,
      congregationDays,
      taraweehDays,
      charityDays,
      quranDays,
      totalDeedsCompleted:
        fastedDays + congregationDays + taraweehDays + charityDays + quranDays,
    };
  }
}

export const userStatsTracker = new UserStatsTracker();

export function formatListeningDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs} ساعة و ${mins} د`;
  if (mins > 0) return `${mins} دقيقة و ${secs} ث`;
  return `${secs} ثانية`;
}

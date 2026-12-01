export type WorshipItemKey =
  | 'five_prayers'
  | 'azkar_sabah_massa'
  | 'quran_reading'
  | 'after_prayer_azkar'
  | 'duha_prayer'
  | 'qiyam_witr'
  | 'charity'
  | 'salawat_prophet';

export interface WorshipDefinition {
  key: WorshipItemKey;
  titleAr: string;
  titleEn: string;
  unitAr: string;
  unitEn: string;
  defaultTarget: number;
  minTarget: number;
  maxTarget: number;
  step: number;
}

export interface WorshipDayProgress {
  counts: Record<WorshipItemKey, number>;
}

export interface WorshipTrackerState {
  targets: Record<WorshipItemKey, number>;
  days: Record<string, WorshipDayProgress>;
  reminderEnabled: boolean;
  reminderTime: string;
  lastReminderDateSent: string | null;
}

export interface WorshipDailySummary {
  completedCount: number;
  totalItems: number;
  percent: number;
}

export interface WorshipWeeklyDayEntry {
  dateKey: string;
  completedCount: number;
  totalItems: number;
  percent: number;
}

const WORSHIP_STORAGE_KEY = 'moazen_worship_tracker_v1';

export const WORSHIP_ITEMS: WorshipDefinition[] = [
  {
    key: 'five_prayers',
    titleAr: 'الصلوات الخمس',
    titleEn: 'Five Daily Prayers',
    unitAr: 'صلاة',
    unitEn: 'prayers',
    defaultTarget: 5,
    minTarget: 1,
    maxTarget: 5,
    step: 1,
  },
  {
    key: 'azkar_sabah_massa',
    titleAr: 'أذكار الصباح والمساء',
    titleEn: 'Morning & Evening Azkar',
    unitAr: 'فترة',
    unitEn: 'sessions',
    defaultTarget: 2,
    minTarget: 1,
    maxTarget: 2,
    step: 1,
  },
  {
    key: 'quran_reading',
    titleAr: 'ورد القرآن الكريم',
    titleEn: 'Daily Quran Wird',
    unitAr: 'صفحة',
    unitEn: 'pages',
    defaultTarget: 4,
    minTarget: 1,
    maxTarget: 60,
    step: 1,
  },
  {
    key: 'after_prayer_azkar',
    titleAr: 'أذكار بعد الصلاة',
    titleEn: 'After-Prayer Azkar',
    unitAr: 'مرة',
    unitEn: 'times',
    defaultTarget: 5,
    minTarget: 1,
    maxTarget: 5,
    step: 1,
  },
  {
    key: 'duha_prayer',
    titleAr: 'صلاة الضحى',
    titleEn: 'Duha Prayer',
    unitAr: 'ورد',
    unitEn: 'done',
    defaultTarget: 1,
    minTarget: 1,
    maxTarget: 1,
    step: 1,
  },
  {
    key: 'qiyam_witr',
    titleAr: 'قيام الليل والوتر',
    titleEn: 'Qiyam & Witr',
    unitAr: 'ورد',
    unitEn: 'done',
    defaultTarget: 1,
    minTarget: 1,
    maxTarget: 1,
    step: 1,
  },
  {
    key: 'charity',
    titleAr: 'صدقة أو إحسان',
    titleEn: 'Charity & Kindness',
    unitAr: 'عمل',
    unitEn: 'act',
    defaultTarget: 1,
    minTarget: 1,
    maxTarget: 10,
    step: 1,
  },
  {
    key: 'salawat_prophet',
    titleAr: 'الصلاة على النبي ﷺ',
    titleEn: 'Salawat upon the Prophet ﷺ',
    unitAr: 'مرة',
    unitEn: 'times',
    defaultTarget: 100,
    minTarget: 10,
    maxTarget: 1000,
    step: 10,
  },
];

function createDefaultTargets(): Record<WorshipItemKey, number> {
  return WORSHIP_ITEMS.reduce((acc, item) => {
    acc[item.key] = item.defaultTarget;
    return acc;
  }, {} as Record<WorshipItemKey, number>);
}

function createEmptyCounts(): Record<WorshipItemKey, number> {
  return WORSHIP_ITEMS.reduce((acc, item) => {
    acc[item.key] = 0;
    return acc;
  }, {} as Record<WorshipItemKey, number>);
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadWorshipTrackerState(): WorshipTrackerState {
  const defaults: WorshipTrackerState = {
    targets: createDefaultTargets(),
    days: {},
    reminderEnabled: false,
    reminderTime: '20:30',
    lastReminderDateSent: null,
  };

  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(WORSHIP_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WorshipTrackerState>;
    const targets = { ...defaults.targets, ...(parsed.targets || {}) };
    return {
      targets,
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      reminderEnabled: Boolean(parsed.reminderEnabled),
      reminderTime: typeof parsed.reminderTime === 'string' && parsed.reminderTime ? parsed.reminderTime : '20:30',
      lastReminderDateSent: parsed.lastReminderDateSent || null,
    };
  } catch {
    return defaults;
  }
}

export function saveWorshipTrackerState(state: WorshipTrackerState): WorshipTrackerState {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WORSHIP_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
  return state;
}

export function getDayProgress(
  state: WorshipTrackerState,
  dateKey: string = getLocalDateKey()
): WorshipDayProgress {
  const existing = state.days?.[dateKey];
  return {
    counts: {
      ...createEmptyCounts(),
      ...(existing?.counts || {}),
    },
  };
}

export function isWorshipItemCompleted(
  state: WorshipTrackerState,
  key: WorshipItemKey,
  dateKey: string = getLocalDateKey()
): boolean {
  const def = WORSHIP_ITEMS.find((i) => i.key === key);
  const target = state.targets?.[key] || def?.defaultTarget || 1;
  const current = getDayProgress(state, dateKey).counts[key] || 0;
  return current >= target;
}

export function toggleWorshipItemComplete(
  state: WorshipTrackerState,
  key: WorshipItemKey,
  dateKey: string = getLocalDateKey()
): WorshipTrackerState {
  const def = WORSHIP_ITEMS.find((i) => i.key === key);
  const target = state.targets?.[key] || def?.defaultTarget || 1;
  const day = getDayProgress(state, dateKey);
  const current = day.counts[key] || 0;
  const nextCount = current >= target ? 0 : target;

  return {
    ...state,
    days: {
      ...(state.days || {}),
      [dateKey]: {
        counts: {
          ...day.counts,
          [key]: nextCount,
        },
      },
    },
  };
}

export function adjustWorshipItemCount(
  state: WorshipTrackerState,
  key: WorshipItemKey,
  delta: number,
  dateKey: string = getLocalDateKey()
): WorshipTrackerState {
  const def = WORSHIP_ITEMS.find((i) => i.key === key);
  const maxAllowed = Math.max(state.targets?.[key] || def?.defaultTarget || 1, def?.maxTarget || 1000);
  const day = getDayProgress(state, dateKey);
  const current = day.counts[key] || 0;
  const nextCount = Math.max(0, Math.min(maxAllowed, current + delta));

  return {
    ...state,
    days: {
      ...(state.days || {}),
      [dateKey]: {
        counts: {
          ...day.counts,
          [key]: nextCount,
        },
      },
    },
  };
}

export function updateWorshipTarget(
  state: WorshipTrackerState,
  key: WorshipItemKey,
  newTarget: number
): WorshipTrackerState {
  const def = WORSHIP_ITEMS.find((i) => i.key === key);
  const minT = def?.minTarget ?? 1;
  const maxT = def?.maxTarget ?? 1000;
  const clamped = Math.max(minT, Math.min(maxT, Math.round(Number(newTarget) || minT)));
  return {
    ...state,
    targets: {
      ...state.targets,
      [key]: clamped,
    },
  };
}

export function computeDailySummary(
  state: WorshipTrackerState,
  dateKey: string = getLocalDateKey()
): WorshipDailySummary {
  const totalItems = WORSHIP_ITEMS.length;
  let completedCount = 0;
  for (const item of WORSHIP_ITEMS) {
    if (isWorshipItemCompleted(state, item.key, dateKey)) {
      completedCount++;
    }
  }
  const percent = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;
  return { completedCount, totalItems, percent };
}

export function getWeeklyWorshipHistory(
  state: WorshipTrackerState,
  refDate: Date = new Date()
): WorshipWeeklyDayEntry[] {
  const history: WorshipWeeklyDayEntry[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(refDate);
    dt.setDate(refDate.getDate() - offset);
    const key = getLocalDateKey(dt);
    const summary = computeDailySummary(state, key);
    history.push({
      dateKey: key,
      completedCount: summary.completedCount,
      totalItems: summary.totalItems,
      percent: summary.percent,
    });
  }
  return history;
}

export function computeWeeklyAveragePercent(
  state: WorshipTrackerState,
  refDate: Date = new Date()
): number {
  const history = getWeeklyWorshipHistory(state, refDate);
  if (history.length === 0) return 0;
  const total = history.reduce((sum, entry) => sum + entry.percent, 0);
  return Math.round(total / history.length);
}

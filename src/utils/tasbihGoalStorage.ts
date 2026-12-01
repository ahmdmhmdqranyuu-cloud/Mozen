export const TASBIH_DAILY_GOAL_STORAGE_KEY = 'moazen_tasbih_daily_goal_v1';
export const DEFAULT_TASBIH_DAILY_GOAL = 100;
export const TASBIH_DAILY_GOAL_PRESETS = [100, 300, 500, 1000] as const;

export interface TasbihGoalState {
  dailyGoal: number;
  goalCelebratedDateKey: string | null;
}

export interface TasbihDailyProgress {
  todayCount: number;
  dailyGoal: number;
  remaining: number;
  percent: number;
  achieved: boolean;
}

export function getTasbihCalendarDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeTasbihDailyGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TASBIH_DAILY_GOAL;
  const rounded = Math.round(value);
  return Math.min(100_000, Math.max(1, rounded));
}

export function loadTasbihGoalState(): TasbihGoalState {
  const fallback: TasbihGoalState = {
    dailyGoal: DEFAULT_TASBIH_DAILY_GOAL,
    goalCelebratedDateKey: null,
  };
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(TASBIH_DAILY_GOAL_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TasbihGoalState>;
    return {
      dailyGoal: sanitizeTasbihDailyGoal(Number(parsed.dailyGoal ?? DEFAULT_TASBIH_DAILY_GOAL)),
      goalCelebratedDateKey:
        typeof parsed.goalCelebratedDateKey === 'string' ? parsed.goalCelebratedDateKey : null,
    };
  } catch {
    return fallback;
  }
}

export function persistTasbihGoalState(next: TasbihGoalState): TasbihGoalState {
  const clean: TasbihGoalState = {
    dailyGoal: sanitizeTasbihDailyGoal(next.dailyGoal),
    goalCelebratedDateKey: next.goalCelebratedDateKey || null,
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(TASBIH_DAILY_GOAL_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function saveTasbihDailyGoal(goal: number): TasbihGoalState {
  const current = loadTasbihGoalState();
  return persistTasbihGoalState({
    ...current,
    dailyGoal: sanitizeTasbihDailyGoal(goal),
  });
}

export function markTasbihDailyGoalCelebrated(
  dateKey: string = getTasbihCalendarDateKey()
): TasbihGoalState {
  const current = loadTasbihGoalState();
  return persistTasbihGoalState({
    ...current,
    goalCelebratedDateKey: dateKey,
  });
}

export function computeTasbihDailyProgress(
  todayCount: number,
  dailyGoal: number
): TasbihDailyProgress {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(todayCount) ? todayCount : 0));
  const safeGoal = sanitizeTasbihDailyGoal(dailyGoal);
  const remaining = Math.max(0, safeGoal - safeCount);
  const percent = Math.min(100, Math.round((safeCount / safeGoal) * 100));
  return {
    todayCount: safeCount,
    dailyGoal: safeGoal,
    remaining,
    percent,
    achieved: safeCount >= safeGoal,
  };
}

export function didCrossTasbihDailyGoal(
  prevTodayCount: number,
  nextTodayCount: number,
  dailyGoal: number,
  celebratedDateKey: string | null,
  todayKey: string = getTasbihCalendarDateKey()
): boolean {
  if (celebratedDateKey === todayKey) return false;
  const safeGoal = sanitizeTasbihDailyGoal(dailyGoal);
  return prevTodayCount < safeGoal && nextTodayCount >= safeGoal;
}

import type {
  AchievementStatus,
  AnalyticsRange,
  Habit,
  HabitFuelState,
} from '../types/habitfuel';
import {
  calculateCurrentStreak,
  calculateLongestStreak,
  getLastNDays,
  shiftIsoDate,
} from './fitnessMath';
import { isHabitScheduledOnDate } from './habitTracker';

export interface DailyActivityPoint {
  dateIso: string;
  label: string;
  completedHabits: number;
  scheduledHabits: number;
  habitPercent: number;
  waterMl: number;
  calories: number;
  proteinG: number;
  workoutCompleted: boolean;
}

export interface ChartBucket {
  key: string;
  label: string;
  tooltip: string;
  habitPercent: number;
  completedHabits: number;
  waterMlAvg: number;
  caloriesAvg: number;
  proteinGAvg: number;
  workouts: number;
  dayCount: number;
}

export interface HabitStreakDetail {
  habitId: string;
  title: string;
  color: string;
  category: Habit['category'];
  currentStreak: number;
  longestStreak: number;
  completedInRange: number;
  scheduledInRange: number;
  completionPercent: number;
}

export interface PeriodAnalyticsSummary {
  range: AnalyticsRange;
  dates: string[];
  dayCount: number;
  totalCompletedHabits: number;
  totalScheduledHabits: number;
  habitCompletionPercent: number;
  totalWaterMl: number;
  avgWaterMl: number;
  hydrationDaysMet: number;
  totalCalories: number;
  avgCalories: number;
  totalProteinG: number;
  avgProteinG: number;
  proteinDaysMet: number;
  workoutsCompleted: number;
  workoutTargetForRange: number;
  workoutConsistencyPercent: number;
  dailyPoints: DailyActivityPoint[];
  chartBuckets: ChartBucket[];
  habitStreaks: HabitStreakDetail[];
  currentStreak: number;
  longestStreak: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a local yyyy-MM-dd string without UTC timezone drift. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Collect every unique recorded local date across habits, meals, water, and workouts. */
export function collectAllRecordedDates(state: HabitFuelState, todayIso: string): string[] {
  const dateSet = new Set<string>([todayIso]);
  for (const [iso, ids] of Object.entries(state.habitLogs)) {
    if (ISO_DATE_RE.test(iso) && ids.length > 0) dateSet.add(iso);
  }
  for (const m of state.meals) {
    if (ISO_DATE_RE.test(m.dateIso)) dateSet.add(m.dateIso);
  }
  for (const w of state.waterLogs) {
    if (ISO_DATE_RE.test(w.dateIso)) dateSet.add(w.dateIso);
  }
  for (const iso of state.completedWorkoutDates) {
    if (ISO_DATE_RE.test(iso)) dateSet.add(iso);
  }
  return Array.from(dateSet).sort();
}

/** Resolve contiguous local ISO dates for 7d, 30d, 90d, or all-time range. */
export function getDatesForRange(
  state: HabitFuelState,
  todayIso: string,
  range: AnalyticsRange,
): string[] {
  if (range === '7d') return getLastNDays(todayIso, 7);
  if (range === '30d') return getLastNDays(todayIso, 30);
  if (range === '90d') return getLastNDays(todayIso, 90);

  const recorded = collectAllRecordedDates(state, todayIso);
  const earliest = recorded[0] ?? todayIso;
  if (earliest >= todayIso) return [todayIso];

  const dates: string[] = [];
  let cursor = earliest;
  let guard = 0;
  while (cursor <= todayIso && guard < 730) {
    dates.push(cursor);
    cursor = shiftIsoDate(cursor, 1);
    guard += 1;
  }
  return dates;
}

/** Calculate current and longest streaks for an individual habit respecting scheduled days. */
export function calculateHabitSpecificStreaks(
  habit: Habit,
  habitLogs: Record<string, string[]>,
  todayIso: string,
  rangeDates: string[],
): HabitStreakDetail {
  const isCompleted = (iso: string) =>
    Array.from(new Set(habitLogs[iso] ?? [])).includes(habit.id);

  // Current streak: walk backward from today (or yesterday if today is still pending)
  let currentStreak = 0;
  let cursor = todayIso;
  if (!isCompleted(cursor)) {
    const yesterday = shiftIsoDate(todayIso, -1);
    if (!isHabitScheduledOnDate(habit, yesterday) || isCompleted(yesterday)) {
      cursor = yesterday;
    } else {
      cursor = '';
    }
  }

  let guard = 0;
  while (cursor && guard < 365) {
    const scheduled = isHabitScheduledOnDate(habit, cursor);
    if (isCompleted(cursor)) {
      currentStreak += 1;
    } else if (scheduled) {
      // Missed a scheduled day -> break streak immediately
      break;
    }
    cursor = shiftIsoDate(cursor, -1);
    guard += 1;
  }

  // Longest streak across all recorded dates (oldest -> newest)
  const allLoggedDates = Object.keys(habitLogs)
    .filter((iso) => ISO_DATE_RE.test(iso) && isCompleted(iso))
    .sort();

  let longestStreak = 0;
  if (allLoggedDates.length > 0) {
    const start = allLoggedDates[0];
    const end = allLoggedDates[allLoggedDates.length - 1] > todayIso
      ? allLoggedDates[allLoggedDates.length - 1]
      : todayIso;
    let running = 0;
    let walk = start;
    let wGuard = 0;
    while (walk <= end && wGuard < 730) {
      if (isCompleted(walk)) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      } else if (isHabitScheduledOnDate(habit, walk) && walk < todayIso) {
        running = 0;
      }
      walk = shiftIsoDate(walk, 1);
      wGuard += 1;
    }
  }

  let completedInRange = 0;
  let scheduledInRange = 0;
  for (const iso of rangeDates) {
    const scheduled = isHabitScheduledOnDate(habit, iso);
    if (scheduled) scheduledInRange += 1;
    if (isCompleted(iso)) completedInRange += 1;
  }

  const completionPercent =
    scheduledInRange > 0
      ? Math.min(100, Math.round((completedInRange / scheduledInRange) * 100))
      : 0;

  return {
    habitId: habit.id,
    title: habit.title,
    color: habit.color,
    category: habit.category,
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    completedInRange,
    scheduledInRange,
    completionPercent,
  };
}

function buildChartBuckets(points: DailyActivityPoint[], range: AnalyticsRange): ChartBucket[] {
  if (range === '7d' || points.length <= 10) {
    return points.map((p) => {
      const dt = parseLocalDate(p.dateIso);
      const shortDay = dt.toLocaleDateString('en-US', { weekday: 'short' });
      return {
        key: p.dateIso,
        label: shortDay,
        tooltip: `${p.dateIso}: ${p.completedHabits}/${p.scheduledHabits} habits, ${p.calories} kcal, ${p.waterMl} ml`,
        habitPercent: p.habitPercent,
        completedHabits: p.completedHabits,
        waterMlAvg: p.waterMl,
        caloriesAvg: p.calories,
        proteinGAvg: p.proteinG,
        workouts: p.workoutCompleted ? 1 : 0,
        dayCount: 1,
      };
    });
  }

  // Group into compact bars (up to ~10 buckets) so charts stay clean on mobile and desktop
  const bucketSize = range === '30d' ? 3 : Math.max(7, Math.ceil(points.length / 10));
  const buckets: ChartBucket[] = [];

  for (let i = 0; i < points.length; i += bucketSize) {
    const slice = points.slice(i, i + bucketSize);
    if (slice.length === 0) continue;
    const firstDt = parseLocalDate(slice[0].dateIso);
    const label = firstDt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const count = slice.length;
    const totalCompleted = slice.reduce((s, p) => s + p.completedHabits, 0);
    const totalScheduled = slice.reduce((s, p) => s + p.scheduledHabits, 0);
    const totalWater = slice.reduce((s, p) => s + p.waterMl, 0);
    const totalCals = slice.reduce((s, p) => s + p.calories, 0);
    const totalProtein = slice.reduce((s, p) => s + p.proteinG, 0);
    const totalWorkouts = slice.reduce((s, p) => s + (p.workoutCompleted ? 1 : 0), 0);

    buckets.push({
      key: `${slice[0].dateIso}_${slice[slice.length - 1].dateIso}`,
      label,
      tooltip: `${slice[0].dateIso} to ${slice[slice.length - 1].dateIso}: ${totalCompleted}/${totalScheduled} habits`,
      habitPercent: totalScheduled > 0 ? Math.min(100, Math.round((totalCompleted / totalScheduled) * 100)) : 0,
      completedHabits: totalCompleted,
      waterMlAvg: Math.round(totalWater / count),
      caloriesAvg: Math.round(totalCals / count),
      proteinGAvg: Math.round((totalProtein / count) * 10) / 10,
      workouts: totalWorkouts,
      dayCount: count,
    });
  }

  return buckets;
}

/**
 * Computes full period analytics using actual stored records.
 * Handles missing days honestly without inflating averages or streaks.
 */
export function computePeriodAnalytics(
  state: HabitFuelState,
  todayIso: string,
  range: AnalyticsRange,
): PeriodAnalyticsSummary {
  const dates = getDatesForRange(state, todayIso, range);
  const workoutSet = new Set(state.completedWorkoutDates);

  // Pre-index meals and water by dateIso for O(N) performance
  const mealsByDate = new Map<string, { calories: number; proteinG: number }>();
  for (const m of state.meals) {
    const prev = mealsByDate.get(m.dateIso) ?? { calories: 0, proteinG: 0 };
    mealsByDate.set(m.dateIso, {
      calories: prev.calories + Math.max(0, m.calories),
      proteinG: Math.round((prev.proteinG + Math.max(0, m.proteinG)) * 10) / 10,
    });
  }

  const waterByDate = new Map<string, number>();
  for (const w of state.waterLogs) {
    waterByDate.set(w.dateIso, (waterByDate.get(w.dateIso) ?? 0) + Math.max(0, w.amountMl));
  }

  let totalCompletedHabits = 0;
  let totalScheduledHabits = 0;
  let totalWaterMl = 0;
  let hydrationDaysMet = 0;
  let totalCalories = 0;
  let totalProteinG = 0;
  let proteinDaysMet = 0;
  let workoutsCompleted = 0;

  const dailyPoints: DailyActivityPoint[] = dates.map((dateIso) => {
    const uniqueLogged = new Set(state.habitLogs[dateIso] ?? []);
    const scheduledHabits = state.habits.filter((h) => isHabitScheduledOnDate(h, dateIso));
    const completedForDay = scheduledHabits.filter((h) => uniqueLogged.has(h.id)).length;
    const habitPercent =
      scheduledHabits.length > 0
        ? Math.round((completedForDay / scheduledHabits.length) * 100)
        : 0;

    const waterMl = waterByDate.get(dateIso) ?? 0;
    const nutrition = mealsByDate.get(dateIso) ?? { calories: 0, proteinG: 0 };
    const workoutCompleted = workoutSet.has(dateIso);

    totalCompletedHabits += completedForDay;
    totalScheduledHabits += scheduledHabits.length;
    totalWaterMl += waterMl;
    if (state.user.waterTargetMl > 0 && waterMl >= state.user.waterTargetMl) {
      hydrationDaysMet += 1;
    }
    totalCalories += nutrition.calories;
    totalProteinG += nutrition.proteinG;
    if (state.user.proteinTargetG > 0 && nutrition.proteinG >= state.user.proteinTargetG * 0.85) {
      proteinDaysMet += 1;
    }
    if (workoutCompleted) workoutsCompleted += 1;

    const dt = parseLocalDate(dateIso);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    return {
      dateIso,
      label,
      completedHabits: completedForDay,
      scheduledHabits: scheduledHabits.length,
      habitPercent,
      waterMl,
      calories: Math.round(nutrition.calories),
      proteinG: Math.round(nutrition.proteinG * 10) / 10,
      workoutCompleted,
    };
  });

  const dayCount = Math.max(1, dates.length);
  const daysWithMeals = dailyPoints.filter((d) => d.calories > 0).length;
  const daysWithWater = dailyPoints.filter((d) => d.waterMl > 0).length;
  const workoutTargetForRange = Math.max(1, Math.round((dates.length / 7) * 3));

  const habitStreaks = state.habits
    .map((habit) => calculateHabitSpecificStreaks(habit, state.habitLogs, todayIso, dates))
    .sort((a, b) => b.currentStreak - a.currentStreak || b.completionPercent - a.completionPercent);

  const currentStreak = calculateCurrentStreak(state.habitLogs, todayIso, 1);
  const longestStreak = calculateLongestStreak(state.habitLogs, 1);

  return {
    range,
    dates,
    dayCount: dates.length,
    totalCompletedHabits,
    totalScheduledHabits,
    habitCompletionPercent:
      totalScheduledHabits > 0
        ? Math.min(100, Math.round((totalCompletedHabits / totalScheduledHabits) * 100))
        : 0,
    totalWaterMl,
    avgWaterMl: daysWithWater > 0 ? Math.round(totalWaterMl / daysWithWater) : 0,
    hydrationDaysMet,
    totalCalories: Math.round(totalCalories),
    avgCalories: daysWithMeals > 0 ? Math.round(totalCalories / daysWithMeals) : 0,
    totalProteinG: Math.round(totalProteinG * 10) / 10,
    avgProteinG: daysWithMeals > 0 ? Math.round((totalProteinG / daysWithMeals) * 10) / 10 : 0,
    proteinDaysMet,
    workoutsCompleted,
    workoutTargetForRange,
    workoutConsistencyPercent: Math.min(
      100,
      Math.round((workoutsCompleted / workoutTargetForRange) * 100),
    ),
    dailyPoints,
    chartBuckets: buildChartBuckets(dailyPoints, range),
    habitStreaks,
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}

/**
 * Evaluates all 8 required HabitFuel achievement badges using actual records.
 * Deduplicates by achievement ID and preserves the first recorded unlock date.
 */
export function evaluateAchievementBadges(
  state: HabitFuelState,
  todayIso: string,
): AchievementStatus[] {
  const persisted = state.unlockedAchievements ?? {};

  // Total unique habit check-ins (deduplicated per date)
  const totalCheckIns = Object.values(state.habitLogs).reduce(
    (sum, ids) => sum + new Set(ids).size,
    0,
  );
  const currentStreak = calculateCurrentStreak(state.habitLogs, todayIso, 1);
  const bestStreak = Math.max(calculateLongestStreak(state.habitLogs, 1), currentStreak);

  // Days reaching 100% of water target
  const waterByDate = new Map<string, number>();
  for (const log of state.waterLogs) {
    waterByDate.set(log.dateIso, (waterByDate.get(log.dateIso) ?? 0) + Math.max(0, log.amountMl));
  }
  const hydrationGoalDays = Array.from(waterByDate.values()).filter(
    (total) => state.user.waterTargetMl > 0 && total >= state.user.waterTargetMl,
  ).length;

  // Unique completed workout dates
  const uniqueWorkouts = new Set(state.completedWorkoutDates).size;

  // Days hitting >= 85% of protein target
  const proteinByDate = new Map<string, number>();
  for (const meal of state.meals) {
    proteinByDate.set(
      meal.dateIso,
      (proteinByDate.get(meal.dateIso) ?? 0) + Math.max(0, meal.proteinG),
    );
  }
  const proteinGoalDays = Array.from(proteinByDate.values()).filter(
    (total) => state.user.proteinTargetG > 0 && total >= state.user.proteinTargetG * 0.85,
  ).length;

  const raw: Array<Omit<AchievementStatus, 'unlocked' | 'unlockedDateIso'> & { met: boolean }> = [
    {
      id: 'ach_first_habit',
      title: 'First Habit',
      description: 'Complete your first daily habit check-in.',
      category: 'Habits',
      current: Math.min(1, totalCheckIns),
      target: 1,
      met: totalCheckIns >= 1,
    },
    {
      id: 'ach_streak_3',
      title: '3-Day Streak',
      description: 'Keep an active habit streak going for 3 consecutive days.',
      category: 'Consistency',
      current: Math.min(3, bestStreak),
      target: 3,
      met: bestStreak >= 3,
    },
    {
      id: 'ach_streak_7',
      title: '7-Day Streak',
      description: 'Complete scheduled habits for 7 straight days.',
      category: 'Consistency',
      current: Math.min(7, bestStreak),
      target: 7,
      met: bestStreak >= 7,
    },
    {
      id: 'ach_streak_14',
      title: '14-Day Streak',
      description: 'Build momentum with a 14-day consecutive habit streak.',
      category: 'Consistency',
      current: Math.min(14, bestStreak),
      target: 14,
      met: bestStreak >= 14,
    },
    {
      id: 'ach_streak_30',
      title: '30-Day Streak',
      description: 'Reach a full 30-day unbroken consistency streak.',
      category: 'Consistency',
      current: Math.min(30, bestStreak),
      target: 30,
      met: bestStreak >= 30,
    },
    {
      id: 'ach_hydration_champion',
      title: 'Hydration Champion',
      description: 'Reach 100% of your daily water goal on 5 different days.',
      category: 'Hydration',
      current: Math.min(5, hydrationGoalDays),
      target: 5,
      met: hydrationGoalDays >= 5,
    },
    {
      id: 'ach_gym_consistency',
      title: 'Gym Consistency',
      description: 'Complete 3 tracked workout sessions.',
      category: 'Workouts',
      current: Math.min(3, uniqueWorkouts),
      target: 3,
      met: uniqueWorkouts >= 3,
    },
    {
      id: 'ach_nutrition_master',
      title: 'Nutrition Master',
      description: 'Hit at least 85% of your daily protein target on 3 days.',
      category: 'Nutrition',
      current: Math.min(3, proteinGoalDays),
      target: 3,
      met: proteinGoalDays >= 3,
    },
  ];

  // Guarantee zero duplicate IDs and preserve earliest unlock date
  const seen = new Set<string>();
  return raw
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .map((item) => {
      const priorDate = persisted[item.id];
      const unlocked = Boolean(priorDate) || item.met;
      return {
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        current: unlocked ? item.target : item.current,
        target: item.target,
        unlocked,
        unlockedDateIso: unlocked ? (priorDate ?? todayIso) : undefined,
      };
    });
}

/**
 * Merges newly unlocked achievement IDs into the persisted map without overwriting
 * existing timestamps or duplicating IDs. Returns null when nothing new was unlocked.
 */
export function mergeUnlockedAchievements(
  existing: Record<string, string> | undefined,
  evaluated: AchievementStatus[],
  todayIso: string,
): Record<string, string> | null {
  const base = existing ?? {};
  let changed = false;
  const next: Record<string, string> = { ...base };

  for (const badge of evaluated) {
    if (badge.unlocked && !next[badge.id]) {
      next[badge.id] = badge.unlockedDateIso ?? todayIso;
      changed = true;
    }
  }

  return changed ? next : null;
}

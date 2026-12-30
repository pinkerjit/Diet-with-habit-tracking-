import type { Habit } from '../types/habitfuel';
import { calculateCurrentStreak } from './fitnessMath';
import { isHabitScheduledOnDate } from './habitTracker';

export const STREAK_MILESTONES = [3, 5, 7, 14, 21, 30, 50, 100] as const;

export type HapticPatternKind =
  | 'tap'
  | 'water'
  | 'habit'
  | 'daily_complete'
  | 'milestone';

const HAPTIC_PATTERNS: Record<HapticPatternKind, number | number[]> = {
  tap: 12,
  water: [12, 28, 20],
  habit: 18,
  daily_complete: [24, 45, 32, 45, 50],
  milestone: [30, 40, 30, 40, 75],
};

export interface HabitCelebrationResult {
  shouldCelebrate: boolean;
  kind: 'daily_complete' | 'milestone' | 'milestone_and_daily' | null;
  streak: number;
  title: string | null;
  subtitle: string | null;
}

export function evaluateHabitCelebration(params: {
  habits: Habit[];
  prevLogs: Record<string, string[]>;
  nextLogs: Record<string, string[]>;
  toggledHabitId: string;
  dateIso: string;
  todayIso: string;
  milestones?: readonly number[];
}): HabitCelebrationResult {
  const {
    habits,
    prevLogs,
    nextLogs,
    toggledHabitId,
    dateIso,
    todayIso,
    milestones = STREAK_MILESTONES,
  } = params;

  const prevDay = Array.from(new Set(prevLogs[dateIso] ?? []));
  const nextDay = Array.from(new Set(nextLogs[dateIso] ?? []));
  const wasCompleted = prevDay.includes(toggledHabitId);
  const isNowCompleted = nextDay.includes(toggledHabitId);

  const prevStreak = calculateCurrentStreak(prevLogs, todayIso, 1);
  const nextStreak = calculateCurrentStreak(nextLogs, todayIso, 1);

  if (wasCompleted || !isNowCompleted) {
    return {
      shouldCelebrate: false,
      kind: null,
      streak: nextStreak,
      title: null,
      subtitle: null,
    };
  }

  const scheduled = habits.filter((h) => isHabitScheduledOnDate(h, dateIso));
  const wasAllDone =
    scheduled.length > 0 && scheduled.every((h) => prevDay.includes(h.id));
  const isNowAllDone =
    scheduled.length > 0 && scheduled.every((h) => nextDay.includes(h.id));
  const completedAllDaily = isNowAllDone && !wasAllDone;

  const hitMilestone =
    dateIso === todayIso &&
    nextStreak > prevStreak &&
    milestones.includes(nextStreak);

  if (hitMilestone && completedAllDaily) {
    return {
      shouldCelebrate: true,
      kind: 'milestone_and_daily',
      streak: nextStreak,
      title: `${nextStreak}-Day Streak & All Habits Done!`,
      subtitle: `Completed all ${scheduled.length} habits today and reached a ${nextStreak}-day streak.`,
    };
  }

  if (hitMilestone) {
    return {
      shouldCelebrate: true,
      kind: 'milestone',
      streak: nextStreak,
      title: `${nextStreak}-Day Streak Milestone!`,
      subtitle: `You reached ${nextStreak} consecutive days of habit momentum.`,
    };
  }

  if (completedAllDaily) {
    return {
      shouldCelebrate: true,
      kind: 'daily_complete',
      streak: nextStreak,
      title: 'All Daily Habits Complete!',
      subtitle: `${scheduled.length}/${scheduled.length} scheduled habits checked off.`,
    };
  }

  return {
    shouldCelebrate: false,
    kind: null,
    streak: nextStreak,
    title: null,
    subtitle: null,
  };
}

export function triggerHapticFeedback(kind: HapticPatternKind): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    return false;
  }
}

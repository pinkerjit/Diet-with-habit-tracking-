import type { Habit } from '../types/habitfuel';
import { formatIsoDate, shiftIsoDate } from './fitnessMath';

export type HabitDayStatus = 'completed' | 'missed' | 'pending' | 'unscheduled';

/** Returns ISO day-of-week: 1 = Monday .. 7 = Sunday */
export function getIsoDayOfWeek(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const jsDay = new Date(y, m - 1, d).getDay(); // 0 = Sun .. 6 = Sat
  return jsDay === 0 ? 7 : jsDay;
}

/** Returns the Monday ISO date for the week containing dateIso. */
export function getMondayOfWeek(dateIso: string): string {
  const dow = getIsoDayOfWeek(dateIso);
  return shiftIsoDate(dateIso, -(dow - 1));
}

/** Returns the 7 ISO dates Monday..Sunday starting from weekStartIso. */
export function getWeekDaysMonToSun(weekStartIso: string): string[] {
  const monday = getMondayOfWeek(weekStartIso);
  return Array.from({ length: 7 }, (_, i) => shiftIsoDate(monday, i));
}

export function isHabitScheduledOnDate(habit: Habit, dateIso: string): boolean {
  if (habit.scheduleType === 'daily') return true;
  if (habit.scheduleType === 'weekly') return true; // Any day counts toward weekly frequency
  const dow = getIsoDayOfWeek(dateIso);
  return habit.selectedDays.includes(dow);
}

export function getHabitStatusForDate(
  habit: Habit,
  dateIso: string,
  habitLogs: Record<string, string[]>,
  todayIso: string,
): HabitDayStatus {
  const completed = (habitLogs[dateIso] ?? []).includes(habit.id);
  if (completed) return 'completed';
  if (!isHabitScheduledOnDate(habit, dateIso)) return 'unscheduled';
  if (dateIso < todayIso) return 'missed';
  return 'pending';
}

/**
 * Adds or removes a habit check-in while guaranteeing zero duplicate IDs
 * for the same habit + date combination (mirrors Room UNIQUE(habitId, dateIso)).
 */
export function toggleHabitCheckInNoDuplicates(
  habitLogs: Record<string, string[]>,
  habitId: string,
  dateIso: string,
): Record<string, string[]> {
  const existing = habitLogs[dateIso] ?? [];
  const unique = Array.from(new Set(existing));
  const next = unique.includes(habitId)
    ? unique.filter((id) => id !== habitId)
    : [...unique, habitId];
  return {
    ...habitLogs,
    [dateIso]: next,
  };
}

export interface WeekDayRingSummary {
  dateIso: string;
  dayShort: string;
  dayNumber: number;
  scheduledCount: number;
  completedCount: number;
  missedCount: number;
  percent: number;
  state: 'complete' | 'partial' | 'missed' | 'upcoming' | 'today';
}

export function computeWeeklyStreakRings(
  habits: Habit[],
  habitLogs: Record<string, string[]>,
  weekStartIso: string,
  todayIso: string,
): {
  days: WeekDayRingSummary[];
  completedDays: number;
  missedDays: number;
  weekLabel: string;
} {
  const dates = getWeekDaysMonToSun(weekStartIso);
  let completedDays = 0;
  let missedDays = 0;

  const days: WeekDayRingSummary[] = dates.map((dateIso) => {
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const scheduledHabits = habits.filter((h) => isHabitScheduledOnDate(h, dateIso));
    const logged = Array.from(new Set(habitLogs[dateIso] ?? []));
    const completedCount = scheduledHabits.filter((h) => logged.includes(h.id)).length;
    const scheduledCount = scheduledHabits.length;
    const percent = scheduledCount > 0 ? Math.round((completedCount / scheduledCount) * 100) : 0;
    const missedCount =
      dateIso < todayIso ? Math.max(0, scheduledCount - completedCount) : 0;

    let state: WeekDayRingSummary['state'] = 'upcoming';
    if (dateIso === todayIso) {
      state = 'today';
      if (scheduledCount > 0 && completedCount === scheduledCount) completedDays += 1;
    } else if (dateIso < todayIso) {
      if (scheduledCount > 0 && completedCount === scheduledCount) {
        state = 'complete';
        completedDays += 1;
      } else if (completedCount > 0) {
        state = 'partial';
        completedDays += 1;
      } else {
        state = 'missed';
        missedDays += 1;
      }
    }

    return {
      dateIso,
      dayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: dt.getDate(),
      scheduledCount,
      completedCount,
      missedCount,
      percent,
      state,
    };
  });

  const first = new Date(`${dates[0]}T00:00:00`);
  const last = new Date(`${dates[6]}T00:00:00`);
  const fmt = (dt: Date) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return {
    days,
    completedDays,
    missedDays,
    weekLabel: `${fmt(first)} – ${fmt(last)}`,
  };
}

export function formatSelectedDaysSummary(scheduleType: Habit['scheduleType'], days: number[], targetPerWeek: number): string {
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  if (scheduleType === 'daily') return 'Every day';
  if (scheduleType === 'weekly') return `${targetPerWeek}x per week`;
  if (days.length === 0) return 'Custom';
  return [...days].sort((a, b) => a - b).map((d) => names[d - 1]).join(', ');
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

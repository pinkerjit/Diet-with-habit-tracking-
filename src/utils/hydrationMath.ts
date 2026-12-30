import type { WaterLog } from '../types/habitfuel';
import { getLastNDays } from './fitnessMath';

export const DEFAULT_QUICK_WATER_OPTIONS = [
  { ml: 100, label: 'Sip' },
  { ml: 150, label: 'Small cup' },
  { ml: 250, label: 'Glass' },
  { ml: 350, label: 'Mug' },
  { ml: 500, label: 'Bottle' },
] as const;

export function formatMlAndLiters(ml: number): string {
  const safe = Math.max(0, Math.round(ml));
  const liters = (safe / 1000).toFixed(safe % 1000 === 0 ? 1 : 2);
  return `${safe.toLocaleString()} ml (${liters} L)`;
}

export function formatLitersShort(ml: number): string {
  const safe = Math.max(0, Math.round(ml));
  return `${(safe / 1000).toFixed(2)} L`;
}

export interface HydrationDaySummary {
  dateIso: string;
  totalMl: number;
  checkIns: number;
  percent: number;
  goalMet: boolean;
}

export function summarizeHydrationForDate(
  logs: WaterLog[],
  dateIso: string,
  targetMl: number,
): HydrationDaySummary {
  const dayLogs = logs.filter((w) => w.dateIso === dateIso);
  const totalMl = dayLogs.reduce((sum, w) => sum + Math.max(0, Math.round(w.amountMl)), 0);
  const safeTarget = Math.max(1, targetMl);
  const percent = Math.min(100, Math.round((totalMl / safeTarget) * 100));
  return {
    dateIso,
    totalMl,
    checkIns: dayLogs.length,
    percent,
    goalMet: totalMl >= safeTarget,
  };
}

export interface WeeklyHydrationAnalytics {
  days: Array<HydrationDaySummary & { label: string; isToday: boolean }>;
  averageMl: number;
  totalWeekMl: number;
  peakMl: number;
  goalMetDays: number;
}

export function computeWeeklyHydrationAnalytics(
  logs: WaterLog[],
  todayIso: string,
  targetMl: number,
): WeeklyHydrationAnalytics {
  const dates = getLastNDays(todayIso, 7);
  const days = dates.map((iso) => {
    const summary = summarizeHydrationForDate(logs, iso, targetMl);
    const label = new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
    return {
      ...summary,
      label,
      isToday: iso === todayIso,
    };
  });

  const totalWeekMl = days.reduce((s, d) => s + d.totalMl, 0);
  const averageMl = Math.round(totalWeekMl / 7);
  const peakMl = Math.max(0, ...days.map((d) => d.totalMl));
  const goalMetDays = days.filter((d) => d.goalMet).length;

  return { days, averageMl, totalWeekMl, peakMl, goalMetDays };
}

export function findLastWaterLogForDate(logs: WaterLog[], dateIso: string): WaterLog | null {
  const matches = logs.filter((w) => w.dateIso === dateIso);
  if (matches.length === 0) return null;
  // Store prepends new entries at index 0, so index 0 is the most recent transaction
  return matches[0];
}

export function parseCustomWaterInput(
  rawValue: string,
  unit: 'ml' | 'l',
): { valid: boolean; amountMl?: number; error?: string } {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { valid: false, error: 'Please enter a valid positive water amount.' };
  }
  const ml = unit === 'l' ? Math.round(parsed * 1000) : Math.round(parsed);
  if (ml < 25 || ml > 5000) {
    return { valid: false, error: 'Enter an amount between 25 ml (0.025 L) and 5,000 ml (5.0 L).' };
  }
  return { valid: true, amountMl: ml };
}

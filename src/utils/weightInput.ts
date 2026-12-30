import type { WeightUnit } from '../types/habitfuel';

const KG_TO_LB = 2.2046226218;

/** Format a weight stored in kg as an editable string in the active unit. */
export function formatWeightInputValue(weightKg: number, unit: WeightUnit): string {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return '';
  if (unit === 'lb') {
    return String(Math.round(weightKg * KG_TO_LB * 10) / 10);
  }
  return String(Math.round(weightKg * 10) / 10);
}

/**
 * Parse a user-entered weight string (in kg or lb) into kg.
 * Returns null when empty or non-numeric so typing/clearing never snaps back mid-keystroke.
 */
export function parseWeightInputToKg(
  raw: string,
  unit: WeightUnit,
  options?: { minKg?: number; maxKg?: number },
): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const kg = unit === 'lb' ? parsed / KG_TO_LB : parsed;
  const rounded = Math.round(kg * 10) / 10;
  const minKg = options?.minKg ?? 0;
  const maxKg = options?.maxKg ?? 500;
  return Math.max(minKg, Math.min(maxKg, rounded));
}

/** Parse a workout exercise weight string (allows 0 for Bodyweight). */
export function parseExerciseWeightToKg(raw: string, unit: WeightUnit): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  const kg = unit === 'lb' ? parsed / KG_TO_LB : parsed;
  return Math.max(0, Math.min(500, Math.round(kg * 10) / 10));
}

/** Format workout exercise weight for editable input (0 becomes "0"). */
export function formatExerciseWeightInput(weightKg: number, unit: WeightUnit): string {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return '0';
  return formatWeightInputValue(weightKg, unit);
}

/** Sanitize outgoing numeric fields so Firestore UserAccount mutations respect blueprint bounds. */
export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

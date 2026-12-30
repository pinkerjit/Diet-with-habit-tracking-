import assert from 'node:assert/strict';
import test from 'node:test';
import type { MealEntry, MealPlanTemplate, WorkoutRoutine } from '../types/habitfuel.ts';
import {
  buildInitialMarketList,
  estimateBurnedCalories,
  getCalendarWeekDays,
  groupMealsForSchedule,
  normalizeScannedMealResult,
  shiftIsoDate,
} from './mealScannerUtils.ts';

test('normalizeScannedMealResult clamps coordinates and rounds nutrition figures', () => {
  const result = normalizeScannedMealResult({
    mealName: '  Berry Protein Oats  ',
    servingLabel: '',
    totalKcal: 342.7,
    proteinG: 24.44,
    carbsG: -5,
    fatsG: 9.16,
    fiberG: 6.24,
    ingredients: [
      { name: 'Oats', portion: '60g', calories: 210.4, xPct: 3, yPct: 99 },
      { name: 'Banana', portion: '1 pc', calories: 95, xPct: 50, yPct: 45 },
    ],
    allergenWarnings: ['Milk'],
  });

  assert.equal(result.mealName, 'Berry Protein Oats');
  assert.equal(result.servingLabel, '1 serving');
  assert.equal(result.totalKcal, 343);
  assert.equal(result.proteinG, 24.4);
  assert.equal(result.carbsG, 0);
  assert.equal(result.fatsG, 9.2);
  assert.equal(result.ingredients[0]?.xPct, 16);
  assert.equal(result.ingredients[0]?.yPct, 78);
});

test('estimateBurnedCalories scales with completed sets and finished session bonus', () => {
  const workouts: WorkoutRoutine[] = [
    {
      id: 'w1',
      name: 'Push Day',
      focusArea: 'Chest',
      estimatedMinutes: 45,
      scheduledDay: 'Monday',
      exercises: [
        {
          id: 'e1',
          name: 'Bench Press',
          targetSets: 4,
          targetReps: '8',
          restSeconds: 90,
          weightKg: 70,
          completedSets: 4,
        },
      ],
    },
  ];
  const base = estimateBurnedCalories(workouts, [], '2026-12-29', 70);
  const withCompletion = estimateBurnedCalories(workouts, ['2026-12-29'], '2026-12-29', 70);
  assert.equal(base, 72);
  assert.equal(withCompletion, 312);
});

test('getCalendarWeekDays returns 7 Sunday-to-Saturday days centered on anchor date', () => {
  const week = getCalendarWeekDays('2026-12-29'); // Tuesday
  assert.equal(week.length, 7);
  assert.equal(week[0]?.weekdayShort, 'Sun');
  assert.equal(week[0]?.iso, '2026-12-27');
  assert.equal(week[2]?.iso, '2026-12-29');
  assert.equal(week[6]?.iso, '2027-01-02');
  assert.equal(shiftIsoDate('2026-12-29', -7), '2026-12-22');
});

test('groupMealsForSchedule computes per-slot calories and budget targets for a chosen date', () => {
  const meals: MealEntry[] = [
    {
      id: 'm1',
      dateIso: '2026-12-29',
      mealType: 'Breakfast',
      name: 'Avocado Toast',
      servingLabel: '2 slices',
      calories: 240,
      proteinG: 10,
      carbsG: 26,
      fatsG: 11,
      loggedAt: '08:00',
    },
    {
      id: 'm2',
      dateIso: '2026-12-28',
      mealType: 'Breakfast',
      name: 'Yesterday Oats',
      servingLabel: '1 bowl',
      calories: 320,
      proteinG: 20,
      carbsG: 42,
      fatsG: 8,
      loggedAt: '08:00',
    },
  ];
  const slots = groupMealsForSchedule(meals, '2026-12-29', 2000);
  const breakfast = slots.find((s) => s.slot === 'Breakfast');
  assert.ok(breakfast);
  assert.equal(breakfast.consumedKcal, 240);
  assert.equal(breakfast.targetKcal, 500);
  assert.equal(breakfast.items.length, 1);
});

test('buildInitialMarketList deduplicates ingredients across recipes and meal plans', () => {
  const plans: MealPlanTemplate[] = [
    {
      id: 'p1',
      dayOfWeek: 'Every day',
      mealType: 'Dinner',
      title: 'Turkey Rice Bowl',
      servingLabel: '1 bowl',
      calories: 500,
      proteinG: 40,
      carbsG: 50,
      fatsG: 12,
      prepMinutes: 15,
    },
  ];
  const list = buildInitialMarketList(plans);
  assert.ok(list.length >= 10);
  const names = list.map((i) => i.name.toLowerCase());
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.some((n) => n.includes('turkey rice bowl')));
});

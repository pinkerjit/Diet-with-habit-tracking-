import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCurrentStreak,
  calculateDailyTargets,
  calculateHabitProgress,
  calculateLongestStreak,
  calculateMacroTotals,
  formatVolume,
  getMonthCalendarCells,
  validateHabitInput,
  validateMealInput,
} from './fitnessMath';

test('calculateDailyTargets adjusts calories and protein for muscle gain vs fat loss', () => {
  const bulk = calculateDailyTargets({
    weightKg: 75,
    heightCm: 178,
    age: 28,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'muscle_gain',
  });
  const cut = calculateDailyTargets({
    weightKg: 75,
    heightCm: 178,
    age: 28,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'fat_loss',
  });

  assert.ok(bulk.dailyCalorieTarget > cut.dailyCalorieTarget);
  assert.ok(cut.proteinTargetG >= 150);
  assert.ok(bulk.waterTargetMl >= 2500);
});

test('calculateMacroTotals sums meal entries safely', () => {
  const totals = calculateMacroTotals([
    {
      id: '1',
      dateIso: '2026-12-29',
      mealType: 'Breakfast',
      name: 'Oats',
      servingLabel: '1 bowl',
      calories: 420,
      proteinG: 28.4,
      carbsG: 54.2,
      fatsG: 10.1,
      loggedAt: '08:00',
    },
    {
      id: '2',
      dateIso: '2026-12-29',
      mealType: 'Lunch',
      name: 'Chicken Bowl',
      servingLabel: '1 plate',
      calories: 580,
      proteinG: 48.6,
      carbsG: 52.8,
      fatsG: 16.4,
      loggedAt: '13:00',
    },
  ]);

  assert.equal(totals.calories, 1000);
  assert.equal(totals.proteinG, 77);
  assert.equal(totals.carbsG, 107);
  assert.equal(totals.fatsG, 26.5);
});

test('calculateHabitProgress clamps and handles zero habits', () => {
  assert.deepEqual(calculateHabitProgress(0, 0), { percent: 0, completed: 0, total: 0 });
  assert.deepEqual(calculateHabitProgress(5, 3), { percent: 60, completed: 3, total: 5 });
  assert.deepEqual(calculateHabitProgress(4, 9), { percent: 100, completed: 4, total: 4 });
});

test('calculateCurrentStreak counts consecutive days including yesterday grace', () => {
  const logs = {
    '2026-12-26': ['h1'],
    '2026-12-27': ['h1', 'h2'],
    '2026-12-28': ['h1'],
  };
  assert.equal(calculateCurrentStreak(logs, '2026-12-29', 1), 3);
  assert.equal(
    calculateCurrentStreak({ ...logs, '2026-12-29': ['h1'] }, '2026-12-29', 1),
    4,
  );
  assert.equal(calculateCurrentStreak({ '2026-12-20': ['h1'] }, '2026-12-29', 1), 0);
});

test('calculateLongestStreak finds maximum contiguous run', () => {
  const logs = {
    '2026-12-01': ['h1'],
    '2026-12-02': ['h1'],
    '2026-12-05': ['h1'],
    '2026-12-06': ['h1'],
    '2026-12-07': ['h1'],
    '2026-12-08': ['h1'],
  };
  assert.equal(calculateLongestStreak(logs, 1), 4);
});

test('validateMealInput rejects empty name and invalid calories or negative macros', () => {
  assert.equal(
    validateMealInput({
      name: '   ',
      mealType: 'Breakfast',
      calories: 300,
      proteinG: 20,
      carbsG: 30,
      fatsG: 10,
    }).valid,
    false,
  );
  assert.equal(
    validateMealInput({
      name: 'Shake',
      mealType: 'Morning snack',
      calories: 0,
      proteinG: 25,
      carbsG: 10,
      fatsG: 2,
    }).valid,
    false,
  );
  assert.equal(
    validateMealInput({
      name: 'Shake',
      mealType: 'Morning snack',
      calories: 250,
      proteinG: -5,
      carbsG: 10,
      fatsG: 2,
    }).valid,
    false,
  );
  assert.equal(
    validateMealInput({
      name: 'Greek Yogurt',
      mealType: 'Breakfast',
      calories: 220,
      proteinG: 20,
      carbsG: 18,
      fatsG: 5,
    }).valid,
    true,
  );
});

test('validateHabitInput enforces title and frequency bounds', () => {
  assert.equal(validateHabitInput({ title: '', targetPerWeek: 5 }).valid, false);
  assert.equal(validateHabitInput({ title: 'Run', targetPerWeek: 8 }).valid, false);
  assert.equal(validateHabitInput({ title: 'Stretch', targetPerWeek: 5 }).valid, true);
});

test('getMonthCalendarCells aligns December 2026 with Monday-first grid', () => {
  const cells = getMonthCalendarCells(2026, 11); // December 2026 starts on Tuesday
  assert.equal(cells[0], null);
  assert.equal(cells[1], '2026-12-01');
  assert.equal(cells[cells.length - 1], '2026-12-31');
});

test('formatVolume converts ml and liters accurately', () => {
  assert.equal(formatVolume(750, 'metric'), '750 ml');
  assert.equal(formatVolume(2500, 'metric'), '2.50 L');
  assert.equal(formatVolume(3000, 'metric'), '3.0 L');
  assert.equal(formatVolume(500, 'imperial'), '17 fl oz');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeedState } from '../data/seedData';
import {
  calculateHabitSpecificStreaks,
  computePeriodAnalytics,
  evaluateAchievementBadges,
  getDatesForRange,
  mergeUnlockedAchievements,
} from './analyticsEngine';
import { shiftIsoDate } from './fitnessMath';

test('getDatesForRange returns exact lengths for 7d, 30d, 90d, and spans recorded dates for all', () => {
  const today = '2026-12-29';
  const state = buildSeedState(today);

  assert.equal(getDatesForRange(state, today, '7d').length, 7);
  assert.equal(getDatesForRange(state, today, '30d').length, 30);
  assert.equal(getDatesForRange(state, today, '90d').length, 90);
  assert.equal(getDatesForRange(state, today, '7d').at(-1), today);

  const allDates = getDatesForRange(state, today, 'all');
  assert.ok(allDates.length >= 7);
  assert.equal(allDates.at(-1), today);
});

test('computePeriodAnalytics computes real aggregates without inflating zero-data days', () => {
  const today = '2026-12-29';
  const state = buildSeedState(today);
  state.habitLogs = {
    [today]: ['h1', 'h1', 'h2'], // duplicate h1 must count only once
    [shiftIsoDate(today, -1)]: ['h1'],
  };
  state.meals = [
    {
      id: 'm1',
      dateIso: today,
      mealType: 'Lunch',
      name: 'Chicken Bowl',
      servingLabel: '1 bowl',
      calories: 650,
      proteinG: 50,
      carbsG: 60,
      fatsG: 18,
      loggedAt: '12:30',
    },
  ];
  state.waterLogs = [
    { id: 'w1', dateIso: today, amountMl: 1500, label: 'Bottle', loggedAt: '09:00' },
  ];
  state.completedWorkoutDates = [today, shiftIsoDate(today, -2)];

  const summary = computePeriodAnalytics(state, today, '7d');
  assert.equal(summary.totalCompletedHabits, 3);
  assert.equal(summary.totalCalories, 650);
  assert.equal(summary.avgCalories, 650); // average over logged days, not diluted by empty days
  assert.equal(summary.totalWaterMl, 1500);
  assert.equal(summary.workoutsCompleted, 2);
  assert.equal(summary.currentStreak, 2);
});

test('calculateHabitSpecificStreaks breaks streak cleanly when a scheduled day is missed', () => {
  const today = '2026-12-29';
  const state = buildSeedState(today);
  const dailyHabit = { ...state.habits[0], scheduleType: 'daily' as const, selectedDays: [1, 2, 3, 4, 5, 6, 7] };

  const logs = {
    [today]: [dailyHabit.id],
    [shiftIsoDate(today, -1)]: [dailyHabit.id],
    // -2 missed!
    [shiftIsoDate(today, -3)]: [dailyHabit.id],
    [shiftIsoDate(today, -4)]: [dailyHabit.id],
    [shiftIsoDate(today, -5)]: [dailyHabit.id],
  };

  const detail = calculateHabitSpecificStreaks(dailyHabit, logs, today, getDatesForRange(state, today, '7d'));
  assert.equal(detail.currentStreak, 2);
  assert.equal(detail.longestStreak, 3);
  assert.equal(detail.completedInRange, 5);
  assert.equal(detail.scheduledInRange, 7);
});

test('evaluateAchievementBadges returns all 8 requested badges with zero duplicates', () => {
  const today = '2026-12-29';
  const state = buildSeedState(today);
  const badges = evaluateAchievementBadges(state, today);

  const expectedTitles = [
    'First Habit',
    '3-Day Streak',
    '7-Day Streak',
    '14-Day Streak',
    '30-Day Streak',
    'Hydration Champion',
    'Gym Consistency',
    'Nutrition Master',
  ];

  assert.equal(badges.length, 8);
  assert.equal(new Set(badges.map((b) => b.id)).size, 8);
  assert.deepEqual(badges.map((b) => b.title), expectedTitles);
});

test('mergeUnlockedAchievements prevents duplicate awards and preserves earliest unlock date', () => {
  const today = '2026-12-29';
  const priorDate = '2026-12-20';
  const existing = { ach_first_habit: priorDate };

  const state = buildSeedState(today);
  state.unlockedAchievements = existing;
  const badges = evaluateAchievementBadges(state, today);

  const firstHabit = badges.find((b) => b.id === 'ach_first_habit');
  assert.equal(firstHabit?.unlocked, true);
  assert.equal(firstHabit?.unlockedDateIso, priorDate);

  const merged = mergeUnlockedAchievements(existing, badges, today);
  if (merged) {
    assert.equal(merged.ach_first_habit, priorDate);
    assert.equal(mergeUnlockedAchievements(merged, badges, '2026-12-30'), null);
  }
});

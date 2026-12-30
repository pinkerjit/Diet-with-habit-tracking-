import test from 'node:test';
import assert from 'node:assert/strict';
import type { Habit } from '../types/habitfuel';
import {
  computeWeeklyStreakRings,
  getHabitStatusForDate,
  getIsoDayOfWeek,
  getMondayOfWeek,
  getWeekDaysMonToSun,
  isHabitScheduledOnDate,
  toggleHabitCheckInNoDuplicates,
} from './habitTracker';

const SAMPLE_HABITS: Habit[] = [
  {
    id: 'h1',
    title: 'Drink water',
    category: 'Hydration',
    icon: 'droplets',
    color: '#06B6D4',
    scheduleType: 'daily',
    selectedDays: [1, 2, 3, 4, 5, 6, 7],
    targetLabel: '2.8 L',
    targetPerWeek: 7,
    reminderTime: '07:00',
    createdAt: '2026-12-01',
  },
  {
    id: 'h2',
    title: 'Go to gym',
    category: 'Fitness',
    icon: 'dumbbell',
    color: '#8B5CF6',
    scheduleType: 'selected_days',
    selectedDays: [1, 3, 5], // Mon, Wed, Fri
    targetLabel: '45 min',
    targetPerWeek: 3,
    reminderTime: '17:30',
    createdAt: '2026-12-01',
  },
];

test('getMondayOfWeek and getWeekDaysMonToSun align week to Monday through Sunday', () => {
  // 2026-12-29 is Tuesday
  assert.equal(getIsoDayOfWeek('2026-12-29'), 2);
  assert.equal(getMondayOfWeek('2026-12-29'), '2026-12-28');
  const days = getWeekDaysMonToSun('2026-12-29');
  assert.equal(days.length, 7);
  assert.equal(days[0], '2026-12-28'); // Monday
  assert.equal(days[6], '2027-01-03'); // Sunday
});

test('isHabitScheduledOnDate respects daily and selected_days schedules', () => {
  assert.equal(isHabitScheduledOnDate(SAMPLE_HABITS[0], '2026-12-29'), true);
  assert.equal(isHabitScheduledOnDate(SAMPLE_HABITS[1], '2026-12-28'), true); // Monday
  assert.equal(isHabitScheduledOnDate(SAMPLE_HABITS[1], '2026-12-29'), false); // Tuesday
});

test('getHabitStatusForDate marks past incomplete scheduled habits as missed', () => {
  const logs = { '2026-12-28': ['h1'] };
  assert.equal(getHabitStatusForDate(SAMPLE_HABITS[0], '2026-12-28', logs, '2026-12-29'), 'completed');
  assert.equal(getHabitStatusForDate(SAMPLE_HABITS[1], '2026-12-28', logs, '2026-12-29'), 'missed');
  assert.equal(getHabitStatusForDate(SAMPLE_HABITS[1], '2026-12-29', logs, '2026-12-29'), 'unscheduled');
  assert.equal(getHabitStatusForDate(SAMPLE_HABITS[0], '2026-12-29', logs, '2026-12-29'), 'pending');
});

test('toggleHabitCheckInNoDuplicates strips duplicates and toggles cleanly', () => {
  const initial = { '2026-12-29': ['h1', 'h1'] };
  const added = toggleHabitCheckInNoDuplicates(initial, 'h2', '2026-12-29');
  assert.deepEqual(added['2026-12-29'], ['h1', 'h2']);
  const removed = toggleHabitCheckInNoDuplicates(added, 'h1', '2026-12-29');
  assert.deepEqual(removed['2026-12-29'], ['h2']);
});

test('computeWeeklyStreakRings tracks completed, missed, and today accurately', () => {
  const logs = {
    '2026-12-21': ['h1', 'h2'], // Mon complete
    '2026-12-22': [],           // Tue missed
    '2026-12-23': ['h1'],       // Wed partial
  };
  const summary = computeWeeklyStreakRings(SAMPLE_HABITS, logs, '2026-12-21', '2026-12-24');
  assert.equal(summary.days[0].state, 'complete');
  assert.equal(summary.days[1].state, 'missed');
  assert.equal(summary.days[2].state, 'partial');
  assert.equal(summary.days[3].state, 'today');
  assert.equal(summary.completedDays, 2);
  assert.equal(summary.missedDays, 1);
});

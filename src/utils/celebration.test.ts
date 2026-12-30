import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Habit } from '../types/habitfuel';
import { evaluateHabitCelebration, triggerHapticFeedback } from './celebration';

const SAMPLE_HABITS: Habit[] = [
  {
    id: 'h1',
    title: 'Hydrate',
    category: 'Hydration',
    icon: 'droplets',
    color: '#06B6D4',
    scheduleType: 'daily',
    selectedDays: [1, 2, 3, 4, 5, 6, 7],
    targetLabel: '1 glass',
    targetPerWeek: 7,
    reminderTime: '07:30',
    createdAt: '2026-01-01',
  },
  {
    id: 'h2',
    title: 'Workout',
    category: 'Fitness',
    icon: 'dumbbell',
    color: '#8B5CF6',
    scheduleType: 'daily',
    selectedDays: [1, 2, 3, 4, 5, 6, 7],
    targetLabel: '45 min',
    targetPerWeek: 7,
    reminderTime: '17:00',
    createdAt: '2026-01-01',
  },
];

describe('evaluateHabitCelebration', () => {
  it('triggers daily_complete celebration when the final scheduled habit is checked off', () => {
    const todayIso = '2026-05-10';
    const prevLogs = { [todayIso]: ['h1'] };
    const nextLogs = { [todayIso]: ['h1', 'h2'] };

    const res = evaluateHabitCelebration({
      habits: SAMPLE_HABITS,
      prevLogs,
      nextLogs,
      toggledHabitId: 'h2',
      dateIso: todayIso,
      todayIso,
    });

    assert.equal(res.shouldCelebrate, true);
    assert.equal(res.kind, 'daily_complete');
    assert.match(res.title ?? '', /All Daily Habits Complete/i);
  });

  it('triggers streak milestone when completing a habit pushes streak to 3 days', () => {
    const todayIso = '2026-05-10';
    const prevLogs = {
      '2026-05-08': ['h1'],
      '2026-05-09': ['h1'],
      '2026-05-10': [],
    };
    const nextLogs = {
      '2026-05-08': ['h1'],
      '2026-05-09': ['h1'],
      '2026-05-10': ['h1'],
    };

    const res = evaluateHabitCelebration({
      habits: SAMPLE_HABITS,
      prevLogs,
      nextLogs,
      toggledHabitId: 'h1',
      dateIso: todayIso,
      todayIso,
    });

    assert.equal(res.shouldCelebrate, true);
    assert.equal(res.kind, 'milestone');
    assert.equal(res.streak, 3);
    assert.match(res.title ?? '', /3-Day Streak Milestone/i);
  });

  it('combines milestone and daily_complete when hitting both on the same tap', () => {
    const todayIso = '2026-05-10';
    const singleHabit = [SAMPLE_HABITS[0]];
    const prevLogs = {
      '2026-05-04': ['h1'],
      '2026-05-05': ['h1'],
      '2026-05-06': ['h1'],
      '2026-05-07': ['h1'],
      '2026-05-08': ['h1'],
      '2026-05-09': ['h1'],
    };
    const nextLogs = {
      ...prevLogs,
      '2026-05-10': ['h1'],
    };

    const res = evaluateHabitCelebration({
      habits: singleHabit,
      prevLogs,
      nextLogs,
      toggledHabitId: 'h1',
      dateIso: todayIso,
      todayIso,
    });

    assert.equal(res.shouldCelebrate, true);
    assert.equal(res.kind, 'milestone_and_daily');
    assert.equal(res.streak, 7);
  });

  it('never celebrates when unchecking a completed habit', () => {
    const todayIso = '2026-05-10';
    const res = evaluateHabitCelebration({
      habits: SAMPLE_HABITS,
      prevLogs: { [todayIso]: ['h1', 'h2'] },
      nextLogs: { [todayIso]: ['h1'] },
      toggledHabitId: 'h2',
      dateIso: todayIso,
      todayIso,
    });

    assert.equal(res.shouldCelebrate, false);
    assert.equal(res.kind, null);
  });

  it('returns false cleanly for haptics in non-browser environment', () => {
    assert.equal(triggerHapticFeedback('milestone'), false);
  });
});

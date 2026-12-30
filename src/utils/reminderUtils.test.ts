import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeduplicationKey,
  buildExampleDailySchedule,
  computeSnoozeUntilIso,
  REMINDER_TYPE_META,
  shouldTriggerReminder,
  sortRemindersChronologically,
  validateReminderForm,
} from './reminderUtils';

test('supports all 10 requested reminder types', () => {
  const types = REMINDER_TYPE_META.map((t) => t.type);
  assert.equal(types.length, 10);
  for (const required of [
    'wake_up',
    'habit',
    'breakfast',
    'lunch',
    'dinner',
    'pre_workout',
    'post_workout',
    'water',
    'sleep',
    'custom',
  ]) {
    assert.ok(types.includes(required as never), `Missing type ${required}`);
  }
});

test('example daily schedule matches requested times from 7:00 AM to 10:00 PM', () => {
  const schedule = buildExampleDailySchedule();
  assert.equal(schedule.length, 9);
  assert.deepEqual(
    schedule.map((s) => s.time),
    ['07:00', '07:30', '08:00', '10:00', '13:00', '16:30', '17:00', '19:00', '22:00'],
  );
});

test('shouldTriggerReminder prevents duplicate notifications for same date and minute', () => {
  const reminder = {
    id: 'r1',
    label: 'Drink water',
    reminderType: 'water' as const,
    category: 'Hydration' as const,
    time: '07:30',
    enabled: true,
    days: ['Tue'],
    lastTriggeredKey: null as string | null,
  };
  assert.equal(shouldTriggerReminder(reminder, '2026-12-29', '07:30', 'Tue'), true);
  assert.equal(shouldTriggerReminder(reminder, '2026-12-29', '07:30', 'Wed'), false);
  const alreadyFired = {
    ...reminder,
    lastTriggeredKey: buildDeduplicationKey('2026-12-29', '07:30'),
  };
  assert.equal(shouldTriggerReminder(alreadyFired, '2026-12-29', '07:30', 'Tue'), false);
  assert.equal(shouldTriggerReminder({ ...reminder, enabled: false }, '2026-12-29', '07:30', 'Tue'), false);
});

test('computeSnoozeUntilIso shifts time forward accurately and validateReminderForm checks fields', () => {
  const base = Date.parse('2026-12-29T07:30:00.000Z');
  const snoozed = computeSnoozeUntilIso(base, 10);
  assert.equal(Date.parse(snoozed) - base, 600_000);

  assert.equal(validateReminderForm({ label: '', time: '07:00', days: ['Mon'] }).valid, false);
  assert.equal(validateReminderForm({ label: 'Water', time: 'bad', days: ['Mon'] }).valid, false);
  assert.equal(validateReminderForm({ label: 'Water', time: '07:00', days: [] }).valid, false);
  assert.equal(validateReminderForm({ label: 'Water', time: '07:00', days: ['Mon'] }).valid, true);
});

test('sortRemindersChronologically sorts times ascending', () => {
  const sorted = sortRemindersChronologically([
    { id: '2', label: 'Dinner', category: 'Meal', time: '19:00', enabled: true, days: ['Mon'] },
    { id: '1', label: 'Wake', category: 'Habit', time: '07:00', enabled: true, days: ['Mon'] },
  ]);
  assert.equal(sorted[0].id, '1');
  assert.equal(sorted[1].id, '2');
});

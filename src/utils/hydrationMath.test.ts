import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWeeklyHydrationAnalytics,
  DEFAULT_QUICK_WATER_OPTIONS,
  findLastWaterLogForDate,
  formatMlAndLiters,
  parseCustomWaterInput,
  summarizeHydrationForDate,
} from './hydrationMath';

test('default quick water options match exact requested amounts', () => {
  assert.deepEqual(
    DEFAULT_QUICK_WATER_OPTIONS.map((o) => o.ml),
    [100, 150, 250, 350, 500],
  );
});

test('formatMlAndLiters formats both units clearly', () => {
  assert.equal(formatMlAndLiters(1500), '1,500 ml (1.50 L)');
  assert.equal(formatMlAndLiters(2000), '2,000 ml (2.0 L)');
  assert.equal(formatMlAndLiters(250), '250 ml (0.25 L)');
});

test('summarizeHydrationForDate calculates total, checkIns, percent, and goalMet', () => {
  const logs = [
    { id: '1', dateIso: '2026-12-29', amountMl: 500, label: 'Bottle', loggedAt: '09:00' },
    { id: '2', dateIso: '2026-12-29', amountMl: 350, label: 'Mug', loggedAt: '11:00' },
    { id: '3', dateIso: '2026-12-28', amountMl: 1000, label: 'Old', loggedAt: '10:00' },
  ];
  const summary = summarizeHydrationForDate(logs, '2026-12-29', 2000);
  assert.equal(summary.totalMl, 850);
  assert.equal(summary.checkIns, 2);
  assert.equal(summary.percent, 43);
  assert.equal(summary.goalMet, false);
});

test('computeWeeklyHydrationAnalytics computes average, peak, and goal-met count', () => {
  const logs = [
    { id: '1', dateIso: '2026-12-29', amountMl: 2500, label: 'Total', loggedAt: '12:00' },
    { id: '2', dateIso: '2026-12-28', amountMl: 2000, label: 'Total', loggedAt: '12:00' },
    { id: '3', dateIso: '2026-12-27', amountMl: 1500, label: 'Total', loggedAt: '12:00' },
  ];
  const analytics = computeWeeklyHydrationAnalytics(logs, '2026-12-29', 2000);
  assert.equal(analytics.days.length, 7);
  assert.equal(analytics.peakMl, 2500);
  assert.equal(analytics.goalMetDays, 2);
  assert.equal(analytics.totalWeekMl, 6000);
  assert.equal(analytics.averageMl, Math.round(6000 / 7));
});

test('findLastWaterLogForDate returns most recent entry for undo', () => {
  const logs = [
    { id: 'latest', dateIso: '2026-12-29', amountMl: 250, label: 'Glass', loggedAt: '14:00' },
    { id: 'older', dateIso: '2026-12-29', amountMl: 500, label: 'Bottle', loggedAt: '09:00' },
  ];
  assert.equal(findLastWaterLogForDate(logs, '2026-12-29')?.id, 'latest');
  assert.equal(findLastWaterLogForDate(logs, '2026-12-25'), null);
});

test('parseCustomWaterInput handles ml and litres with safe bounds', () => {
  assert.deepEqual(parseCustomWaterInput('350', 'ml'), { valid: true, amountMl: 350 });
  assert.deepEqual(parseCustomWaterInput('0.75', 'l'), { valid: true, amountMl: 750 });
  assert.equal(parseCustomWaterInput('10', 'ml').valid, false);
  assert.equal(parseCustomWaterInput('7', 'l').valid, false);
  assert.equal(parseCustomWaterInput('-100', 'ml').valid, false);
});

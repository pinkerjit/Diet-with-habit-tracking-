import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeedState } from '../data/seedData';
import {
  formatWaterWithUnit,
  formatWeightWithUnit,
  getInitials,
  resolveEffectiveTheme,
  resolvePreferences,
  validateBackupPayload,
  validateCustomCategory,
} from './settingsUtils';

test('resolveEffectiveTheme handles dark, light, and system preference accurately', () => {
  assert.equal(resolveEffectiveTheme('dark', false), 'dark');
  assert.equal(resolveEffectiveTheme('light', true), 'light');
  assert.equal(resolveEffectiveTheme('system', true), 'dark');
  assert.equal(resolveEffectiveTheme('system', false), 'light');
});

test('formatWaterWithUnit and formatWeightWithUnit convert cleanly', () => {
  assert.equal(formatWaterWithUnit(500, 'ml'), '500 ml');
  assert.equal(formatWaterWithUnit(2500, 'l'), '2.50 L');
  assert.equal(formatWaterWithUnit(500, 'fl_oz'), '17 fl oz');
  assert.equal(formatWeightWithUnit(74, 'kg'), '74.0 kg');
  assert.equal(formatWeightWithUnit(74, 'lb'), '163.1 lb');
});

test('validateCustomCategory rejects empty, duplicate, and long names', () => {
  const existing = ['Fitness', 'Nutrition', 'Mobility'];
  assert.equal(validateCustomCategory('   ', existing).valid, false);
  assert.equal(validateCustomCategory('fitness', existing).valid, false);
  assert.equal(validateCustomCategory('A'.repeat(30), existing).valid, false);
  assert.equal(validateCustomCategory('Cardio', existing).valid, true);
});

test('validateBackupPayload accepts valid HabitFuel exports and rejects corrupted payloads', () => {
  const sample = buildSeedState('2026-12-29');
  const valid = validateBackupPayload(JSON.stringify(sample));
  assert.equal(valid.valid, true);
  assert.equal(valid.summary?.habits, sample.habits.length);
  assert.equal(valid.summary?.reminders, sample.reminders.length);

  assert.equal(validateBackupPayload('not json').valid, false);
  assert.equal(validateBackupPayload('{"hello":"world"}').valid, false);
});

test('resolvePreferences merges defaults cleanly and getInitials formats names', () => {
  const merged = resolvePreferences({ weekStartDay: 'sunday', waterUnit: 'fl_oz' });
  assert.equal(merged.weekStartDay, 'sunday');
  assert.equal(merged.waterUnit, 'fl_oz');
  assert.equal(merged.dashboardCards.water, true);
  assert.equal(getInitials('Alex Carter'), 'AC');
  assert.equal(getInitials('Jordan'), 'JO');
});

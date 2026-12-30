import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampNumber,
  formatExerciseWeightInput,
  formatWeightInputValue,
  parseExerciseWeightToKg,
  parseWeightInputToKg,
} from './weightInput';

test('formatWeightInputValue converts kg to kg and lb cleanly', () => {
  assert.equal(formatWeightInputValue(70, 'kg'), '70');
  assert.equal(formatWeightInputValue(72.5, 'kg'), '72.5');
  assert.equal(formatWeightInputValue(70, 'lb'), '154.3');
  assert.equal(formatWeightInputValue(0, 'kg'), '');
});

test('parseWeightInputToKg returns null when cleared so typing never snaps back', () => {
  assert.equal(parseWeightInputToKg('', 'kg'), null);
  assert.equal(parseWeightInputToKg('   ', 'lb'), null);
  assert.equal(parseWeightInputToKg('abc', 'kg'), null);
  assert.equal(parseWeightInputToKg('72.5', 'kg'), 72.5);
  assert.equal(parseWeightInputToKg('154.3', 'lb'), 70);
  assert.equal(parseWeightInputToKg('72,5', 'kg'), 72.5);
});

test('parseWeightInputToKg clamps only when min/max bounds are passed', () => {
  assert.equal(parseWeightInputToKg('10', 'kg', { minKg: 30, maxKg: 300 }), 30);
  assert.equal(parseWeightInputToKg('420', 'kg', { minKg: 30, maxKg: 300 }), 300);
});

test('parseExerciseWeightToKg allows bodyweight zero and converts lb', () => {
  assert.equal(parseExerciseWeightToKg('0', 'kg'), 0);
  assert.equal(parseExerciseWeightToKg('135', 'lb'), 61.2);
  assert.equal(parseExerciseWeightToKg('', 'kg'), null);
  assert.equal(formatExerciseWeightInput(0, 'kg'), '0');
  assert.equal(formatExerciseWeightInput(60, 'kg'), '60');
});

test('clampNumber keeps Firestore numeric fields within blueprint bounds', () => {
  assert.equal(clampNumber(NaN, 30, 300, 70), 70);
  assert.equal(clampNumber(12, 30, 300, 70), 30);
  assert.equal(clampNumber(350, 30, 300, 70), 300);
  assert.equal(clampNumber(75, 30, 300, 70), 75);
});

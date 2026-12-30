import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyTargets, calculateMacroTotals } from './fitnessMath';
import {
  calculateMacroDistribution,
  checkCalorieSafety,
  detectAllergensInText,
  extractRecentReusableMeals,
  groupMealsByCategory,
  summarizeDataSources,
  validateNutritionTargets,
} from './nutritionMath';

test('calculateDailyTargets enforces safe floors and computes fiber target for new goals', () => {
  const loss = calculateDailyTargets({
    weightKg: 48,
    heightCm: 155,
    age: 35,
    sex: 'female',
    activityLevel: 'light',
    goal: 'fat_loss',
  });
  const healthy = calculateDailyTargets({
    weightKg: 72,
    heightCm: 175,
    age: 29,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'healthy_eating',
  });
  const fitness = calculateDailyTargets({
    weightKg: 72,
    heightCm: 175,
    age: 29,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'general_fitness',
  });

  assert.ok(loss.dailyCalorieTarget >= 1200);
  assert.ok(healthy.fiberTargetG >= 22 && healthy.fiberTargetG <= 45);
  assert.ok(fitness.proteinTargetG >= healthy.proteinTargetG);
});

test('checkCalorieSafety flags unsafe low calorie targets', () => {
  assert.equal(checkCalorieSafety(1100, 'female').safe, false);
  assert.equal(checkCalorieSafety(1350, 'male').safe, false);
  assert.equal(checkCalorieSafety(1800, 'male').safe, true);
  assert.equal(checkCalorieSafety(1450, 'female').safe, true);
});

test('calculateMacroDistribution computes energy percentages summing to 100', () => {
  const dist = calculateMacroDistribution({ proteinG: 150, carbsG: 200, fatsG: 60 });
  assert.equal(dist.proteinPct + dist.carbsPct + dist.fatsPct, 100);
  assert.ok(dist.totalMacroCalories > 0);
  assert.deepEqual(calculateMacroDistribution({ proteinG: 0, carbsG: 0, fatsG: 0 }), {
    proteinPct: 0,
    carbsPct: 0,
    fatsPct: 0,
    totalMacroCalories: 0,
  });
});

test('detectAllergensInText flags matching allergies and ignores non-matches', () => {
  assert.deepEqual(
    detectAllergensInText('Greek Yogurt with Roasted Almonds', ['Dairy', 'Tree nuts', 'Shellfish']),
    ['Dairy', 'Tree nuts'],
  );
  assert.deepEqual(
    detectAllergensInText('Grilled Chicken & Jasmine Rice', ['Dairy', 'Peanuts']),
    [],
  );
});

test('calculateMacroTotals sums fiber and summarizeDataSources distinguishes verified vs estimated', () => {
  const meals = [
    {
      id: '1',
      dateIso: '2026-12-29',
      mealType: 'Breakfast' as const,
      name: 'Protein Oats',
      servingLabel: '1 bowl',
      calories: 480,
      proteinG: 34,
      carbsG: 56,
      fatsG: 11,
      fiberG: 9.5,
      dataSource: 'verified' as const,
      loggedAt: '08:00',
    },
    {
      id: '2',
      dateIso: '2026-12-29',
      mealType: 'Pre-workout' as const,
      name: 'Banana & Rice Cake',
      servingLabel: '1 snack',
      calories: 190,
      proteinG: 3,
      carbsG: 44,
      fatsG: 1,
      fiberG: 3,
      dataSource: 'estimated' as const,
      loggedAt: '16:45',
    },
  ];
  const totals = calculateMacroTotals(meals);
  assert.equal(totals.fiberG, 12.5);
  assert.deepEqual(summarizeDataSources(meals), {
    verifiedCount: 1,
    estimatedCount: 1,
    totalCount: 2,
  });
});

test('extractRecentReusableMeals deduplicates and skips aggregate daily sum entries', () => {
  const reusable = extractRecentReusableMeals([
    {
      id: 'a',
      dateIso: '2026-12-29',
      mealType: 'Lunch',
      name: 'Chicken Bowl',
      servingLabel: '1 bowl',
      calories: 600,
      proteinG: 50,
      carbsG: 55,
      fatsG: 18,
      loggedAt: '13:00',
    },
    {
      id: 'b',
      dateIso: '2026-12-28',
      mealType: 'Lunch',
      name: 'Chicken Bowl',
      servingLabel: '1 bowl',
      calories: 600,
      proteinG: 50,
      carbsG: 55,
      fatsG: 18,
      loggedAt: '13:00',
    },
    {
      id: 'c',
      dateIso: '2026-12-27',
      mealType: 'Dinner',
      name: 'Aggregate Day',
      servingLabel: 'Full day sum',
      calories: 2500,
      proteinG: 140,
      carbsG: 260,
      fatsG: 75,
      loggedAt: '20:00',
    },
  ]);

  assert.equal(reusable.length, 1);
  assert.equal(reusable[0].name, 'Chicken Bowl');
});

test('groupMealsByCategory and validateNutritionTargets behave predictably', () => {
  const grouped = groupMealsByCategory(
    [
      {
        id: '1',
        dateIso: '2026-12-29',
        mealType: 'Pre-workout',
        name: 'Oat bar',
        servingLabel: '1 bar',
        calories: 210,
        proteinG: 8,
        carbsG: 34,
        fatsG: 5,
        loggedAt: '16:30',
      },
    ],
    ['Pre-workout', 'Post-workout'],
  );
  assert.equal(grouped[0].calories, 210);
  assert.equal(grouped[1].items.length, 0);
  assert.equal(
    validateNutritionTargets({
      dailyCalorieTarget: 500,
      proteinTargetG: 140,
      carbsTargetG: 220,
      fatsTargetG: 65,
      fiberTargetG: 30,
    }).valid,
    false,
  );
  assert.equal(
    validateNutritionTargets({
      dailyCalorieTarget: 2200,
      proteinTargetG: 145,
      carbsTargetG: 235,
      fatsTargetG: 68,
      fiberTargetG: 31,
    }).valid,
    true,
  );
});

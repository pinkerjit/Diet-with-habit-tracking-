import type {
  AchievementStatus,
  ActivityLevel,
  BiologicalSex,
  FitnessGoal,
  HabitFuelState,
  MealEntry,
  MealType,
} from '../types/habitfuel';

export interface DailyTargets {
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

/**
 * Calculates daily calorie, macronutrient, fiber, and hydration targets using
 * the Mifflin-St Jeor equation with conservative, non-extreme safety floors.
 */
export function calculateDailyTargets(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: BiologicalSex;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
}): DailyTargets {
  const weight = Math.max(35, Math.min(250, params.weightKg));
  const height = Math.max(120, Math.min(240, params.heightCm));
  const age = Math.max(14, Math.min(100, params.age));

  const bmr =
    params.sex === 'male'
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * ACTIVITY_MULTIPLIERS[params.activityLevel];
  const safeMinCalories = params.sex === 'male' ? 1500 : 1200;

  let calories = tdee;
  let proteinPerKg = 1.6;
  let fatShare = 0.27;

  if (params.goal === 'muscle_gain') {
    calories = tdee + 260;
    proteinPerKg = 2.0;
    fatShare = 0.25;
  } else if (params.goal === 'fat_loss') {
    // Moderate, sustainable deficit — capped around 400 kcal and never below safe floor
    calories = Math.max(safeMinCalories, tdee - 400);
    proteinPerKg = 2.0;
    fatShare = 0.26;
  } else if (params.goal === 'general_fitness') {
    calories = tdee;
    proteinPerKg = 1.7;
    fatShare = 0.26;
  } else if (params.goal === 'healthy_eating') {
    calories = tdee;
    proteinPerKg = 1.5;
    fatShare = 0.28;
  } else if (params.goal === 'endurance') {
    calories = tdee + 180;
    proteinPerKg = 1.6;
    fatShare = 0.22;
  }

  const dailyCalorieTarget = Math.max(safeMinCalories, Math.round(calories / 10) * 10);
  const proteinTargetG = Math.round(weight * proteinPerKg);
  const fatsTargetG = Math.round((dailyCalorieTarget * fatShare) / 9);
  const remainingCals = Math.max(0, dailyCalorieTarget - proteinTargetG * 4 - fatsTargetG * 9);
  const carbsTargetG = Math.round(remainingCals / 4);
  // General nutrition guideline: ~14 g fiber per 1,000 kcal, clamped to practical range
  const fiberTargetG = Math.max(22, Math.min(45, Math.round((dailyCalorieTarget / 1000) * 14)));
  const waterTargetMl = Math.round((weight * 38) / 50) * 50;

  return {
    dailyCalorieTarget,
    proteinTargetG,
    carbsTargetG,
    fatsTargetG,
    fiberTargetG,
    waterTargetMl: Math.max(2000, Math.min(5000, waterTargetMl)),
  };
}

export function calculateMacroTotals(meals: MealEntry[]): {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
} {
  return meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + Math.max(0, Math.round(meal.calories)),
      proteinG: Math.round((acc.proteinG + Math.max(0, meal.proteinG)) * 10) / 10,
      carbsG: Math.round((acc.carbsG + Math.max(0, meal.carbsG)) * 10) / 10,
      fatsG: Math.round((acc.fatsG + Math.max(0, meal.fatsG)) * 10) / 10,
      fiberG: Math.round((acc.fiberG + Math.max(0, meal.fiberG ?? 0)) * 10) / 10,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatsG: 0, fiberG: 0 },
  );
}

export function calculateHabitProgress(totalHabits: number, completedCount: number): {
  percent: number;
  completed: number;
  total: number;
} {
  if (totalHabits <= 0) {
    return { percent: 0, completed: 0, total: 0 };
  }
  const safeCompleted = Math.max(0, Math.min(totalHabits, completedCount));
  return {
    percent: Math.round((safeCompleted / totalHabits) * 100),
    completed: safeCompleted,
    total: totalHabits,
  };
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatIsoDate(dt);
}

export function getLastNDays(endIso: string, count: number): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    result.push(shiftIsoDate(endIso, -i));
  }
  return result;
}

export function getMonthCalendarCells(year: number, monthIndex: number): Array<string | null> {
  const firstDay = new Date(year, monthIndex, 1);
  // Monday-first grid (0 = Mon .. 6 = Sun)
  const leadingBlanks = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(formatIsoDate(new Date(year, monthIndex, day)));
  }
  return cells;
}

/**
 * Computes the current active day streak counting backward from todayIso.
 * If today is not yet active, yesterday can still keep the live streak intact.
 */
export function calculateCurrentStreak(
  habitLogs: Record<string, string[]>,
  todayIso: string,
  minHabitsForActiveDay = 1,
): number {
  const isActive = (iso: string) => (habitLogs[iso]?.length ?? 0) >= minHabitsForActiveDay;

  let cursor = todayIso;
  if (!isActive(cursor)) {
    const yesterday = shiftIsoDate(todayIso, -1);
    if (!isActive(yesterday)) return 0;
    cursor = yesterday;
  }

  let streak = 0;
  while (isActive(cursor) && streak < 3650) {
    streak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return streak;
}

export function calculateLongestStreak(
  habitLogs: Record<string, string[]>,
  minHabitsForActiveDay = 1,
): number {
  const activeDates = Object.keys(habitLogs)
    .filter((iso) => (habitLogs[iso]?.length ?? 0) >= minHabitsForActiveDay)
    .sort();

  if (activeDates.length === 0) return 0;

  let longest = 1;
  let current = 1;
  for (let i = 1; i < activeDates.length; i += 1) {
    if (shiftIsoDate(activeDates[i - 1], 1) === activeDates[i]) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  return longest;
}

export interface MealValidationResult {
  valid: boolean;
  error?: string;
}

export function validateMealInput(input: {
  name: string;
  mealType: MealType;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
}): MealValidationResult {
  if (!input.name.trim()) {
    return { valid: false, error: 'Please enter a meal or food name.' };
  }
  if (!Number.isFinite(input.calories) || input.calories <= 0 || input.calories > 5000) {
    return { valid: false, error: 'Calories must be between 1 and 5,000 kcal.' };
  }
  if (input.proteinG < 0 || input.carbsG < 0 || input.fatsG < 0) {
    return { valid: false, error: 'Macro grams cannot be negative.' };
  }
  return { valid: true };
}

export function validateHabitInput(input: {
  title: string;
  targetPerWeek: number;
}): MealValidationResult {
  if (!input.title.trim()) {
    return { valid: false, error: 'Please enter a habit name.' };
  }
  if (input.title.trim().length > 60) {
    return { valid: false, error: 'Keep habit names under 60 characters.' };
  }
  if (!Number.isFinite(input.targetPerWeek) || input.targetPerWeek < 1 || input.targetPerWeek > 7) {
    return { valid: false, error: 'Weekly frequency must be between 1 and 7 days.' };
  }
  return { valid: true };
}

export function formatWeight(kg: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    return `${(kg * 2.20462).toFixed(1)} lb`;
  }
  return `${kg.toFixed(1)} kg`;
}

export function formatVolume(ml: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    return `${Math.round(ml / 29.5735)} fl oz`;
  }
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2)} L`;
  }
  return `${ml} ml`;
}

export function computeAchievements(
  state: HabitFuelState,
  todayIso: string,
): AchievementStatus[] {
  const totalCheckIns = Object.values(state.habitLogs).reduce((sum, ids) => sum + ids.length, 0);
  const currentStreak = calculateCurrentStreak(state.habitLogs, todayIso, 1);
  const todayWater = state.waterLogs
    .filter((log) => log.dateIso === todayIso)
    .reduce((sum, log) => sum + log.amountMl, 0);
  const totalMealsLogged = state.meals.length;
  const totalWorkouts = state.completedWorkoutDates.length;

  return [
    {
      id: 'ach_first_step',
      title: 'First Momentum',
      description: 'Complete 5 daily habit check-ins.',
      category: 'Habits',
      current: Math.min(5, totalCheckIns),
      target: 5,
      unlocked: totalCheckIns >= 5,
    },
    {
      id: 'ach_week_streak',
      title: 'Seven-Day Consistency',
      description: 'Maintain an active habit streak for 7 straight days.',
      category: 'Consistency',
      current: Math.min(7, currentStreak),
      target: 7,
      unlocked: currentStreak >= 7,
    },
    {
      id: 'ach_hydrated',
      title: 'Full Hydration Goal',
      description: 'Reach 100% of your daily water intake target.',
      category: 'Hydration',
      current: Math.min(state.user.waterTargetMl, todayWater),
      target: state.user.waterTargetMl,
      unlocked: todayWater >= state.user.waterTargetMl,
    },
    {
      id: 'ach_nutrition_log',
      title: 'Macro Tracker',
      description: 'Log 6 meals in your Food Diary.',
      category: 'Nutrition',
      current: Math.min(6, totalMealsLogged),
      target: 6,
      unlocked: totalMealsLogged >= 6,
    },
    {
      id: 'ach_iron_regular',
      title: 'Gym Regular',
      description: 'Complete 3 scheduled workout sessions.',
      category: 'Workouts',
      current: Math.min(3, totalWorkouts),
      target: 3,
      unlocked: totalWorkouts >= 3,
    },
    {
      id: 'ach_check_in_master',
      title: 'Habit Builder',
      description: 'Accumulate 25 total habit check-ins.',
      category: 'Habits',
      current: Math.min(25, totalCheckIns),
      target: 25,
      unlocked: totalCheckIns >= 25,
    },
  ];
}

export interface BodyCompositionResult {
  bmi: number;
  bodyFatPct: number;
  estimatedMuscleMassKg: number;
  workoutPlanTitle: string;
  workoutPlanDescription: string;
  suggestedReminders: Array<{ label: string; time: string; category: string }>;
}

export function calculateBodyComposition(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: BiologicalSex,
  goal: FitnessGoal,
): BodyCompositionResult {
  const heightM = Math.max(1.0, heightCm / 100);
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;

  const sexFactor = sex === 'male' ? 1 : 0;
  const rawBodyFat = (1.20 * bmi) + (0.23 * age) - (10.8 * sexFactor) - 5.4;
  const bodyFatPct = Math.max(6, Math.min(50, Math.round(rawBodyFat * 10) / 10));

  const leanMassKg = weightKg * (1 - bodyFatPct / 100);
  const muscleRatio = sex === 'male' ? 0.48 : 0.42;
  const estimatedMuscleMassKg = Math.round(leanMassKg * muscleRatio * 10) / 10;

  let workoutPlanTitle = 'Hypertrophy & Core Split';
  let workoutPlanDescription = '4 days/week progressive overload with compound lifts and core conditioning.';
  if (goal === 'fat_loss') {
    workoutPlanTitle = 'Lean Shred & HIIT Circuit';
    workoutPlanDescription = '3 days/week full-body resistance training combined with high-intensity intervals.';
  } else if (goal === 'muscle_gain') {
    workoutPlanTitle = 'Advanced Muscle Mass Hypertrophy';
    workoutPlanDescription = '5 days/week split focusing on progressive volume, progressive overload, and recovery.';
  } else if (goal === 'endurance') {
    workoutPlanTitle = 'Cardio & Stamina Endurance Plan';
    workoutPlanDescription = '4 days/week threshold cardio, mobility flow, and functional strength.';
  }

  const suggestedReminders = [
    { label: 'Morning Hydration & Electrolytes', time: '07:30', category: 'Hydration' },
    { label: 'Pre-Workout Fuel & Stretch', time: '16:30', category: 'Workout' },
    { label: 'Evening Protein & Recovery Check', time: '20:30', category: 'Nutrition' },
    { label: 'Add dietary supplements', time: '12:00', category: 'Nutrition' },
  ];


  return {
    bmi,
    bodyFatPct,
    estimatedMuscleMassKg,
    workoutPlanTitle,
    workoutPlanDescription,
    suggestedReminders,
  };
}


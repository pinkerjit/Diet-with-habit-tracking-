import type {
  BiologicalSex,
  DietaryPreference,
  FitnessGoal,
  FoodDataSource,
  MealEntry,
  MealType,
} from '../types/habitfuel';

export const DAILY_MEAL_CATEGORIES: MealType[] = [
  'Breakfast',
  'Morning snack',
  'Lunch',
  'Evening snack',
  'Dinner',
];

export const GYM_MEAL_CATEGORIES: MealType[] = ['Pre-workout', 'Post-workout'];

export const ALL_MEAL_CATEGORIES: MealType[] = [
  ...DAILY_MEAL_CATEGORIES,
  ...GYM_MEAL_CATEGORIES,
];

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const FITNESS_GOAL_OPTIONS: Array<{
  value: FitnessGoal;
  title: string;
  subtitle: string;
}> = [
  { value: 'muscle_gain', title: 'Muscle building', subtitle: 'Modest surplus with high protein support' },
  { value: 'fat_loss', title: 'Weight loss', subtitle: 'Steady, moderate deficit preserving muscle' },
  { value: 'maintenance', title: 'Weight maintenance', subtitle: 'Balanced energy for consistent performance' },
  { value: 'general_fitness', title: 'General fitness', subtitle: 'Well-rounded macros for active living' },
  { value: 'healthy_eating', title: 'Healthy eating', subtitle: 'Whole-food focus with higher fiber balance' },
];

export const DIETARY_PREFERENCE_OPTIONS: Array<{ value: DietaryPreference; label: string }> = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'high_protein', label: 'High-protein' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'mediterranean', label: 'Mediterranean' },
  { value: 'dairy_free', label: 'Dairy-free' },
  { value: 'low_carb', label: 'Lower-carb' },
];

export const COMMON_ALLERGENS = [
  'Peanuts',
  'Tree nuts',
  'Dairy',
  'Eggs',
  'Gluten',
  'Soy',
  'Shellfish',
  'Fish',
  'Sesame',
] as const;

export interface NutritionSafetyResult {
  safe: boolean;
  minimumRecommended: number;
  warning?: string;
}

export function getSafeCalorieFloor(sex: BiologicalSex): number {
  return sex === 'male' ? 1500 : 1200;
}

export function checkCalorieSafety(calories: number, sex: BiologicalSex): NutritionSafetyResult {
  const floor = getSafeCalorieFloor(sex);
  if (!Number.isFinite(calories) || calories < floor) {
    return {
      safe: false,
      minimumRecommended: floor,
      warning: `For general wellness, targets below ${floor.toLocaleString()} kcal/day are discouraged without supervision from a healthcare professional or registered dietitian.`,
    };
  }
  return { safe: true, minimumRecommended: floor };
}

export interface MacroDistribution {
  proteinPct: number;
  carbsPct: number;
  fatsPct: number;
  totalMacroCalories: number;
}

export function calculateMacroDistribution(macros: {
  proteinG: number;
  carbsG: number;
  fatsG: number;
}): MacroDistribution {
  const pCals = Math.max(0, macros.proteinG) * 4;
  const cCals = Math.max(0, macros.carbsG) * 4;
  const fCals = Math.max(0, macros.fatsG) * 9;
  const total = pCals + cCals + fCals;
  if (total <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatsPct: 0, totalMacroCalories: 0 };
  }
  const proteinPct = Math.round((pCals / total) * 100);
  const carbsPct = Math.round((cCals / total) * 100);
  const fatsPct = Math.max(0, 100 - proteinPct - carbsPct);
  return {
    proteinPct,
    carbsPct,
    fatsPct,
    totalMacroCalories: Math.round(total),
  };
}

export interface MealDataSummary {
  verifiedCount: number;
  estimatedCount: number;
  totalCount: number;
}

export function summarizeDataSources(meals: MealEntry[]): MealDataSummary {
  let verifiedCount = 0;
  let estimatedCount = 0;
  for (const meal of meals) {
    if ((meal.dataSource ?? 'estimated') === 'verified') {
      verifiedCount += 1;
    } else {
      estimatedCount += 1;
    }
  }
  return {
    verifiedCount,
    estimatedCount,
    totalCount: meals.length,
  };
}

const ALLERGEN_KEYWORDS: Record<string, string[]> = {
  peanuts: ['peanut', 'peanuts', 'peanut butter'],
  'tree nuts': ['almond', 'almonds', 'walnut', 'cashew', 'pecan', 'pistachio', 'hazelnut', 'tree nut'],
  dairy: ['milk', 'cheese', 'yogurt', 'whey', 'butter', 'cream', 'paneer', 'dairy', 'greek yogurt'],
  eggs: ['egg', 'eggs', 'egg white', 'mayo'],
  gluten: ['wheat', 'bread', 'sourdough', 'pasta', 'noodles', 'wrap', 'tortilla', 'gluten', 'oats'],
  soy: ['soy', 'tofu', 'edamame', 'tempeh', 'soy sauce'],
  shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish'],
  fish: ['salmon', 'tuna', 'cod', 'tilapia', 'fish', 'mackerel', 'sardine'],
  sesame: ['sesame', 'tahini', 'hummus'],
};

/**
 * Checks whether a food/meal title mentions any allergen or exclusion configured by the user.
 */
export function detectAllergensInText(text: string, allergies: string[]): string[] {
  const haystack = text.toLowerCase();
  if (!haystack.trim() || allergies.length === 0) return [];
  const matches: string[] = [];

  for (const allergen of allergies) {
    const clean = allergen.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    const keywords = ALLERGEN_KEYWORDS[key] ?? [key];
    if (keywords.some((kw) => haystack.includes(kw))) {
      matches.push(clean);
    }
  }
  return matches;
}

export interface ReusableMealItem {
  key: string;
  name: string;
  servingLabel: string;
  mealType: MealType;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  dataSource: FoodDataSource;
  lastDateIso: string;
}

/**
 * Builds a deduplicated list of previous meals for quick one-tap reuse.
 */
export function extractRecentReusableMeals(meals: MealEntry[], limit = 10): ReusableMealItem[] {
  const sorted = [...meals].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  const seen = new Set<string>();
  const result: ReusableMealItem[] = [];

  for (const meal of sorted) {
    // Skip aggregate historical rows labeled "Full day sum"
    if (meal.servingLabel.toLowerCase().includes('full day sum')) continue;
    const key = `${meal.name.trim().toLowerCase()}|${meal.servingLabel.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      key,
      name: meal.name,
      servingLabel: meal.servingLabel,
      mealType: meal.mealType,
      calories: meal.calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatsG: meal.fatsG,
      fiberG: meal.fiberG ?? 0,
      dataSource: meal.dataSource ?? 'estimated',
      lastDateIso: meal.dateIso,
    });
    if (result.length >= limit) break;
  }

  return result;
}

export function groupMealsByCategory(
  meals: MealEntry[],
  categories: MealType[],
): Array<{ category: MealType; items: MealEntry[]; calories: number; proteinG: number }> {
  return categories.map((category) => {
    const items = meals.filter((m) => m.mealType === category);
    const calories = items.reduce((sum, item) => sum + Math.round(item.calories), 0);
    const proteinG = Math.round(items.reduce((sum, item) => sum + item.proteinG, 0) * 10) / 10;
    return { category, items, calories, proteinG };
  });
}

export function parseCustomAllergyList(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function validateNutritionTargets(input: {
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  fiberTargetG: number;
}): { valid: boolean; error?: string } {
  if (!Number.isFinite(input.dailyCalorieTarget) || input.dailyCalorieTarget < 900 || input.dailyCalorieTarget > 8000) {
    return { valid: false, error: 'Calorie target must be between 900 and 8,000 kcal.' };
  }
  if (input.proteinTargetG < 20 || input.proteinTargetG > 500) {
    return { valid: false, error: 'Protein target must be between 20 g and 500 g.' };
  }
  if (input.carbsTargetG < 0 || input.carbsTargetG > 900) {
    return { valid: false, error: 'Carbohydrate target must be between 0 g and 900 g.' };
  }
  if (input.fatsTargetG < 15 || input.fatsTargetG > 300) {
    return { valid: false, error: 'Fat target must be between 15 g and 300 g.' };
  }
  if (input.fiberTargetG < 5 || input.fiberTargetG > 100) {
    return { valid: false, error: 'Fiber target must be between 5 g and 100 g.' };
  }
  return { valid: true };
}

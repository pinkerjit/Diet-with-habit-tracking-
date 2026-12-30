import type { MealEntry, MealPlanTemplate, MealType, WorkoutRoutine } from '../types/habitfuel';

export type MealMediaKey = 'oats' | 'salmon' | 'teriyaki' | 'salad';

export interface ScannedIngredient {
  name: string;
  portion: string;
  calories: number;
  xPct: number;
  yPct: number;
}

export interface ScannedMealResult {
  mealName: string;
  servingLabel: string;
  totalKcal: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  ingredients: ScannedIngredient[];
  allergenWarnings: string[];
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  mealType: MealType;
  prepMinutes: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  servingLabel: string;
  imageKey: MealMediaKey;
  ingredients: string[];
  steps: string[];
}

export interface MarketItem {
  id: string;
  name: string;
  category: 'Proteins' | 'Produce' | 'Pantry & Grains';
  sourceLabel: string;
  checked: boolean;
}

export interface ScheduleSlotSummary {
  slot: MealType;
  targetKcal: number;
  consumedKcal: number;
  items: MealEntry[];
}

export const CURATED_RECIPES: RecipeSuggestion[] = [
  {
    id: 'rec-oats',
    title: 'Banana Coconut Protein Oats',
    mealType: 'Breakfast',
    prepMinutes: 8,
    calories: 320,
    proteinG: 18,
    carbsG: 50,
    fatsG: 12,
    fiberG: 7,
    servingLabel: '1 bowl (290 g)',
    imageKey: 'oats',
    ingredients: ['Rolled oats', 'Banana slices', 'Shredded coconut', 'Vanilla whey protein'],
    steps: [
      'Simmer rolled oats with water or almond milk for 4 minutes.',
      'Stir in vanilla protein off heat until creamy.',
      'Top with sliced banana and toasted shredded coconut.',
    ],
  },
  {
    id: 'rec-salmon',
    title: 'Salmon & Avocado Poke Bowl',
    mealType: 'Lunch',
    prepMinutes: 14,
    calories: 540,
    proteinG: 38,
    carbsG: 44,
    fatsG: 22,
    fiberG: 8,
    servingLabel: '1 bowl (400 g)',
    imageKey: 'salmon',
    ingredients: ['Atlantic salmon fillet', 'Avocado', 'Edamame beans', 'Jasmine rice', 'Sesame seeds'],
    steps: [
      'Cube fresh salmon and toss lightly with tamari and lime.',
      'Layer warm jasmine rice with shelled edamame and sliced avocado.',
      'Finish with sesame seeds and cucumber ribbons.',
    ],
  },
  {
    id: 'rec-chicken',
    title: 'Chicken Teriyaki & Quinoa',
    mealType: 'Dinner',
    prepMinutes: 20,
    calories: 510,
    proteinG: 46,
    carbsG: 42,
    fatsG: 14,
    fiberG: 6,
    servingLabel: '1 plate (380 g)',
    imageKey: 'teriyaki',
    ingredients: ['Chicken breast', 'Tri-color quinoa', 'Cherry tomatoes', 'Baby spinach', 'Olive oil'],
    steps: [
      'Season chicken breast with oregano, garlic, and sear 5 min per side.',
      'Fluff cooked quinoa with spinach and halved cherry tomatoes.',
      'Slice chicken over quinoa and drizzle olive oil.',
    ],
  },
  {
    id: 'rec-yogurt',
    title: 'Mediterranean Green Protein Salad',
    mealType: 'Morning snack',
    prepMinutes: 7,
    calories: 315,
    proteinG: 24,
    carbsG: 28,
    fatsG: 12,
    fiberG: 8,
    servingLabel: '1 bowl (270 g)',
    imageKey: 'salad',
    ingredients: ['0% Greek yogurt', 'Mixed baby greens', 'Chickpeas', 'Cucumber', 'Olive oil'],
    steps: [
      'Toss crisp greens, cucumber ribbons, and roasted chickpeas.',
      'Whisk Greek yogurt with lemon and drizzle over bowl.',
      'Season with cracked black pepper and herbs.',
    ],
  },
];

export const SCANNER_SAMPLE_DISHES: Array<{
  id: string;
  label: string;
  imageKey: MealMediaKey;
  presetResult: ScannedMealResult;
}> = [
  {
    id: 'sample-oats',
    label: 'Banana Coconut Oats',
    imageKey: 'oats',
    presetResult: {
      mealName: 'Oatmeal with Banana & Coconut',
      servingLabel: '1 bowl (290 g)',
      totalKcal: 320,
      proteinG: 14,
      carbsG: 50,
      fatsG: 12,
      fiberG: 7,
      ingredients: [
        { name: 'Rolled Oats', portion: '60 g', calories: 195, xPct: 68, yPct: 28 },
        { name: 'Shredded Coconut', portion: '12 g', calories: 45, xPct: 26, yPct: 42 },
        { name: 'Banana Slices', portion: '1 medium', calories: 80, xPct: 62, yPct: 64 },
      ],
      allergenWarnings: [],
    },
  },
  {
    id: 'sample-salmon',
    label: 'Salmon Avocado Bowl',
    imageKey: 'salmon',
    presetResult: {
      mealName: 'Salmon Avocado Poke Bowl',
      servingLabel: '1 bowl (400 g)',
      totalKcal: 540,
      proteinG: 38,
      carbsG: 44,
      fatsG: 22,
      fiberG: 8,
      ingredients: [
        { name: 'Fresh Salmon', portion: '150 g', calories: 290, xPct: 54, yPct: 52 },
        { name: 'Avocado', portion: '1/2 fruit', calories: 120, xPct: 30, yPct: 34 },
        { name: 'Edamame & Rice', portion: '140 g', calories: 130, xPct: 68, yPct: 28 },
      ],
      allergenWarnings: ['Fish'],
    },
  },
  {
    id: 'sample-chicken',
    label: 'Chicken Teriyaki Plate',
    imageKey: 'teriyaki',
    presetResult: {
      mealName: 'Grilled Herb Chicken & Quinoa',
      servingLabel: '1 plate (380 g)',
      totalKcal: 510,
      proteinG: 46,
      carbsG: 42,
      fatsG: 14,
      fiberG: 6,
      ingredients: [
        { name: 'Chicken Breast', portion: '170 g', calories: 280, xPct: 38, yPct: 46 },
        { name: 'Quinoa Pilaf', portion: '140 g', calories: 170, xPct: 68, yPct: 34 },
        { name: 'Roasted Greens', portion: '90 g', calories: 60, xPct: 58, yPct: 68 },
      ],
      allergenWarnings: [],
    },
  },
];

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function normalizeScannedMealResult(raw: Partial<ScannedMealResult> | null | undefined): ScannedMealResult {
  const safeIngredients: ScannedIngredient[] = Array.isArray(raw?.ingredients)
    ? raw.ingredients
        .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
        .slice(0, 8)
        .map((item, idx) => ({
          name: item.name.trim().slice(0, 48),
          portion: typeof item.portion === 'string' && item.portion.trim() ? item.portion.trim().slice(0, 32) : '1 portion',
          calories: Math.max(0, Math.round(Number(item.calories) || 0)),
          xPct: clamp(Number(item.xPct) || 26 + ((idx * 23) % 52), 16, 82),
          yPct: clamp(Number(item.yPct) || 28 + ((idx * 19) % 44), 18, 78),
        }))
    : [];

  return {
    mealName:
      typeof raw?.mealName === 'string' && raw.mealName.trim()
        ? raw.mealName.trim().slice(0, 80)
        : 'Scanned Meal',
    servingLabel:
      typeof raw?.servingLabel === 'string' && raw.servingLabel.trim()
        ? raw.servingLabel.trim().slice(0, 50)
        : '1 serving',
    totalKcal: Math.max(0, Math.round(Number(raw?.totalKcal) || 0)),
    proteinG: Math.round(Math.max(0, Number(raw?.proteinG) || 0) * 10) / 10,
    carbsG: Math.round(Math.max(0, Number(raw?.carbsG) || 0) * 10) / 10,
    fatsG: Math.round(Math.max(0, Number(raw?.fatsG) || 0) * 10) / 10,
    fiberG: Math.round(Math.max(0, Number(raw?.fiberG) || 0) * 10) / 10,
    ingredients: safeIngredients,
    allergenWarnings: Array.isArray(raw?.allergenWarnings)
      ? raw.allergenWarnings.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
      : [],
  };
}

export function estimateBurnedCalories(
  workouts: WorkoutRoutine[],
  completedWorkoutDates: string[],
  dateIso: string,
  weightKg = 72,
): number {
  const completedSets = workouts.reduce(
    (sum, routine) =>
      sum + routine.exercises.reduce((exSum, ex) => exSum + Math.max(0, ex.completedSets), 0),
    0,
  );
  const weightFactor = clamp(weightKg / 70, 0.7, 1.5);
  const setCalories = Math.round(completedSets * 18 * weightFactor);
  const completedSessionBonus = completedWorkoutDates.includes(dateIso)
    ? Math.round(240 * weightFactor)
    : 0;
  return setCalories + completedSessionBonus;
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCalendarWeekDays(anchorIso: string): Array<{
  iso: string;
  weekdayShort: string;
  dayNum: number;
  monthYearLabel: string;
}> {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const anchor = new Date(y, (m || 1) - 1, d || 1);
  const dayOfWeek = anchor.getDay(); // 0 = Sun .. 6 = Sat
  const sundayIso = shiftIsoDate(anchorIso, -dayOfWeek);

  return Array.from({ length: 7 }, (_, idx) => {
    const iso = shiftIsoDate(sundayIso, idx);
    const [iy, im, id] = iso.split('-').map(Number);
    const dt = new Date(iy, (im || 1) - 1, id || 1);
    return {
      iso,
      weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: dt.getDate(),
      monthYearLabel: dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    };
  });
}

const SLOT_BUDGET_RATIO: Array<{ slot: MealType; ratio: number }> = [
  { slot: 'Breakfast', ratio: 0.25 },
  { slot: 'Morning snack', ratio: 0.08 },
  { slot: 'Lunch', ratio: 0.3 },
  { slot: 'Pre-workout', ratio: 0.08 },
  { slot: 'Post-workout', ratio: 0.1 },
  { slot: 'Evening snack', ratio: 0.05 },
  { slot: 'Dinner', ratio: 0.28 },
];

export function groupMealsForSchedule(
  meals: MealEntry[],
  dateIso: string,
  dailyCalorieTarget: number,
): ScheduleSlotSummary[] {
  const dayMeals = meals.filter((m) => m.dateIso === dateIso);
  const safeTarget = Math.max(1200, dailyCalorieTarget);
  return SLOT_BUDGET_RATIO.map(({ slot, ratio }) => {
    const items = dayMeals.filter((m) => m.mealType === slot);
    const consumedKcal = items.reduce((s, item) => s + Math.round(item.calories), 0);
    return {
      slot,
      targetKcal: Math.round(safeTarget * ratio),
      consumedKcal,
      items,
    };
  });
}

function classifyIngredient(name: string): MarketItem['category'] {
  const lower = name.toLowerCase();
  if (
    /chicken|salmon|egg|yogurt|whey|protein|paneer|tofu|beef|turkey|tuna|fish/.test(lower)
  ) {
    return 'Proteins';
  }
  if (/berry|berries|banana|avocado|spinach|tomato|apple|edamame|broccoli|greens/.test(lower)) {
    return 'Produce';
  }
  return 'Pantry & Grains';
}

export function buildInitialMarketList(mealPlans: MealPlanTemplate[]): MarketItem[] {
  const map = new Map<string, MarketItem>();

  for (const recipe of CURATED_RECIPES) {
    for (const ing of recipe.ingredients) {
      const key = ing.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `mkt_${key.replace(/[^a-z0-9]+/g, '_')}`,
          name: ing.trim(),
          category: classifyIngredient(ing),
          sourceLabel: recipe.title,
          checked: false,
        });
      }
    }
  }

  for (const plan of mealPlans.slice(0, 6)) {
    const key = plan.title.trim().toLowerCase();
    if (key && !map.has(key)) {
      map.set(key, {
        id: `mkt_plan_${plan.id}`,
        name: `${plan.title} ingredients`,
        category: classifyIngredient(plan.title),
        sourceLabel: `${plan.mealType} plan`,
        checked: false,
      });
    }
  }

  return Array.from(map.values());
}

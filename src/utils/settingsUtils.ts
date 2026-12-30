import type {
  DashboardCardKey,
  HabitFuelState,
  ThemeMode,
  UserPreferences,
  WaterUnit,
  WeightUnit,
} from '../types/habitfuel';

export const DEFAULT_HABIT_CATEGORIES = [
  'Fitness',
  'Nutrition',
  'Hydration',
  'Recovery',
  'Mindset',
] as const;

export const DASHBOARD_CARD_META: Array<{
  key: DashboardCardKey;
  label: string;
  description: string;
}> = [
  { key: 'water', label: 'Water Intake', description: 'Daily hydration total and progress bar' },
  { key: 'calories', label: 'Calories Consumed', description: 'Daily energy intake vs goal' },
  { key: 'protein', label: 'Protein Progress', description: 'Daily protein grams against target' },
  { key: 'workout', label: 'Workout Summary', description: 'Active training split and sets ring' },
  { key: 'streaks', label: 'Weekly Streak Rings', description: 'Seven-day consistency rings on Home' },
  { key: 'reminders', label: 'Upcoming Reminders', description: 'Next scheduled alerts snapshot' },
];

export const DEFAULT_DASHBOARD_CARDS: Record<DashboardCardKey, boolean> = {
  water: true,
  calories: true,
  protein: true,
  workout: true,
  streaks: true,
  reminders: true,
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  waterUnit: 'ml',
  weightUnit: 'kg',
  weekStartDay: 'monday',
  notificationsEnabled: true,
  quietHoursEnabled: true,
  quietHoursStart: '22:30',
  quietHoursEnd: '06:30',
  defaultSnoozeMinutes: 10,
  privacyLocalOnly: true,
  privacyShareAnalytics: false,
  privacyHideBiometrics: false,
  privacyAppLockEnabled: false,
  dashboardCards: { ...DEFAULT_DASHBOARD_CARDS },
  customHabitCategories: [],
  dailyHabitGoalTarget: 8,
};

export function resolvePreferences(prefs: Partial<UserPreferences> | undefined): UserPreferences {
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...prefs,
    dashboardCards: {
      ...DEFAULT_DASHBOARD_CARDS,
      ...(prefs?.dashboardCards ?? {}),
    },
    customHabitCategories: Array.isArray(prefs?.customHabitCategories)
      ? prefs.customHabitCategories
      : [],
  };
}

export function resolveEffectiveTheme(theme: ThemeMode, systemPrefersDark: boolean): 'dark' | 'light' {
  if (theme === 'system') return systemPrefersDark ? 'dark' : 'light';
  return theme;
}

export function formatWaterWithUnit(ml: number, unit: WaterUnit): string {
  const safe = Math.max(0, Math.round(ml));
  if (unit === 'fl_oz') {
    return `${Math.round(safe / 29.5735)} fl oz`;
  }
  if (unit === 'l') {
    return `${(safe / 1000).toFixed(2)} L`;
  }
  return `${safe} ml`;
}

export function formatWeightWithUnit(kg: number, unit: WeightUnit): string {
  const safe = Math.max(0, kg);
  if (unit === 'lb') {
    return `${(safe * 2.20462).toFixed(1)} lb`;
  }
  return `${safe.toFixed(1)} kg`;
}

export function validateCustomCategory(
  rawName: string,
  existingCategories: string[],
): { valid: boolean; cleaned?: string; error?: string } {
  const cleaned = rawName.trim();
  if (!cleaned) {
    return { valid: false, error: 'Enter a category name.' };
  }
  if (cleaned.length > 24) {
    return { valid: false, error: 'Keep category names under 24 characters.' };
  }
  const lowerAll = existingCategories.map((c) => c.toLowerCase());
  if (lowerAll.includes(cleaned.toLowerCase())) {
    return { valid: false, error: `"${cleaned}" already exists.` };
  }
  return { valid: true, cleaned };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  state?: HabitFuelState;
  summary?: {
    displayName: string;
    habits: number;
    meals: number;
    waterLogs: number;
    reminders: number;
  };
}

export function validateBackupPayload(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Invalid JSON file. Choose an exported HabitFuel backup.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup file format is not recognized.' };
  }

  const candidate = parsed as Partial<HabitFuelState>;
  if (!candidate.user || typeof candidate.user.displayName !== 'string') {
    return { valid: false, error: 'Backup is missing user profile details.' };
  }
  if (
    !Array.isArray(candidate.habits) ||
    !Array.isArray(candidate.meals) ||
    !Array.isArray(candidate.waterLogs) ||
    !Array.isArray(candidate.reminders)
  ) {
    return { valid: false, error: 'Backup is missing required habit, meal, water, or reminder lists.' };
  }

  const normalized: HabitFuelState = {
    isAuthenticated: true,
    onboardingCompleted: true,
    theme:
      candidate.theme === 'light' || candidate.theme === 'dark' || candidate.theme === 'system'
        ? candidate.theme
        : 'dark',
    units: candidate.units === 'imperial' ? 'imperial' : 'metric',
    user: candidate.user,
    habits: candidate.habits,
    habitLogs: candidate.habitLogs && typeof candidate.habitLogs === 'object' ? candidate.habitLogs : {},
    meals: candidate.meals,
    favoriteFoods: Array.isArray(candidate.favoriteFoods) ? candidate.favoriteFoods : [],
    mealPlans: Array.isArray(candidate.mealPlans) ? candidate.mealPlans : [],
    waterLogs: candidate.waterLogs,
    workouts: Array.isArray(candidate.workouts) ? candidate.workouts : [],
    completedWorkoutDates: Array.isArray(candidate.completedWorkoutDates)
      ? candidate.completedWorkoutDates
      : [],
    reminders: candidate.reminders,
    unlockedAchievements:
      candidate.unlockedAchievements && typeof candidate.unlockedAchievements === 'object'
        ? candidate.unlockedAchievements
        : {},
    preferences: resolvePreferences(candidate.preferences),
  };

  return {
    valid: true,
    state: normalized,
    summary: {
      displayName: normalized.user.displayName,
      habits: normalized.habits.length,
      meals: normalized.meals.length,
      waterLogs: normalized.waterLogs.length,
      reminders: normalized.reminders.length,
    },
  };
}

export function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

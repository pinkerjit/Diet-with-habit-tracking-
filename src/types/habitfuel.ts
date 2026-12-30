export type ThemeMode = 'light' | 'dark' | 'system';
export type UnitSystem = 'metric' | 'imperial';
export type WaterUnit = 'ml' | 'l' | 'fl_oz';
export type WeightUnit = 'kg' | 'lb';
export type WeekStartDay = 'monday' | 'sunday';
export type DashboardCardKey =
  | 'water'
  | 'calories'
  | 'protein'
  | 'workout'
  | 'streaks'
  | 'reminders';
export type FitnessGoal =
  | 'muscle_gain'
  | 'fat_loss'
  | 'maintenance'
  | 'general_fitness'
  | 'healthy_eating'
  | 'endurance';
export type ActivityLevel = 'light' | 'moderate' | 'active' | 'athlete';
export type BiologicalSex = 'male' | 'female';
export type DietaryPreference =
  | 'balanced'
  | 'high_protein'
  | 'vegetarian'
  | 'vegan'
  | 'mediterranean'
  | 'dairy_free'
  | 'low_carb';
export type FoodDataSource = 'verified' | 'estimated';

export type HabitCategory = 'Fitness' | 'Nutrition' | 'Hydration' | 'Recovery' | 'Mindset';
export type MealType =
  | 'Breakfast'
  | 'Morning snack'
  | 'Lunch'
  | 'Evening snack'
  | 'Dinner'
  | 'Pre-workout'
  | 'Post-workout';
export type ReminderCategory = 'Hydration' | 'Habit' | 'Meal' | 'Workout';

export type AppSection =
  | 'dashboard'
  | 'habits'
  | 'nutrition'
  | 'hydration'
  | 'workouts'
  | 'insights'
  | 'settings'
  | 'premium'
  | 'admin'
  | 'android';

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  fitnessGoal: FitnessGoal;
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  dietaryPreference: DietaryPreference;
  allergies: string[];
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  avatarDataUrl?: string | null;
  avatarAccent?: string;
}

export interface UserPreferences {
  waterUnit: WaterUnit;
  weightUnit: WeightUnit;
  weekStartDay: WeekStartDay;
  notificationsEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  defaultSnoozeMinutes: number;
  privacyLocalOnly: boolean;
  privacyShareAnalytics: boolean;
  privacyHideBiometrics: boolean;
  privacyAppLockEnabled: boolean;
  dashboardCards: Record<DashboardCardKey, boolean>;
  customHabitCategories: string[];
  dailyHabitGoalTarget: number;
}

export type HabitScheduleType = 'daily' | 'weekly' | 'selected_days';

export type HabitIconName =
  | 'sunrise'
  | 'droplets'
  | 'activity'
  | 'dumbbell'
  | 'utensils'
  | 'footprints'
  | 'book'
  | 'moon'
  | 'brain'
  | 'stretch'
  | 'heart'
  | 'flame';

export interface Habit {
  id: string;
  title: string;
  category: HabitCategory;
  icon: HabitIconName;
  color: string;
  scheduleType: HabitScheduleType;
  /** 1 = Monday .. 7 = Sunday */
  selectedDays: number[];
  targetLabel: string;
  targetPerWeek: number;
  reminderTime: string;
  createdAt: string;
}

export interface MealEntry {
  id: string;
  dateIso: string;
  mealType: MealType;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG?: number;
  dataSource?: FoodDataSource;
  loggedAt: string;
}

export interface FavoriteFood {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  defaultMealType: MealType;
  dataSource: FoodDataSource;
  createdAt: string;
}

export interface MealPlanTemplate {
  id: string;
  planScope?: 'daily' | 'weekly';
  dayOfWeek: string; // 'Every day' for daily plans, or 'Monday'..'Sunday'
  mealType: MealType;
  title: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG?: number;
  dataSource?: FoodDataSource;
  prepMinutes: number;
}

export interface WaterLog {
  id: string;
  dateIso: string;
  amountMl: number;
  label: string;
  loggedAt: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  weightKg: number;
  completedSets: number;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  focusArea: string;
  estimatedMinutes: number;
  scheduledDay: string;
  exercises: WorkoutExercise[];
  lastCompletedDate?: string;
}

export type ReminderType =
  | 'wake_up'
  | 'habit'
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'pre_workout'
  | 'post_workout'
  | 'water'
  | 'sleep'
  | 'custom';
export type ReminderSound = 'default' | 'chime' | 'gentle_bell' | 'energetic_pulse' | 'silent';
export type ReminderPriority = 'low' | 'normal' | 'high';

export interface ReminderItem {
  id: string;
  label: string;
  reminderType?: ReminderType;
  category: ReminderCategory;
  time: string; // HH:mm
  enabled: boolean;
  days: string[];
  message?: string;
  sound?: ReminderSound;
  priority?: ReminderPriority;
  exactTiming?: boolean;
  snoozeMinutes?: number;
  snoozedUntilIso?: string | null;
  lastTriggeredKey?: string | null;
}

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export interface AchievementStatus {
  id: string;
  title: string;
  description: string;
  category: 'Habits' | 'Nutrition' | 'Hydration' | 'Workouts' | 'Consistency';
  current: number;
  target: number;
  unlocked: boolean;
  unlockedDateIso?: string;
}

export interface DaySummary {
  dateIso: string;
  completedHabitIds: string[];
  calories: number;
  proteinG: number;
  waterMl: number;
  workoutCompleted: boolean;
}

export interface HabitFuelState {
  isAuthenticated: boolean;
  onboardingCompleted: boolean;
  theme: ThemeMode;
  units: UnitSystem;
  user: UserProfile;
  habits: Habit[];
  // Map of dateIso -> array of completed habit IDs
  habitLogs: Record<string, string[]>;
  meals: MealEntry[];
  favoriteFoods: FavoriteFood[];
  mealPlans: MealPlanTemplate[];
  waterLogs: WaterLog[];
  workouts: WorkoutRoutine[];
  completedWorkoutDates: string[];
  reminders: ReminderItem[];
  /** Persisted map of achievementId -> first unlocked local ISO date to prevent duplicate awards */
  unlockedAchievements?: Record<string, string>;
  preferences?: UserPreferences;
}

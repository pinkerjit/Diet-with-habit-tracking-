import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarPlus,
  Dumbbell,
  Flame,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import type { AiCoachTab } from './AiCoachSheet';
import { MealSchedulePanel } from './MealSchedulePanel';
import {
  NutritionScannerPanel,
  type PendingCameraCapture,
} from './NutritionScannerPanel';
import { MEAL_MEDIA } from '../utils/mealMedia';
import type {
  DietaryPreference,
  FavoriteFood,
  FoodDataSource,
  MealEntry,
  MealPlanTemplate,
  MealType,
  UserProfile,
} from '../types/habitfuel';
import { triggerHapticFeedback } from '../utils/celebration';
import {
  calculateDailyTargets,
  calculateMacroTotals,
  validateMealInput,
} from '../utils/fitnessMath';
import {
  ALL_MEAL_CATEGORIES,
  checkCalorieSafety,
  COMMON_ALLERGENS,
  DAILY_MEAL_CATEGORIES,
  DAYS_OF_WEEK,
  detectAllergensInText,
  DIETARY_PREFERENCE_OPTIONS,
  extractRecentReusableMeals,
  FITNESS_GOAL_OPTIONS,
  groupMealsByCategory,
  GYM_MEAL_CATEGORIES,
  parseCustomAllergyList,
  summarizeDataSources,
  validateNutritionTargets,
} from '../utils/nutritionMath';
import { NutritionCharts } from './NutritionCharts';
import { ProgressRing } from './ProgressRing';

export type NutritionSubTab = 'overview' | 'scanner' | 'schedule' | 'diary' | 'gym' | 'planner';

interface NutritionViewProps {
  user: UserProfile;
  todayIso: string;
  meals: MealEntry[];
  favoriteFoods: FavoriteFood[];
  mealPlans: MealPlanTemplate[];
  burnedCalories?: number;
  initialSubTab?: NutritionSubTab;
  pendingCameraCapture?: PendingCameraCapture | null;
  onAddMeal: (entry: Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'> & { dateIso?: string }) => void;
  onUpdateMeal: (mealId: string, updates: Partial<Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'>>) => void;
  onDeleteMeal: (mealId: string) => void;
  onAddFavoriteFood: (food: Omit<FavoriteFood, 'id' | 'createdAt'>) => void;
  onDeleteFavoriteFood: (favoriteId: string) => void;
  onAddMealPlan: (plan: Omit<MealPlanTemplate, 'id'>) => void;
  onDeleteMealPlan: (planId: string) => void;
  onUpdateUserProfile: (updates: Partial<UserProfile>, recalcTargets?: boolean) => void;
  onOpenAiCoach?: (tab: AiCoachTab) => void;
}

const DASHBOARD_QUICK_MEALS: Array<{
  id: string;
  mealType: MealType;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  dataSource: FoodDataSource;
}> = [
  {
    id: 'qm-yogurt',
    mealType: 'Breakfast',
    name: 'Greek Yogurt & Berry Bowl',
    servingLabel: '1 bowl (250 g)',
    calories: 320,
    proteinG: 26,
    carbsG: 38,
    fatsG: 6,
    fiberG: 6,
    dataSource: 'verified',
  },
  {
    id: 'qm-chicken',
    mealType: 'Lunch',
    name: 'Grilled Chicken Power Bowl',
    servingLabel: '1 bowl (380 g)',
    calories: 510,
    proteinG: 44,
    carbsG: 48,
    fatsG: 14,
    fiberG: 7,
    dataSource: 'verified',
  },
  {
    id: 'qm-shake',
    mealType: 'Post-workout',
    name: 'Whey Shake & Banana',
    servingLabel: '1 scoop + 1 banana',
    calories: 255,
    proteinG: 31,
    carbsG: 29,
    fatsG: 2,
    fiberG: 3,
    dataSource: 'verified',
  },
  {
    id: 'qm-salmon',
    mealType: 'Dinner',
    name: 'Salmon & Avocado Quinoa',
    servingLabel: '1 plate (340 g)',
    calories: 540,
    proteinG: 38,
    carbsG: 44,
    fatsG: 22,
    fiberG: 8,
    dataSource: 'estimated',
  },
];

const GYM_QUICK_IDEAS: Array<{
  mealType: 'Pre-workout' | 'Post-workout';
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  dataSource: FoodDataSource;
}> = [
  {
    mealType: 'Pre-workout',
    name: 'Banana & Rice Cakes',
    servingLabel: '1 banana + 2 cakes',
    calories: 195,
    proteinG: 3,
    carbsG: 46,
    fatsG: 0.5,
    fiberG: 3,
    dataSource: 'estimated',
  },
  {
    mealType: 'Pre-workout',
    name: 'Oats & Berry Cup',
    servingLabel: '50 g oats + berries',
    calories: 230,
    proteinG: 7,
    carbsG: 41,
    fatsG: 4,
    fiberG: 6,
    dataSource: 'verified',
  },
  {
    mealType: 'Post-workout',
    name: 'Whey Shake & Banana',
    servingLabel: '1 scoop + 1 banana',
    calories: 245,
    proteinG: 31,
    carbsG: 28,
    fatsG: 1.5,
    fiberG: 3,
    dataSource: 'verified',
  },
  {
    mealType: 'Post-workout',
    name: 'Tofu & Rice Recovery Bowl',
    servingLabel: '300 g bowl',
    calories: 420,
    proteinG: 28,
    carbsG: 52,
    fatsG: 10,
    fiberG: 5,
    dataSource: 'estimated',
  },
];

export function NutritionView({
  user,
  todayIso,
  meals,
  favoriteFoods,
  mealPlans,
  burnedCalories = 0,
  initialSubTab = 'overview',
  pendingCameraCapture = null,
  onAddMeal,
  onUpdateMeal,
  onDeleteMeal,
  onAddFavoriteFood,
  onDeleteFavoriteFood,
  onAddMealPlan,
  onDeleteMealPlan,
  onUpdateUserProfile,
  onOpenAiCoach,
}: NutritionViewProps) {
  const [tab, setTab] = useState<NutritionSubTab>(initialSubTab);
  const [selectedScheduleDateIso, setSelectedScheduleDateIso] = useState<string>(todayIso);
  const [notice, setNotice] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setTab(initialSubTab);
  }, [initialSubTab]);

  // Food tracker form (create / edit)
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [mealType, setMealType] = useState<MealType>('Dinner');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatsG, setFatsG] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [dataSource, setDataSource] = useState<FoodDataSource>('estimated');
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Meal planner form & filter
  const [plannerScope, setPlannerScope] = useState<'daily' | 'weekly'>('weekly');
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [planScope, setPlanScope] = useState<'daily' | 'weekly'>('daily');
  const [planDay, setPlanDay] = useState<string>('Monday');
  const [planMealType, setPlanMealType] = useState<MealType>('Lunch');
  const [planServing, setPlanServing] = useState('1 bowl');
  const [planPrepMin, setPlanPrepMin] = useState('15');
  const [planCal, setPlanCal] = useState('');
  const [planP, setPlanP] = useState('');
  const [planC, setPlanC] = useState('');
  const [planF, setPlanF] = useState('');
  const [planFib, setPlanFib] = useState('');
  const [planSource, setPlanSource] = useState<FoodDataSource>('estimated');
  const [planError, setPlanError] = useState<string | null>(null);

  // Adjustable Nutrition Goals modal
  const [showGoalsModal, setShowGoalsModal] = useState(false);
  const [goalCal, setGoalCal] = useState(user.dailyCalorieTarget);
  const [goalP, setGoalP] = useState(user.proteinTargetG);
  const [goalC, setGoalC] = useState(user.carbsTargetG);
  const [goalF, setGoalF] = useState(user.fatsTargetG);
  const [goalFib, setGoalFib] = useState(user.fiberTargetG ?? 30);
  const [goalDiet, setGoalDiet] = useState<DietaryPreference>(user.dietaryPreference ?? 'balanced');
  const [goalAllergies, setGoalAllergies] = useState<string[]>(user.allergies ?? []);
  const [customAllergyInput, setCustomAllergyInput] = useState('');
  const [goalsError, setGoalsError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const todayMeals = useMemo(() => meals.filter((m) => m.dateIso === todayIso), [meals, todayIso]);
  const totals = useMemo(() => calculateMacroTotals(todayMeals), [todayMeals]);
  const sourceStats = useMemo(() => summarizeDataSources(todayMeals), [todayMeals]);
  const dailyGroups = useMemo(
    () => groupMealsByCategory(todayMeals, DAILY_MEAL_CATEGORIES),
    [todayMeals],
  );
  const gymGroups = useMemo(
    () => groupMealsByCategory(todayMeals, GYM_MEAL_CATEGORIES),
    [todayMeals],
  );
  const reusableMeals = useMemo(() => extractRecentReusableMeals(meals, 8), [meals]);

  const fiberTarget = user.fiberTargetG ?? 30;
  const rawRemaining = user.dailyCalorieTarget - totals.calories;
  const remainingCalories = Math.max(0, rawRemaining);
  const overCalories = rawRemaining < 0 ? Math.abs(rawRemaining) : 0;
  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, user.dailyCalorieTarget)) * 100));

  const proteinRemaining = Math.max(0, Math.round(user.proteinTargetG - totals.proteinG));
  const proteinPct = Math.min(100, Math.round((totals.proteinG / Math.max(1, user.proteinTargetG)) * 100));

  const userGoalLabel =
    FITNESS_GOAL_OPTIONS.find((g) => g.value === user.fitnessGoal)?.title ??
    user.fitnessGoal.replace('_', ' ');
  const userDietLabel =
    DIETARY_PREFERENCE_OPTIONS.find((d) => d.value === (user.dietaryPreference ?? 'balanced'))
      ?.label ?? 'Balanced';

  const activeAllergies = user.allergies ?? [];
  const formAllergyMatches = detectAllergensInText(name, activeAllergies);
  const safetyPreview = checkCalorieSafety(goalCal, user.sex);

  const handleQuickAddMeal = (meal: {
    name: string;
    mealType: MealType;
    servingLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatsG: number;
    fiberG: number;
    dataSource: FoodDataSource;
  }) => {
    onAddMeal({
      name: meal.name,
      mealType: meal.mealType,
      servingLabel: meal.servingLabel,
      calories: meal.calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatsG: meal.fatsG,
      fiberG: meal.fiberG,
      dataSource: meal.dataSource,
    });
    triggerHapticFeedback('habit');
    showToast(`Quick-added "${meal.name}" (+${meal.calories} kcal · ${meal.proteinG}g protein).`);
  };

  const resetFoodForm = () => {
    setEditingMealId(null);
    setName('');
    setServingLabel('1 serving');
    setCalories('');
    setProteinG('');
    setCarbsG('');
    setFatsG('');
    setFiberG('');
    setDataSource('estimated');
    setSaveAsFavorite(false);
    setFormError(null);
  };

  const startEditMeal = (meal: MealEntry, targetTab: 'diary' | 'gym' = 'diary') => {
    setEditingMealId(meal.id);
    setName(meal.name);
    setMealType(meal.mealType);
    setServingLabel(meal.servingLabel);
    setCalories(String(meal.calories));
    setProteinG(String(meal.proteinG));
    setCarbsG(String(meal.carbsG));
    setFatsG(String(meal.fatsG));
    setFiberG(String(meal.fiberG ?? 0));
    setDataSource(meal.dataSource ?? 'estimated');
    setSaveAsFavorite(false);
    setFormError(null);
    setTab(targetTab);
  };

  const handleSaveFood = (e: FormEvent) => {
    e.preventDefault();
    const calNum = Number(calories);
    const pNum = Number(proteinG || 0);
    const cNum = Number(carbsG || 0);
    const fNum = Number(fatsG || 0);
    const fibNum = Number(fiberG || 0);

    const check = validateMealInput({
      name,
      mealType,
      calories: calNum,
      proteinG: pNum,
      carbsG: cNum,
      fatsG: fNum,
    });
    if (!check.valid) {
      setFormError(check.error ?? 'Please check meal values.');
      return;
    }
    if (fibNum < 0) {
      setFormError('Fiber grams cannot be negative.');
      return;
    }

    if (editingMealId) {
      onUpdateMeal(editingMealId, {
        name,
        mealType,
        servingLabel,
        calories: calNum,
        proteinG: pNum,
        carbsG: cNum,
        fatsG: fNum,
        fiberG: fibNum,
        dataSource,
      });
      showToast(`Updated "${name.trim()}".`);
    } else {
      onAddMeal({
        dateIso: selectedScheduleDateIso || todayIso,
        name,
        mealType,
        servingLabel,
        calories: calNum,
        proteinG: pNum,
        carbsG: cNum,
        fatsG: fNum,
        fiberG: fibNum,
        dataSource,
      });
      if (saveAsFavorite) {
        onAddFavoriteFood({
          name,
          servingLabel,
          calories: Math.round(calNum),
          proteinG: pNum,
          carbsG: cNum,
          fatsG: fNum,
          fiberG: fibNum,
          defaultMealType: mealType,
          dataSource,
        });
      }
      triggerHapticFeedback('habit');
      showToast(`Logged "${name.trim()}" to ${mealType}.`);
    }

    resetFoodForm();
  };

  const handleCreatePlan = (e: FormEvent) => {
    e.preventDefault();
    const calNum = Number(planCal);
    const pNum = Number(planP || 0);
    const cNum = Number(planC || 0);
    const fNum = Number(planF || 0);
    const fibNum = Number(planFib || 0);

    const check = validateMealInput({
      name: planTitle,
      mealType: planMealType,
      calories: calNum,
      proteinG: pNum,
      carbsG: cNum,
      fatsG: fNum,
    });
    if (!check.valid) {
      setPlanError(check.error ?? 'Please check meal plan values.');
      return;
    }

    onAddMealPlan({
      planScope,
      dayOfWeek: planScope === 'daily' ? 'Every day' : planDay,
      mealType: planMealType,
      title: planTitle.trim(),
      servingLabel: planServing.trim() || '1 serving',
      calories: Math.round(calNum),
      proteinG: pNum,
      carbsG: cNum,
      fatsG: fNum,
      fiberG: fibNum,
      dataSource: planSource,
      prepMinutes: Math.max(1, Number(planPrepMin) || 10),
    });

    setPlanTitle('');
    setPlanCal('');
    setPlanP('');
    setPlanC('');
    setPlanF('');
    setPlanFib('');
    setPlanError(null);
    setShowPlanModal(false);
    setPlannerScope(planScope);
    showToast(`Added "${planTitle.trim()}" to ${planScope} plan.`);
  };

  const openGoalsModal = () => {
    setGoalCal(user.dailyCalorieTarget);
    setGoalP(user.proteinTargetG);
    setGoalC(user.carbsTargetG);
    setGoalF(user.fatsTargetG);
    setGoalFib(user.fiberTargetG ?? 30);
    setGoalDiet(user.dietaryPreference ?? 'balanced');
    setGoalAllergies(user.allergies ?? []);
    setCustomAllergyInput('');
    setGoalsError(null);
    setShowGoalsModal(true);
  };

  const handleSaveGoals = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNutritionTargets({
      dailyCalorieTarget: goalCal,
      proteinTargetG: goalP,
      carbsTargetG: goalC,
      fatsTargetG: goalF,
      fiberTargetG: goalFib,
    });
    if (!check.valid) {
      setGoalsError(check.error ?? 'Please enter valid nutrition targets.');
      return;
    }
    const mergedAllergies = Array.from(
      new Set([...goalAllergies, ...parseCustomAllergyList(customAllergyInput)]),
    );
    onUpdateUserProfile(
      {
        dailyCalorieTarget: Math.round(goalCal),
        proteinTargetG: Math.round(goalP),
        carbsTargetG: Math.round(goalC),
        fatsTargetG: Math.round(goalF),
        fiberTargetG: Math.round(goalFib),
        dietaryPreference: goalDiet,
        allergies: mergedAllergies,
      },
      false,
    );
    setShowGoalsModal(false);
    showToast('Nutrition targets and preferences updated.');
  };

  const resetGoalsToRecommended = () => {
    const rec = calculateDailyTargets({
      weightKg: user.weightKg,
      heightCm: user.heightCm,
      age: user.age,
      sex: user.sex,
      activityLevel: user.activityLevel,
      goal: user.fitnessGoal,
    });
    setGoalCal(rec.dailyCalorieTarget);
    setGoalP(rec.proteinTargetG);
    setGoalC(rec.carbsTargetG);
    setGoalF(rec.fatsTargetG);
    setGoalFib(rec.fiberTargetG);
    setGoalsError(null);
  };

  const macroCards = [
    {
      label: 'Protein',
      subtitle: 'Muscle repair & satiety',
      current: totals.proteinG,
      target: user.proteinTargetG,
      bar: 'from-[#E6A23C] to-[#F2B857]',
      accent: 'text-[#C27D1A] dark:text-[#F2B857]',
      badgeBg: 'bg-[#FFF5E4] dark:bg-[#2F2514]',
    },
    {
      label: 'Carbohydrates',
      subtitle: 'Training fuel & glycogen',
      current: totals.carbsG,
      target: user.carbsTargetG,
      bar: 'from-[#6F9E3C] to-[#93C552]',
      accent: 'text-[#4E7725] dark:text-[#B7E187]',
      badgeBg: 'bg-[#EDF5E3] dark:bg-[#233018]',
    },
    {
      label: 'Fats',
      subtitle: 'Hormones & recovery',
      current: totals.fatsG,
      target: user.fatsTargetG,
      bar: 'from-[#EF6C57] to-[#F58E7D]',
      accent: 'text-[#D6503B] dark:text-[#F79685]',
      badgeBg: 'bg-[#FDECE9] dark:bg-[#331E1A]',
    },
    {
      label: 'Fiber',
      subtitle: 'Gut & metabolic health',
      current: totals.fiberG,
      target: fiberTarget,
      bar: 'from-[#2D9CDB] to-[#56CCF2]',
      accent: 'text-[#1D75B8] dark:text-[#56CCF2]',
      badgeBg: 'bg-[#EAF6FD] dark:bg-[#142733]',
    },
  ];

  const gymPreTotal = gymGroups[0];
  const gymPostTotal = gymGroups[1];
  const filteredPlans = mealPlans.filter((p) => (p.planScope ?? 'weekly') === plannerScope);

  return (
    <div className="space-y-6">
      {/* Header + Sub-navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Nutrition &amp; Diet</h1>
          <p className="text-sm text-[#787E73] dark:text-[#9CA594] mt-1">
            {userGoalLabel}
            <span aria-hidden="true"> · </span>
            {userDietLabel}
            {activeAllergies.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                Avoiding {activeAllergies.join(', ')}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openGoalsModal}
            className="min-h-[40px] px-4 rounded-full bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold flex items-center gap-1.5 hover:border-[#6F9E3C] transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#6F9E3C]" aria-hidden="true" />
            Adjust goals
          </button>

          <div
            className="inline-flex p-1 rounded-full bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Nutrition sections"
          >
            {(
              [
                ['overview', 'Dashboard'],
                ['scanner', 'Scanner'],
                ['schedule', 'Schedule'],
                ['diary', 'Food Tracker'],
                ['gym', 'Gym Fuel'],
                ['planner', 'Meal Planner'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === key
                    ? 'bg-[#6F9E3C] text-white shadow-sm'
                    : 'text-[#787E73] dark:text-[#9CA594] hover:text-[#181A17] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#EDF5E3] dark:bg-[#233018] border border-[#6F9E3C]/35 text-[#4E7725] dark:text-[#B7E187] text-sm font-medium"
        >
          {notice}
        </div>
      )}

      {/* TAB 1: NUTRITION DASHBOARD */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Dual Circular Progress Rings Hero + Featured Meal Card */}
          <div className="grid lg:grid-cols-12 gap-5 items-stretch">
            <section
              aria-label="Calorie and protein rings"
              className="lg:col-span-8 p-6 sm:p-7 rounded-[28px] bg-gradient-to-br from-[#EDF5E3] via-[#F8FBF4] to-[#FFF6DA] dark:from-[#233018] dark:via-[#1C2119] dark:to-[#242117] border border-[#DCE8CC] dark:border-[#2B3227] flex flex-col justify-between gap-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4E7725] dark:text-[#93C552]">
                    Daily Fuel Overview
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#181A17] dark:text-[#F3F6EE] mt-0.5">
                    Calories &amp; Protein Targets
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('scanner')}
                    className="min-h-[42px] px-4 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-[0_10px_24px_rgba(111,158,60,0.3)] whitespace-nowrap shrink-0"
                  >
                    <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan meal
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('diary')}
                    className="min-h-[42px] px-4 rounded-full bg-white/95 hover:bg-white dark:bg-[#141812] dark:hover:bg-[#232920] text-[#181A17] dark:text-[#F3F6EE] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#6F9E3C]" aria-hidden="true" />
                    Log food
                  </button>
                  {onOpenAiCoach && (
                    <button
                      type="button"
                      onClick={() => onOpenAiCoach('insights')}
                      className="min-h-[42px] px-4 rounded-full bg-[#181A17] hover:bg-[#2A2E28] dark:bg-[#93C552] dark:text-[#111410] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      AI Insights
                    </button>
                  )}
                </div>
              </div>

              {/* Dual Circular Progress Rings: Calories + Protein */}
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Circular Ring 1: Calories */}
                <div className="p-5 rounded-3xl bg-white/95 dark:bg-[#1C2119]/95 border border-[#E8ECE3] dark:border-[#2B3227] flex items-center gap-5">
                  <ProgressRing
                    value={calPct}
                    size={116}
                    strokeWidth={11}
                    gradient={['#E6A23C', '#6F9E3C']}
                    trackClass="stroke-[#E8ECE3] dark:stroke-[#2B3227]"
                    label="Daily calorie circular progress"
                  >
                    <div className="text-center">
                      <span className="text-xl font-bold tabular-nums block leading-none text-[#181A17] dark:text-[#F3F6EE]">
                        {calPct}%
                      </span>
                      <span className="text-[10px] font-medium text-[#787E73] dark:text-[#9CA594] mt-1 block">
                        Calories
                      </span>
                    </div>
                  </ProgressRing>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-xs font-semibold text-[#C27D1A] dark:text-[#F2B857] flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      Energy Intake
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tabular-nums text-[#181A17] dark:text-[#F3F6EE] leading-none">
                      {totals.calories.toLocaleString()}
                    </p>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      of {user.dailyCalorieTarget.toLocaleString()} kcal
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-[#4E7725] dark:text-[#93C552]">
                      {overCalories > 0
                        ? `${overCalories.toLocaleString()} kcal over`
                        : `${remainingCalories.toLocaleString()} kcal left`}
                    </p>
                  </div>
                </div>

                {/* Circular Ring 2: Protein */}
                <div className="p-5 rounded-3xl bg-white/95 dark:bg-[#1C2119]/95 border border-[#E8ECE3] dark:border-[#2B3227] flex items-center gap-5">
                  <ProgressRing
                    value={proteinPct}
                    size={116}
                    strokeWidth={11}
                    gradient={['#6F9E3C', '#93C552']}
                    trackClass="stroke-[#E8ECE3] dark:stroke-[#2B3227]"
                    label="Daily protein circular progress"
                  >
                    <div className="text-center">
                      <span className="text-xl font-bold tabular-nums block leading-none text-[#181A17] dark:text-[#F3F6EE]">
                        {proteinPct}%
                      </span>
                      <span className="text-[10px] font-medium text-[#787E73] dark:text-[#9CA594] mt-1 block">
                        Protein
                      </span>
                    </div>
                  </ProgressRing>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      Protein Target
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tabular-nums text-[#181A17] dark:text-[#F3F6EE] leading-none">
                      {Math.round(totals.proteinG)} g
                    </p>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      of {user.proteinTargetG} g goal
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-[#6F9E3C] dark:text-[#B7E187]">
                      {proteinRemaining === 0
                        ? 'Protein target reached!'
                        : `${proteinRemaining} g remaining`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Data transparency footer */}
              <div className="pt-3 border-t border-[#DCE8CC] dark:border-[#2B3227] flex flex-wrap items-center justify-between gap-3 text-xs text-[#596054] dark:text-[#9CA594]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#6F9E3C]" aria-hidden="true" />
                    <strong className="text-[#181A17] dark:text-[#F3F6EE] tabular-nums">
                      {sourceStats.verifiedCount}
                    </strong>{' '}
                    verified label
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    <strong className="text-[#181A17] dark:text-[#F3F6EE]">
                      {burnedCalories.toLocaleString()}
                    </strong>{' '}
                    kcal burned
                  </span>
                </div>
                <span className="tabular-nums font-medium">
                  {todayMeals.length} meal{todayMeals.length === 1 ? '' : 's'} logged today
                </span>
              </div>
            </section>

            {/* Right Highlight Card with Meal Photo */}
            <aside className="lg:col-span-4 rounded-[28px] overflow-hidden hf-card-surface flex flex-col">
              <div className="relative h-60 lg:h-full min-h-[260px]">
                {!imgError ? (
                  <img
                    src={MEAL_MEDIA.salmon}
                    alt="High-protein salmon, quinoa, avocado, and greens meal bowl"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#233018] to-[#111410]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111410]/90 via-[#111410]/30 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 text-white space-y-1.5">
                  <p className="text-xs text-[#CBEB91] font-semibold">Gym Nutrition Highlight</p>
                  <p className="text-lg font-bold">
                    {gymPreTotal.calories + gymPostTotal.calories} kcal workout fuel today
                  </p>
                  <p className="text-xs text-white/85 tabular-nums">
                    Pre: {gymPreTotal.calories} kcal · Post: {gymPostTotal.calories} kcal
                  </p>
                </div>
              </div>
            </aside>
          </div>

          {/* LARGER MACRO CARDS */}
          <section aria-label="Daily macronutrient breakdown" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {macroCards.map((m) => {
              const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
              const remainingG = Math.max(0, Math.round((m.target - m.current) * 10) / 10);
              return (
                <div
                  key={m.label}
                  className="hf-card-surface p-6 rounded-[26px] flex flex-col justify-between gap-4 hover:border-[#6F9E3C]/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-bold ${m.accent}`}>{m.label}</p>
                      <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">{m.subtitle}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums ${m.badgeBg} ${m.accent}`}>
                      {pct}%
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-3xl font-bold tabular-nums text-[#181A17] dark:text-[#F3F6EE] leading-none">
                      {m.current.toFixed(m.current % 1 === 0 ? 0 : 1)} g
                    </p>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      Target {m.target} g ·{' '}
                      {remainingG === 0 ? 'Goal met' : `${remainingG} g remaining`}
                    </p>
                  </div>

                  <div className="h-3 rounded-full bg-[#F2F5EE] dark:bg-[#141812] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${m.bar} transition-all duration-300`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </section>

          {/* QUICK-ADD MEAL BUTTONS */}
          <section className="hf-card-surface rounded-[28px] p-6 space-y-4" aria-label="Quick-add meals">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-bold">Quick-Add Meals</h2>
                  <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                    One tap logs macros directly into today&apos;s diary and updates your rings
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('diary')}
                className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline whitespace-nowrap shrink-0"
              >
                Custom food entry
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {DASHBOARD_QUICK_MEALS.map((meal) => (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => handleQuickAddMeal(meal)}
                  className="text-left p-4 rounded-2xl bg-[#F8F9F5] hover:bg-[#EDF5E3] dark:bg-[#141812] dark:hover:bg-[#233018] border border-[#E8ECE3] hover:border-[#6F9E3C]/60 dark:border-[#2B3227] dark:hover:border-[#6F9E3C] transition-all active:scale-[0.98] flex flex-col justify-between gap-2.5 min-h-[108px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#4E7725] dark:text-[#93C552]">
                      {meal.mealType}
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#6F9E3C] text-white flex items-center justify-center shrink-0">
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="text-sm font-bold leading-snug text-[#181A17] dark:text-[#F3F6EE]">
                    {meal.name}
                  </p>
                  <p className="text-xs tabular-nums text-[#787E73] dark:text-[#9CA594]">
                    <strong className="text-[#181A17] dark:text-[#F3F6EE]">{meal.calories} kcal</strong> ·{' '}
                    {meal.proteinG}g P · {meal.carbsG}g C
                  </p>
                </button>
              ))}
            </div>

            {favoriteFoods.length > 0 && (
              <div className="pt-3 border-t border-[#E8ECE3] dark:border-[#2B3227] flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] flex items-center gap-1 mr-1">
                  <Star className="w-3.5 h-3.5 text-[#E6A23C] fill-[#E6A23C]" aria-hidden="true" />
                  Favorites:
                </span>
                {favoriteFoods.slice(0, 4).map((fav) => (
                  <button
                    key={fav.id}
                    type="button"
                    onClick={() =>
                      handleQuickAddMeal({
                        name: fav.name,
                        mealType: fav.defaultMealType,
                        servingLabel: fav.servingLabel,
                        calories: fav.calories,
                        proteinG: fav.proteinG,
                        carbsG: fav.carbsG,
                        fatsG: fav.fatsG,
                        fiberG: fav.fiberG,
                        dataSource: fav.dataSource,
                      })
                    }
                    className="min-h-[36px] px-3.5 rounded-xl bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3E20] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{fav.name}</span>
                    <span className="opacity-75 tabular-nums">({fav.calories} kcal)</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <NutritionCharts
            todayIso={todayIso}
            meals={meals}
            todayTotals={totals}
            calorieTarget={user.dailyCalorieTarget}
            proteinTargetG={user.proteinTargetG}
          />

          {/* General Wellness Disclaimer */}
          <footer className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] flex items-start gap-3">
            <Info className="w-4 h-4 text-[#6F9E3C] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-[#596054] dark:text-[#9CA594] leading-relaxed">
              <strong className="text-[#181A17] dark:text-[#F3F6EE]">Wellness Notice:</strong>{' '}
              Calorie, macro, and fiber targets are general estimates based on standard equations—not
              medical advice. HabitFuel never prescribes extreme diets. Entries marked{' '}
              <em>Estimated</em> differ from <em>Verified label</em> nutrition data. Consult a
              registered dietitian or healthcare provider for clinical guidance or severe food
              allergies.
            </p>
          </footer>
        </div>
      )}

      {/* TAB 2: FOOD TRACKER */}
      {tab === 'diary' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Manual Entry / Edit Form */}
          <form
            onSubmit={handleSaveFood}
            className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4 lg:sticky lg:top-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingMealId ? 'Edit Food Entry' : 'Add Food Manually'}
              </h2>
              {editingMealId ? (
                <button
                  type="button"
                  onClick={resetFoodForm}
                  className="text-xs font-semibold text-[#787E73] hover:text-[#181A17] dark:hover:text-white"
                >
                  Cancel edit
                </button>
              ) : (
                selectedScheduleDateIso !== todayIso && (
                  <button
                    type="button"
                    onClick={() => setSelectedScheduleDateIso(todayIso)}
                    className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline"
                  >
                    For {selectedScheduleDateIso} (reset)
                  </button>
                )
              )}
            </div>

            <div>
              <label htmlFor="food-name" className="block text-xs font-semibold mb-1">
                Food name
              </label>
              <input
                id="food-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Turkey wrap with spinach"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
              />
              {formAllergyMatches.length > 0 && (
                <p className="mt-1.5 text-xs font-medium text-[#D6503B] dark:text-[#F79685] flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Matches allergy setting: {formAllergyMatches.join(', ')}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="food-category" className="block text-xs font-semibold mb-1">
                  Meal category
                </label>
                <select
                  id="food-category"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                >
                  {ALL_MEAL_CATEGORIES.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="food-serving" className="block text-xs font-semibold mb-1">
                  Serving size
                </label>
                <input
                  id="food-serving"
                  type="text"
                  value={servingLabel}
                  onChange={(e) => setServingLabel(e.target.value)}
                  placeholder="e.g., 1 bowl (250 g)"
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="food-cal" className="block text-xs font-semibold mb-1">
                  Calories
                </label>
                <input
                  id="food-cal"
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="420"
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="food-protein" className="block text-xs font-semibold mb-1">
                  Protein (g)
                </label>
                <input
                  id="food-protein"
                  type="number"
                  step="0.5"
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  placeholder="32"
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="food-carbs" className="block text-xs font-semibold mb-1">
                  Carbs (g)
                </label>
                <input
                  id="food-carbs"
                  type="number"
                  step="0.5"
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  placeholder="45"
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="food-fat" className="block text-xs font-semibold mb-1">
                  Fat (g)
                </label>
                <input
                  id="food-fat"
                  type="number"
                  step="0.5"
                  value={fatsG}
                  onChange={(e) => setFatsG(e.target.value)}
                  placeholder="12"
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="food-fiber" className="block text-xs font-semibold mb-1">
                  Fiber (g)
                </label>
                <input
                  id="food-fiber"
                  type="number"
                  step="0.5"
                  value={fiberG}
                  onChange={(e) => setFiberG(e.target.value)}
                  placeholder="6"
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
            </div>

            {/* Verified vs Estimated Data Source selector */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold">Nutrition data source</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['estimated', 'User estimate'],
                    ['verified', 'Verified label'],
                  ] as const
                ).map(([src, lbl]) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setDataSource(src)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      dataSource === src
                        ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                        : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {!editingMealId && (
              <label className="flex items-center gap-2 text-xs text-[#596054] dark:text-[#9CA594] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsFavorite}
                  onChange={(e) => setSaveAsFavorite(e.target.checked)}
                  className="rounded accent-[#6F9E3C]"
                />
                Save to favorite foods for quick reuse
              </label>
            )}

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#EF6C57]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold transition-colors"
            >
              {editingMealId ? 'Save changes' : 'Add food entry'}
            </button>
          </form>

          {/* Right Column: 5 Meal Categories + Favorites + Reusable Previous Meals */}
          <div className="lg:col-span-7 space-y-5">
            {dailyGroups.map((group) => (
              <section
                key={group.category}
                className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold">{group.category}</h3>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      {group.calories} kcal · {group.proteinG} g protein
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetFoodForm();
                      setMealType(group.category);
                      document.getElementById('food-name')?.focus();
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#EDF5E3] dark:bg-[#233018] text-xs font-semibold text-[#4E7725] dark:text-[#B7E187] hover:bg-[#DFECCF] dark:hover:bg-[#2D3E20] transition-colors"
                  >
                    + Add
                  </button>
                </div>

                {group.items.length === 0 ? (
                  <p className="text-xs text-[#787E73] dark:text-[#9CA594] py-1">
                    No entries logged yet for {group.category.toLowerCase()}.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                    {group.items.map((meal) => {
                      const isVerified = (meal.dataSource ?? 'estimated') === 'verified';
                      const isFav = favoriteFoods.some(
                        (f) => f.name.trim().toLowerCase() === meal.name.trim().toLowerCase(),
                      );
                      return (
                        <div
                          key={meal.id}
                          className="py-3 flex items-start sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold truncate">{meal.name}</p>
                            <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                              {meal.servingLabel} · {meal.loggedAt} ·{' '}
                              <span
                                className={
                                  isVerified
                                    ? 'text-[#4E7725] dark:text-[#93C552] font-medium'
                                    : 'text-[#787E73] dark:text-[#9CA594]'
                                }
                              >
                                {isVerified ? 'Verified label' : 'Estimated'}
                              </span>
                            </p>
                            <p className="text-[11px] text-[#596054] dark:text-[#9CA594] tabular-nums">
                              {meal.calories} kcal · {meal.proteinG}g P · {meal.carbsG}g C ·{' '}
                              {meal.fatsG}g F · {meal.fiberG ?? 0}g Fiber
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Favorite ${meal.name}`}
                              onClick={() => {
                                if (!isFav) {
                                  onAddFavoriteFood({
                                    name: meal.name,
                                    servingLabel: meal.servingLabel,
                                    calories: meal.calories,
                                    proteinG: meal.proteinG,
                                    carbsG: meal.carbsG,
                                    fatsG: meal.fatsG,
                                    fiberG: meal.fiberG ?? 0,
                                    defaultMealType: meal.mealType,
                                    dataSource: meal.dataSource ?? 'estimated',
                                  });
                                  showToast(`Saved "${meal.name}" to favorites.`);
                                }
                              }}
                              className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                                isFav
                                  ? 'text-[#E6A23C]'
                                  : 'text-[#787E73] hover:text-[#E6A23C] hover:bg-[#F6F7F2] dark:hover:bg-[#232920]'
                              }`}
                            >
                              <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${meal.name}`}
                              onClick={() => startEditMeal(meal, 'diary')}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#787E73] hover:text-[#6F9E3C] hover:bg-[#F6F7F2] dark:hover:bg-[#232920] transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${meal.name}`}
                              onClick={() => onDeleteMeal(meal.id)}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#787E73] hover:text-[#EF6C57] hover:bg-[#FDECE9] dark:hover:bg-[#331E1A] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}

            {/* Favorite Foods */}
            <section className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#E6A23C] fill-[#E6A23C]" aria-hidden="true" />
                  Saved Favorite Foods
                </h3>
                <span className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {favoriteFoods.length} saved
                </span>
              </div>
              {favoriteFoods.length === 0 ? (
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  Tap the star icon on any logged meal to save it here for instant logging.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {favoriteFoods.map((fav) => (
                    <div
                      key={fav.id}
                      className="p-3.5 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <p className="text-xs font-bold leading-snug">{fav.name}</p>
                        <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums mt-0.5">
                          {fav.calories} kcal · {fav.proteinG}g P · {fav.servingLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAddMeal({
                              name: fav.name,
                              mealType: fav.defaultMealType,
                              servingLabel: fav.servingLabel,
                              calories: fav.calories,
                              proteinG: fav.proteinG,
                              carbsG: fav.carbsG,
                              fatsG: fav.fatsG,
                              fiberG: fav.fiberG,
                              dataSource: fav.dataSource,
                            });
                            showToast(`Added "${fav.name}" to ${fav.defaultMealType}.`);
                          }}
                          className="flex-1 min-h-[34px] rounded-lg bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold"
                        >
                          Log again
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove favorite ${fav.name}`}
                          onClick={() => onDeleteFavoriteFood(fav.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#787E73] hover:text-[#EF6C57]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Reuse Previous Meals */}
            <section className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-3">
              <h3 className="text-base font-bold">Reuse Previous Meals</h3>
              <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                {reusableMeals.map((prev) => (
                  <div key={prev.key} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{prev.name}</p>
                      <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                        {prev.mealType} · {prev.calories} kcal · {prev.proteinG}g P ·{' '}
                        {prev.dataSource === 'verified' ? 'Verified' : 'Estimated'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAddMeal({
                          name: prev.name,
                          mealType: prev.mealType,
                          servingLabel: prev.servingLabel,
                          calories: prev.calories,
                          proteinG: prev.proteinG,
                          carbsG: prev.carbsG,
                          fatsG: prev.fatsG,
                          fiberG: prev.fiberG,
                          dataSource: prev.dataSource,
                        });
                        showToast(`Reused "${prev.name}" for today.`);
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#EDF5E3] dark:bg-[#233018] text-xs font-semibold text-[#4E7725] dark:text-[#B7E187] shrink-0"
                    >
                      Reuse
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: GYM NUTRITION */}
      {tab === 'gym' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-2">
              <p className="text-xs font-semibold text-[#2D9CDB]">Pre-workout Fuel</p>
              <p className="text-2xl font-bold tabular-nums">{gymPreTotal.calories} kcal</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Focus on easy-to-digest carbs 45–90 min before lifting to sustain energy.
              </p>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-2">
              <p className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552]">
                Post-workout Recovery
              </p>
              <p className="text-2xl font-bold tabular-nums">{gymPostTotal.calories} kcal</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                {gymPostTotal.proteinG} g protein logged · Pair protein with carbs after training.
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            {gymGroups.map((group) => (
              <section
                key={group.category}
                className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">{group.category}</h2>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      {group.calories} kcal · {group.proteinG} g protein
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetFoodForm();
                      setMealType(group.category);
                      setTab('diary');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#6F9E3C] text-white text-xs font-bold"
                  >
                    + Custom
                  </button>
                </div>

                {group.items.length === 0 ? (
                  <p className="text-xs text-[#787E73] dark:text-[#9CA594] py-2">
                    No {group.category.toLowerCase()} fuel logged today. Use a quick idea below or
                    log custom macros.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                    {group.items.map((meal) => (
                      <div key={meal.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{meal.name}</p>
                          <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                            {meal.calories} kcal · {meal.proteinG}P / {meal.carbsG}C / {meal.fatsG}F ·{' '}
                            {meal.dataSource === 'verified' ? 'Verified' : 'Estimated'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${meal.name}`}
                            onClick={() => startEditMeal(meal, 'diary')}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#787E73] hover:text-[#6F9E3C]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${meal.name}`}
                            onClick={() => onDeleteMeal(meal.id)}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#787E73] hover:text-[#EF6C57]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-[#E8ECE3] dark:border-[#2B3227] space-y-2">
                  <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">
                    Quick-add {group.category.toLowerCase()} options
                  </p>
                  <div className="space-y-2">
                    {GYM_QUICK_IDEAS.filter((idea) => idea.mealType === group.category).map(
                      (idea) => {
                        const hits = detectAllergensInText(idea.name, activeAllergies);
                        return (
                          <div
                            key={idea.name}
                            className="p-3 rounded-xl bg-[#F8F9F5] dark:bg-[#141812] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{idea.name}</p>
                              <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                                {idea.calories} kcal · {idea.proteinG}g P · {idea.carbsG}g C
                              </p>
                              {hits.length > 0 && (
                                <p className="text-[11px] text-[#D6503B]">
                                  Contains: {hits.join(', ')}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAddMeal({
                                  name: idea.name,
                                  mealType: idea.mealType,
                                  servingLabel: idea.servingLabel,
                                  calories: idea.calories,
                                  proteinG: idea.proteinG,
                                  carbsG: idea.carbsG,
                                  fatsG: idea.fatsG,
                                  fiberG: idea.fiberG,
                                  dataSource: idea.dataSource,
                                });
                                showToast(`Logged "${idea.name}" as ${idea.mealType}.`);
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold shrink-0"
                            >
                              Add
                            </button>
                          </div>
                        );
                      },
                    )}
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: MEAL PLANNER */}
      {tab === 'planner' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]">
              {(
                [
                  ['daily', 'Daily Plan'],
                  ['weekly', 'Weekly Plan'],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setPlannerScope(sc)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                    plannerScope === sc
                      ? 'bg-[#6F9E3C] text-white shadow-sm'
                      : 'text-[#596054] dark:text-[#9CA594]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setPlanScope(plannerScope);
                setShowPlanModal(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New planned meal
            </button>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-center space-y-2">
              <p className="text-sm font-semibold">No {plannerScope} meals planned yet</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Create a reusable template to plan calories, macros, and prep time ahead.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPlans.map((plan) => {
                const allergyHits = detectAllergensInText(plan.title, activeAllergies);
                return (
                  <article
                    key={plan.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                          {plan.dayOfWeek} · {plan.mealType} · {plan.prepMinutes} min
                        </p>
                        <button
                          type="button"
                          aria-label={`Delete plan ${plan.title}`}
                          onClick={() => onDeleteMealPlan(plan.id)}
                          className="text-[#787E73] hover:text-[#EF6C57]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h3 className="text-base font-bold leading-snug">{plan.title}</h3>
                      <p className="text-xs text-[#596054] dark:text-[#9CA594] tabular-nums">
                        {plan.calories} kcal · {plan.proteinG}g P · {plan.carbsG}g C · {plan.fatsG}g F
                        · {plan.fiberG ?? 0}g Fiber
                      </p>
                      <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">
                        {plan.dataSource === 'verified' ? 'Verified label data' : 'Estimated macros'}
                      </p>
                      {allergyHits.length > 0 && (
                        <p className="text-xs font-medium text-[#D6503B] dark:text-[#F79685] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          Allergy alert: {allergyHits.join(', ')}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAddMeal({
                          name: plan.title,
                          mealType: plan.mealType,
                          servingLabel: plan.servingLabel,
                          calories: plan.calories,
                          proteinG: plan.proteinG,
                          carbsG: plan.carbsG,
                          fatsG: plan.fatsG,
                          fiberG: plan.fiberG ?? 0,
                          dataSource: plan.dataSource ?? 'estimated',
                        });
                        showToast(`Logged "${plan.title}" to today's ${plan.mealType}.`);
                      }}
                      className="min-h-[42px] w-full rounded-xl bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3E20] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                      Log to today
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: NUTRITION SCANNER */}
      {tab === 'scanner' && (
        <NutritionScannerPanel
          dietaryPreference={user.dietaryPreference ?? 'balanced'}
          allergies={activeAllergies}
          pendingCapture={pendingCameraCapture}
          onBack={() => setTab('overview')}
          onLogScannedMeal={(entry) => {
            onAddMeal(entry);
            triggerHapticFeedback('habit');
            showToast(`Scanned & logged "${entry.name}" (${entry.calories} kcal).`);
          }}
        />
      )}

      {/* TAB 6: MEAL SCHEDULE */}
      {tab === 'schedule' && (
        <MealSchedulePanel
          todayIso={todayIso}
          user={user}
          meals={meals}
          onQuickAddSlot={(slot, dateIso) => {
            setSelectedScheduleDateIso(dateIso);
            setMealType(slot);
            setTab('diary');
            showToast(`Ready to add food to ${slot} (${dateIso}).`);
          }}
          onDeleteMeal={onDeleteMeal}
        />
      )}

      {/* MODAL: Create Planned Meal */}
      {showPlanModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create meal plan entry"
          onClick={() => setShowPlanModal(false)}
        >
          <form
            onSubmit={handleCreatePlan}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Planned Meal</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowPlanModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="plan-title" className="block text-xs font-semibold mb-1">
                Meal title
              </label>
              <input
                id="plan-title"
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder="e.g., Lentil & Grilled Paneer Bowl"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="plan-scope" className="block text-xs font-semibold mb-1">
                  Plan frequency
                </label>
                <select
                  id="plan-scope"
                  value={planScope}
                  onChange={(e) => setPlanScope(e.target.value as 'daily' | 'weekly')}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                >
                  <option value="daily">Daily (every day)</option>
                  <option value="weekly">Weekly (specific day)</option>
                </select>
              </div>
              {planScope === 'weekly' ? (
                <div>
                  <label htmlFor="plan-day" className="block text-xs font-semibold mb-1">
                    Day of week
                  </label>
                  <select
                    id="plan-day"
                    value={planDay}
                    onChange={(e) => setPlanDay(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="plan-prep" className="block text-xs font-semibold mb-1">
                    Prep time (min)
                  </label>
                  <input
                    id="plan-prep"
                    type="number"
                    value={planPrepMin}
                    onChange={(e) => setPlanPrepMin(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="plan-mealtype" className="block text-xs font-semibold mb-1">
                  Meal slot
                </label>
                <select
                  id="plan-mealtype"
                  value={planMealType}
                  onChange={(e) => setPlanMealType(e.target.value as MealType)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                >
                  {ALL_MEAL_CATEGORIES.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="plan-serving" className="block text-xs font-semibold mb-1">
                  Serving size
                </label>
                <input
                  id="plan-serving"
                  type="text"
                  value={planServing}
                  onChange={(e) => setPlanServing(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[
                ['plan-cal', 'kcal', planCal, setPlanCal, '520'],
                ['plan-p', 'Prot', planP, setPlanP, '38'],
                ['plan-c', 'Carbs', planC, setPlanC, '50'],
                ['plan-f', 'Fat', planF, setPlanF, '16'],
                ['plan-fib', 'Fiber', planFib, setPlanFib, '8'],
              ].map(([id, lbl, val, setter, ph]) => (
                <div key={id as string}>
                  <label htmlFor={id as string} className="block text-xs font-semibold mb-1">
                    {lbl as string}
                  </label>
                  <input
                    id={id as string}
                    type="number"
                    step="0.5"
                    value={val as string}
                    onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                    placeholder={ph as string}
                    className="w-full h-10 px-2 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['estimated', 'verified'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setPlanSource(src)}
                  className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                    planSource === src
                      ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                      : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73]'
                  }`}
                >
                  {src === 'verified' ? 'Verified label' : 'Estimated'}
                </button>
              ))}
            </div>

            {planError && (
              <p role="alert" className="text-xs font-medium text-[#EF6C57]">
                {planError}
              </p>
            )}

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold"
              >
                Save meal plan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Adjustable Nutrition Goals & Allergies */}
      {showGoalsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Adjust nutrition goals"
          onClick={() => setShowGoalsModal(false)}
        >
          <form
            onSubmit={handleSaveGoals}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Adjust Nutrition Goals</h2>
              <button
                type="button"
                aria-label="Close goals modal"
                onClick={() => setShowGoalsModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="adj-cal" className="block text-xs font-semibold mb-1">
                  Calories (kcal)
                </label>
                <input
                  id="adj-cal"
                  type="number"
                  value={goalCal}
                  onChange={(e) => setGoalCal(Number(e.target.value) || 0)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="adj-p" className="block text-xs font-semibold mb-1">
                  Protein (g)
                </label>
                <input
                  id="adj-p"
                  type="number"
                  value={goalP}
                  onChange={(e) => setGoalP(Number(e.target.value) || 0)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="adj-c" className="block text-xs font-semibold mb-1">
                  Carbs (g)
                </label>
                <input
                  id="adj-c"
                  type="number"
                  value={goalC}
                  onChange={(e) => setGoalC(Number(e.target.value) || 0)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="adj-f" className="block text-xs font-semibold mb-1">
                  Fats (g)
                </label>
                <input
                  id="adj-f"
                  type="number"
                  value={goalF}
                  onChange={(e) => setGoalF(Number(e.target.value) || 0)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="adj-fib" className="block text-xs font-semibold mb-1">
                  Fiber (g)
                </label>
                <input
                  id="adj-fib"
                  type="number"
                  value={goalFib}
                  onChange={(e) => setGoalFib(Number(e.target.value) || 0)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="adj-diet" className="block text-xs font-semibold mb-1">
                  Diet preference
                </label>
                <select
                  id="adj-diet"
                  value={goalDiet}
                  onChange={(e) => setGoalDiet(e.target.value as DietaryPreference)}
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                >
                  {DIETARY_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!safetyPreview.safe && safetyPreview.warning && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FFF5E4] dark:bg-[#2F2514] border border-[#E6A23C]/50 text-xs text-[#9C6110] dark:text-[#F2B857] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{safetyPreview.warning}</span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold">Food allergies &amp; exclusions</p>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ALLERGENS.map((allergen) => {
                  const selected = goalAllergies.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      onClick={() =>
                        setGoalAllergies((prev) =>
                          prev.includes(allergen)
                            ? prev.filter((a) => a !== allergen)
                            : [...prev, allergen],
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-[#FDECE9] dark:bg-[#331E1A] border-[#EF6C57] text-[#D6503B] dark:text-[#F79685]'
                          : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                      }`}
                    >
                      {allergen}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={customAllergyInput}
                onChange={(e) => setCustomAllergyInput(e.target.value)}
                placeholder="Add custom exclusions (comma separated)"
                className="w-full h-10 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs"
              />
            </div>

            {goalsError && (
              <p role="alert" className="text-xs font-medium text-[#EF6C57]">
                {goalsError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8ECE3] dark:border-[#2B3227]">
              <button
                type="button"
                onClick={resetGoalsToRecommended}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset estimate
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalsModal(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold"
                >
                  Save goals
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

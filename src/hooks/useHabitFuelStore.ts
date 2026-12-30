import { useCallback, useEffect, useState } from 'react';
import { buildSeedState } from '../data/seedData';
import type {
  FavoriteFood,
  Habit,
  HabitFuelState,
  MealEntry,
  MealPlanTemplate,
  ReminderItem,
  ThemeMode,
  UnitSystem,
  UserProfile,
} from '../types/habitfuel';
import { calculateDailyTargets, formatIsoDate } from '../utils/fitnessMath';
import { toggleHabitCheckInNoDuplicates } from '../utils/habitTracker';
import {
  buildDeduplicationKey,
  buildExampleDailySchedule,
  computeSnoozeUntilIso,
} from '../utils/reminderUtils';
import {
  evaluateAchievementBadges,
  mergeUnlockedAchievements,
} from '../utils/analyticsEngine';
import {
  resolveEffectiveTheme,
  resolvePreferences,
} from '../utils/settingsUtils';
import type { UserPreferences } from '../types/habitfuel';

const STORAGE_KEY = 'habitfuel_state_v5';
const THEME_MIGRATION_KEY = 'habitfuel_botanical_light_v1';

function loadInitialState(): { state: HabitFuelState; loadError: string | null } {
  const todayIso = formatIsoDate(new Date());
  const params = new URLSearchParams(window.location.search);
  const autoStart = params.get('autostart') === '1';

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HabitFuelState;
      if (parsed && parsed.user && Array.isArray(parsed.habits)) {
        let nextTheme = parsed.theme;
        if (!window.localStorage.getItem(THEME_MIGRATION_KEY)) {
          nextTheme = 'light';
          window.localStorage.setItem(THEME_MIGRATION_KEY, '1');
        }
        return {
          state: autoStart
            ? { ...parsed, theme: nextTheme, isAuthenticated: true, onboardingCompleted: true }
            : { ...parsed, theme: nextTheme },
          loadError: null,
        };
      }
    }
  } catch {
    return {
      state: buildSeedState(todayIso),
      loadError: 'Saved offline data could not be read and was restored to defaults.',
    };
  }

  const seeded = buildSeedState(todayIso);
  if (autoStart) {
    seeded.isAuthenticated = true;
    seeded.onboardingCompleted = true;
  }
  return { state: seeded, loadError: null };
}

export function useHabitFuelStore() {
  const [init] = useState(loadInitialState);
  const [state, setState] = useState<HabitFuelState>(init.state);
  const [isHydrating, setIsHydrating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(init.loadError);
  const todayIso = formatIsoDate(new Date());

  // Sync dark mode class on <html> including live system preference listener
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const effective = resolveEffectiveTheme(state.theme, mq.matches);
      if (effective === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };
    apply();
    if (state.theme === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [state.theme]);

  // Persist to localStorage on every state update
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setErrorBanner('Storage quota reached. Export a backup in Settings.');
    }
  }, [state]);

  // Persist newly unlocked achievements once with their first local ISO date (no duplicates)
  useEffect(() => {
    const evaluated = evaluateAchievementBadges(state, todayIso);
    const merged = mergeUnlockedAchievements(state.unlockedAchievements, evaluated, todayIso);
    if (merged) {
      setState((prev) => ({ ...prev, unlockedAchievements: merged }));
    }
  }, [state.habitLogs, state.meals, state.waterLogs, state.completedWorkoutDates, state.user.waterTargetMl, state.user.proteinTargetG, state.unlockedAchievements, todayIso]);

  const completeOnboarding = useCallback((profileUpdates: Partial<UserProfile>) => {
    setIsHydrating(true);
    setState((prev) => {
      const merged = { ...prev.user, ...profileUpdates };
      const targets = calculateDailyTargets({
        weightKg: merged.weightKg,
        heightCm: merged.heightCm,
        age: merged.age,
        sex: merged.sex,
        activityLevel: merged.activityLevel,
        goal: merged.fitnessGoal,
      });
      return {
        ...prev,
        isAuthenticated: true,
        onboardingCompleted: true,
        user: { ...merged, ...targets },
      };
    });
    window.setTimeout(() => setIsHydrating(false), 180);
  }, []);

  const signOut = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
      onboardingCompleted: false,
    }));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setUnits = useCallback((units: UnitSystem) => {
    setState((prev) => ({ ...prev, units }));
  }, []);

  const updateUserProfile = useCallback((updates: Partial<UserProfile>, recalcTargets = true) => {
    setState((prev) => {
      const merged = { ...prev.user, ...updates };
      if (recalcTargets) {
        const targets = calculateDailyTargets({
          weightKg: merged.weightKg,
          heightCm: merged.heightCm,
          age: merged.age,
          sex: merged.sex,
          activityLevel: merged.activityLevel,
          goal: merged.fitnessGoal,
        });
        return { ...prev, user: { ...merged, ...targets } };
      }
      return { ...prev, user: merged };
    });
  }, []);

  const toggleHabit = useCallback((habitId: string, dateIso: string = todayIso) => {
    setState((prev) => ({
      ...prev,
      habitLogs: toggleHabitCheckInNoDuplicates(prev.habitLogs, habitId, dateIso),
    }));
  }, [todayIso]);

  const addHabit = useCallback((input: Omit<Habit, 'id' | 'createdAt'>) => {
    const newHabit: Habit = {
      ...input,
      id: `h_${Date.now()}`,
      createdAt: todayIso,
    };
    setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
  }, [todayIso]);

  const updateHabit = useCallback((habitId: string, updates: Partial<Omit<Habit, 'id' | 'createdAt'>>) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, ...updates } : h)),
    }));
  }, []);

  const deleteHabit = useCallback((habitId: string) => {
    setState((prev) => {
      const cleanedLogs: Record<string, string[]> = {};
      for (const [date, ids] of Object.entries(prev.habitLogs)) {
        cleanedLogs[date] = ids.filter((id) => id !== habitId);
      }
      return {
        ...prev,
        habits: prev.habits.filter((h) => h.id !== habitId),
        habitLogs: cleanedLogs,
      };
    });
  }, []);

  const addMeal = useCallback((entry: Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'> & { dateIso?: string }) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newMeal: MealEntry = {
      id: `m_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      dateIso: entry.dateIso ?? todayIso,
      mealType: entry.mealType,
      name: entry.name.trim(),
      servingLabel: entry.servingLabel.trim() || '1 serving',
      calories: Math.round(entry.calories),
      proteinG: Math.round(entry.proteinG * 10) / 10,
      carbsG: Math.round(entry.carbsG * 10) / 10,
      fatsG: Math.round(entry.fatsG * 10) / 10,
      fiberG: Math.round(Math.max(0, entry.fiberG ?? 0) * 10) / 10,
      dataSource: entry.dataSource ?? 'estimated',
      loggedAt: time,
    };
    setState((prev) => ({ ...prev, meals: [newMeal, ...prev.meals] }));
  }, [todayIso]);

  const updateMeal = useCallback(
    (mealId: string, updates: Partial<Omit<MealEntry, 'id' | 'dateIso' | 'loggedAt'>>) => {
      setState((prev) => ({
        ...prev,
        meals: prev.meals.map((m) =>
          m.id !== mealId
            ? m
            : {
                ...m,
                ...updates,
                name: updates.name !== undefined ? updates.name.trim() : m.name,
                servingLabel:
                  updates.servingLabel !== undefined
                    ? updates.servingLabel.trim() || '1 serving'
                    : m.servingLabel,
                calories: updates.calories !== undefined ? Math.round(updates.calories) : m.calories,
                proteinG:
                  updates.proteinG !== undefined
                    ? Math.round(updates.proteinG * 10) / 10
                    : m.proteinG,
                carbsG:
                  updates.carbsG !== undefined ? Math.round(updates.carbsG * 10) / 10 : m.carbsG,
                fatsG: updates.fatsG !== undefined ? Math.round(updates.fatsG * 10) / 10 : m.fatsG,
                fiberG:
                  updates.fiberG !== undefined
                    ? Math.round(Math.max(0, updates.fiberG) * 10) / 10
                    : (m.fiberG ?? 0),
              },
        ),
      }));
    },
    [],
  );

  const deleteMeal = useCallback((mealId: string) => {
    setState((prev) => ({ ...prev, meals: prev.meals.filter((m) => m.id !== mealId) }));
  }, []);

  const addFavoriteFood = useCallback(
    (food: Omit<FavoriteFood, 'id' | 'createdAt'>) => {
      setState((prev) => {
        const exists = prev.favoriteFoods.some(
          (f) => f.name.trim().toLowerCase() === food.name.trim().toLowerCase(),
        );
        if (exists) return prev;
        return {
          ...prev,
          favoriteFoods: [
            {
              ...food,
              id: `fav_${Date.now()}`,
              name: food.name.trim(),
              createdAt: todayIso,
            },
            ...prev.favoriteFoods,
          ],
        };
      });
    },
    [todayIso],
  );

  const deleteFavoriteFood = useCallback((favoriteId: string) => {
    setState((prev) => ({
      ...prev,
      favoriteFoods: prev.favoriteFoods.filter((f) => f.id !== favoriteId),
    }));
  }, []);

  const addMealPlan = useCallback((plan: Omit<MealPlanTemplate, 'id'>) => {
    setState((prev) => ({
      ...prev,
      mealPlans: [
        {
          ...plan,
          id: `mp_${Date.now()}`,
          title: plan.title.trim(),
        },
        ...prev.mealPlans,
      ],
    }));
  }, []);

  const deleteMealPlan = useCallback((planId: string) => {
    setState((prev) => ({
      ...prev,
      mealPlans: prev.mealPlans.filter((p) => p.id !== planId),
    }));
  }, []);

  const addWater = useCallback((amountMl: number, label = 'Glass') => {
    if (amountMl <= 0) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      waterLogs: [
        {
          id: `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          dateIso: todayIso,
          amountMl: Math.round(amountMl),
          label,
          loggedAt: time,
        },
        ...prev.waterLogs,
      ],
    }));
  }, [todayIso]);

  const deleteWaterLog = useCallback((logId: string) => {
    setState((prev) => ({ ...prev, waterLogs: prev.waterLogs.filter((w) => w.id !== logId) }));
  }, []);

  const updateExerciseProgress = useCallback(
    (routineId: string, exerciseId: string, patch: { completedSets?: number; weightKg?: number }) => {
      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.map((routine) =>
          routine.id !== routineId
            ? routine
            : {
                ...routine,
                exercises: routine.exercises.map((ex) =>
                  ex.id !== exerciseId ? ex : { ...ex, ...patch },
                ),
              },
        ),
      }));
    },
    [],
  );

  const completeWorkout = useCallback((routineId: string) => {
    setState((prev) => ({
      ...prev,
      completedWorkoutDates: prev.completedWorkoutDates.includes(todayIso)
        ? prev.completedWorkoutDates
        : [...prev.completedWorkoutDates, todayIso],
      workouts: prev.workouts.map((r) =>
        r.id !== routineId
          ? r
          : {
              ...r,
              lastCompletedDate: todayIso,
              exercises: r.exercises.map((ex) => ({ ...ex, completedSets: ex.targetSets })),
            },
      ),
    }));
  }, [todayIso]);

  const resetWorkoutSets = useCallback((routineId: string) => {
    setState((prev) => ({
      ...prev,
      workouts: prev.workouts.map((r) =>
        r.id !== routineId
          ? r
          : { ...r, exercises: r.exercises.map((ex) => ({ ...ex, completedSets: 0 })) },
      ),
    }));
  }, []);

  const addReminder = useCallback((input: Omit<ReminderItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      reminders: [
        ...prev.reminders,
        { ...input, id: `r_${Date.now()}_${Math.floor(Math.random() * 1000)}` },
      ],
    }));
  }, []);

  const updateReminder = useCallback((reminderId: string, updates: Partial<Omit<ReminderItem, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === reminderId ? { ...r, ...updates } : r)),
    }));
  }, []);

  const toggleReminder = useCallback((reminderId: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId ? { ...r, enabled: !r.enabled } : r,
      ),
    }));
  }, []);

  const deleteReminder = useCallback((reminderId: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== reminderId),
    }));
  }, []);

  const snoozeReminder = useCallback((reminderId: string, minutes?: number) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => {
        if (r.id !== reminderId) return r;
        const snoozeMins = minutes ?? r.snoozeMinutes ?? 10;
        return {
          ...r,
          snoozedUntilIso: computeSnoozeUntilIso(Date.now(), snoozeMins),
        };
      }),
    }));
  }, []);

  const dismissReminder = useCallback(
    (reminderId: string, triggerDateIso: string = todayIso) => {
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id !== reminderId
            ? r
            : {
                ...r,
                snoozedUntilIso: undefined,
                lastTriggeredKey: buildDeduplicationKey(triggerDateIso, r.time),
              },
        ),
      }));
    },
    [todayIso],
  );

  const loadExampleReminders = useCallback(() => {
    const stamp = Date.now();
    const examples = buildExampleDailySchedule().map((item, idx) => ({
      ...item,
      id: `r_ex_${stamp}_${idx + 1}`,
    }));
    setState((prev) => ({
      ...prev,
      reminders: examples,
    }));
  }, []);

  const updatePreferences = useCallback((updates: Partial<UserPreferences>) => {
    setState((prev) => {
      const current = resolvePreferences(prev.preferences);
      const next: UserPreferences = {
        ...current,
        ...updates,
        dashboardCards: {
          ...current.dashboardCards,
          ...(updates.dashboardCards ?? {}),
        },
        customHabitCategories: updates.customHabitCategories ?? current.customHabitCategories,
      };
      // Keep coarse units flag synced with water/weight selection
      const nextUnits: UnitSystem =
        next.waterUnit === 'fl_oz' && next.weightUnit === 'lb' ? 'imperial' : 'metric';
      return { ...prev, preferences: next, units: nextUnits };
    });
  }, []);

  const importBackupState = useCallback((imported: HabitFuelState) => {
    setState({
      ...imported,
      isAuthenticated: true,
      onboardingCompleted: true,
      preferences: resolvePreferences(imported.preferences),
    });
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedState(todayIso);
    fresh.isAuthenticated = true;
    fresh.onboardingCompleted = true;
    fresh.theme = state.theme;
    fresh.units = state.units;
    setState(fresh);
  }, [todayIso, state.theme, state.units]);

  return {
    state,
    todayIso,
    isHydrating,
    errorBanner,
    dismissError: () => setErrorBanner(null),
    completeOnboarding,
    signOut,
    setTheme,
    setUnits,
    updatePreferences,
    importBackupState,
    updateUserProfile,
    toggleHabit,
    addHabit,
    updateHabit,
    deleteHabit,
    addMeal,
    updateMeal,
    deleteMeal,
    addFavoriteFood,
    deleteFavoriteFood,
    addMealPlan,
    deleteMealPlan,
    addWater,
    deleteWaterLog,
    updateExerciseProgress,
    completeWorkout,
    resetWorkoutSets,
    addReminder,
    updateReminder,
    toggleReminder,
    deleteReminder,
    snoozeReminder,
    dismissReminder,
    loadExampleReminders,
    resetDemoData,
  };
}

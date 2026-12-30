import { useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChefHat,
  Check,
  Droplets,
  Dumbbell,
  Flame,
  MoreHorizontal,
  Plus,
  ScanLine,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import type { AppSection, Habit, HabitFuelState } from '../types/habitfuel';
import {
  calculateCurrentStreak,
  calculateHabitProgress,
  calculateMacroTotals,
  getLastNDays,
} from '../utils/fitnessMath';
import { getMealPhoto, MEAL_MEDIA } from '../utils/mealMedia';
import { estimateBurnedCalories, getCalendarWeekDays } from '../utils/mealScannerUtils';
import {
  formatWaterWithUnit,
  getInitials,
  resolvePreferences,
} from '../utils/settingsUtils';
import type { AiCoachTab } from './AiCoachSheet';
import type { NutritionSubTab } from './NutritionView';
import { ProgressRing } from './ProgressRing';

interface HomeDashboardProps {
  state: HabitFuelState;
  todayIso: string;
  onNavigate: (section: AppSection) => void;
  onOpenNutritionTab?: (subTab: NutritionSubTab) => void;
  onDirectScan?: () => void;
  onOpenAiCoach?: (tab: AiCoachTab) => void;
  onToggleHabit: (habitId: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onAddWater: (amountMl: number, label: string) => void;
}

interface SwipeHabitItemProps {
  habit: Habit;
  done: boolean;
  onToggle: () => void;
  onDelete: () => void;
}

function SwipeHabitItem({ habit, done, onToggle, onDelete }: SwipeHabitItemProps) {
  const startX = useRef<number | null>(null);
  const [dragX, setDragX] = useState(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startX.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startX.current === null) return;
    const delta = Math.max(-96, Math.min(96, e.clientX - startX.current));
    setDragX(delta);
  };

  const handlePointerEnd = () => {
    if (startX.current === null) return;
    if (dragX > 64) {
      onToggle();
    } else if (dragX < -64) {
      onDelete();
    }
    startX.current = null;
    setDragX(0);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-between px-4 transition-colors ${
          dragX > 12
            ? 'bg-[#6F9E3C]/20'
            : dragX < -12
              ? 'bg-[#EF6C57]/20'
              : 'bg-transparent'
        }`}
      >
        <Check className={`w-4 h-4 text-[#6F9E3C] ${dragX > 18 ? 'opacity-100' : 'opacity-0'}`} />
        <Trash2 className={`w-4 h-4 text-[#EF6C57] ${dragX < -18 ? 'opacity-100' : 'opacity-0'}`} />
      </div>

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{ transform: `translateX(${dragX}px)` }}
        className="relative bg-[#F8F9F5] dark:bg-[#141812] transition-transform duration-150 select-none touch-pan-y rounded-2xl"
      >
        <button
          type="button"
          onClick={onToggle}
          className="w-full py-3.5 px-4 flex items-center justify-between gap-3 text-left rounded-2xl hover:bg-[#EDF5E3] dark:hover:bg-[#233018] transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
                done
                  ? 'bg-[#6F9E3C] border-[#6F9E3C] text-white hf-check-pop'
                  : 'border-[#CBD4C2] dark:border-[#394233]'
              }`}
              aria-hidden="true"
            >
              {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </span>
            <div className="min-w-0">
              <p
                className={`text-sm font-medium truncate ${
                  done
                    ? 'line-through text-[#787E73]'
                    : 'text-[#181A17] dark:text-[#F3F6EE]'
                }`}
              >
                {habit.title}
              </p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                {habit.category}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{habit.reminderTime}</span>
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-semibold shrink-0 ${
              done ? 'text-[#4E7725] dark:text-[#93C552]' : 'text-[#787E73] dark:text-[#9CA594]'
            }`}
          >
            {done ? 'Done' : 'Pending'}
          </span>
        </button>
      </div>
    </div>
  );
}

const FEATURED_MEAL_GRADIENTS = [
  'from-[#E4F6BD] to-[#CBEB91] text-[#181A17]',
  'from-[#FFF1B2] to-[#FFDB74] text-[#181A17]',
  'from-[#EDF5E3] to-[#D6EBB9] text-[#181A17]',
];

export function HomeDashboard({
  state,
  todayIso,
  onNavigate,
  onOpenNutritionTab,
  onDirectScan,
  onOpenAiCoach,
  onToggleHabit,
  onDeleteHabit,
  onAddWater,
}: HomeDashboardProps) {
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);

  const completedIds = state.habitLogs[todayIso] ?? [];
  const habitProgress = calculateHabitProgress(state.habits.length, completedIds.length);
  const activeMeals = state.meals.filter((m) => m.dateIso === selectedDateIso);
  const macros = calculateMacroTotals(activeMeals);
  const burnedKcal = estimateBurnedCalories(
    state.workouts,
    state.completedWorkoutDates,
    selectedDateIso,
    state.user.weightKg,
  );
  const activeWaterMl = state.waterLogs
    .filter((w) => w.dateIso === selectedDateIso)
    .reduce((sum, w) => sum + w.amountMl, 0);
  const streak = calculateCurrentStreak(state.habitLogs, todayIso, 1);

  const calorieTarget = Math.max(1, state.user.dailyCalorieTarget);
  const caloriePct = Math.min(100, Math.round((macros.calories / calorieTarget) * 100));
  const caloriesLeft = Math.max(0, state.user.dailyCalorieTarget - macros.calories);
  const proteinPct = Math.min(
    100,
    Math.round((macros.proteinG / Math.max(1, state.user.proteinTargetG)) * 100),
  );
  const proteinLeft = Math.max(0, Math.round(state.user.proteinTargetG - macros.proteinG));
  const waterPct = Math.min(
    100,
    Math.round((activeWaterMl / Math.max(1, state.user.waterTargetMl)) * 100),
  );

  const weekDays = getCalendarWeekDays(todayIso);
  const last7 = getLastNDays(todayIso, 7);
  const nextWorkout = state.workouts[0];
  const workoutDoneSets = nextWorkout
    ? nextWorkout.exercises.reduce((s, e) => s + e.completedSets, 0)
    : 0;
  const workoutTotalSets = nextWorkout
    ? nextWorkout.exercises.reduce((s, e) => s + e.targetSets, 0)
    : 1;
  const workoutPct = Math.round((workoutDoneSets / Math.max(1, workoutTotalSets)) * 100);

  const prefs = resolvePreferences(state.preferences);
  const cards = prefs.dashboardCards;
  const showRightStack = cards.streaks || cards.reminders;

  const upcomingReminders = state.reminders.filter((r) => r.enabled).slice(0, 4);
  const activeNotificationsCount = state.reminders.filter((r) => r.enabled).length;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const fallbackPhotos = [MEAL_MEDIA.oats, MEAL_MEDIA.salmon, MEAL_MEDIA.teriyaki, MEAL_MEDIA.salad];
  const usedPhotos = new Set<string>();
  const showcaseMeals =
    activeMeals.length > 0
      ? activeMeals.slice(0, 3).map((m) => {
          let img = getMealPhoto(m.name, m.mealType);
          if (usedPhotos.has(img)) {
            img = fallbackPhotos.find((candidate) => !usedPhotos.has(candidate)) ?? img;
          }
          usedPhotos.add(img);
          return {
            id: m.id,
            title: m.name,
            category: m.mealType,
            calories: m.calories,
            proteinG: m.proteinG,
            time: m.loggedAt,
            img,
          };
        })
      : [
          {
            id: 'idea-salmon',
            title: 'Salmon Poke Bowl',
            category: 'Breakfast',
            calories: 420,
            proteinG: 34,
            time: '07:00',
            img: MEAL_MEDIA.salmon,
          },
          {
            id: 'idea-oats',
            title: 'Protein Berry Oats',
            category: 'Snack',
            calories: 320,
            proteinG: 24,
            time: '10:30',
            img: MEAL_MEDIA.oats,
          },
          {
            id: 'idea-teriyaki',
            title: 'Chicken Teriyaki & Rice',
            category: 'Lunch',
            calories: 540,
            proteinG: 42,
            time: '13:00',
            img: MEAL_MEDIA.teriyaki,
          },
        ];

  const waveHeightPct = Math.max(18, Math.min(90, waterPct));

  return (
    <div className="space-y-6">
      {/* Greeting Header matching IMG_6499 Screen 1 */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Open profile and body analysis"
            className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
          >
            {state.user.avatarDataUrl ? (
              <img
                src={state.user.avatarDataUrl}
                alt={state.user.displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-[#E8ECE3] dark:border-[#2B3227]"
              />
            ) : (
              <span
                className="w-12 h-12 rounded-full text-white text-sm font-bold flex items-center justify-center shadow-sm"
                style={{ backgroundColor: state.user.avatarAccent ?? '#6F9E3C' }}
                aria-hidden="true"
              >
                {getInitials(state.user.displayName)}
              </span>
            )}
          </button>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#787E73] dark:text-[#9CA594]">{greeting}</p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight truncate text-[#181A17] dark:text-[#F3F6EE]">
              {state.user.displayName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenNutritionTab ? onOpenNutritionTab('schedule') : onNavigate('nutrition')
            }
            className="hidden sm:inline-flex min-h-[40px] px-4 rounded-full bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold text-[#181A17] dark:text-[#F3F6EE] items-center gap-1.5 hover:bg-[#EDF5E3] dark:hover:bg-[#233018] transition-colors"
          >
            <CalendarDays className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
            Plan Meal
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label={`Open reminders (${activeNotificationsCount} active)`}
            className="relative w-11 h-11 rounded-full bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-center text-[#181A17] dark:text-[#F3F6EE] hover:bg-[#EDF5E3] dark:hover:bg-[#233018] transition-colors shadow-[0_4px_14px_rgba(24,28,20,0.04)]"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {activeNotificationsCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#EF6C57]"
              />
            )}
          </button>
        </div>
      </header>

      {/* Interactive 7-Day Week Strip matching IMG_6499 Screen 1 */}
      <section
        aria-label="Weekly date selector"
        className="hf-card-surface rounded-[24px] p-3 sm:p-4"
      >
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDays.map((day) => {
            const selected = day.iso === selectedDateIso;
            const hasActivity =
              (state.habitLogs[day.iso]?.length ?? 0) > 0 ||
              state.meals.some((m) => m.dateIso === day.iso);
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setSelectedDateIso(day.iso)}
                aria-pressed={selected}
                aria-label={`${day.weekdayShort} ${day.dayNum}`}
                className="flex flex-col items-center gap-1.5 py-1 group"
              >
                <span
                  className={`text-[11px] font-medium ${
                    selected
                      ? 'text-[#4E7725] dark:text-[#93C552] font-semibold'
                      : 'text-[#787E73] dark:text-[#9CA594]'
                  }`}
                >
                  {day.weekdayShort}
                </span>
                <span
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-sm font-bold tabular-nums transition-all ${
                    selected
                      ? 'bg-[#6F9E3C] text-white shadow-[0_8px_18px_rgba(111,158,60,0.34)]'
                      : 'bg-[#F6F7F2] dark:bg-[#141812] text-[#181A17] dark:text-[#F3F6EE] group-hover:bg-[#EDF5E3] dark:group-hover:bg-[#233018]'
                  }`}
                >
                  {day.dayNum}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasActivity
                      ? selected
                        ? 'bg-[#6F9E3C]'
                        : 'bg-[#93C552]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Pastel Gradient Meal Strip matching IMG_6499 Screen 1 */}
      <section className="space-y-3" aria-label="Featured meals">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base sm:text-lg font-bold tracking-tight">
            {activeMeals.length > 1 ? "Today's Meals" : showcaseMeals[0]?.category || 'Breakfast'}
          </h2>
          <button
            type="button"
            onClick={() =>
              onOpenNutritionTab ? onOpenNutritionTab('schedule') : onNavigate('nutrition')
            }
            className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] hover:text-[#4E7725] dark:hover:text-[#93C552] flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0"
          >
            {showcaseMeals[0]?.time ?? '07:00'} · Schedule
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3.5 sm:overflow-visible sm:pb-0">
          {showcaseMeals.map((meal, idx) => (
            <button
              key={meal.id}
              type="button"
              onClick={() =>
                onOpenNutritionTab ? onOpenNutritionTab('schedule') : onNavigate('nutrition')
              }
              className={`min-w-[228px] sm:min-w-0 shrink-0 snap-start relative overflow-hidden rounded-[24px] p-3.5 sm:p-4 min-h-[108px] sm:min-h-[126px] bg-gradient-to-br ${
                FEATURED_MEAL_GRADIENTS[idx % FEATURED_MEAL_GRADIENTS.length]
              } text-left flex items-center justify-between gap-3 shadow-[0_8px_22px_rgba(24,28,20,0.06)] hover:shadow-[0_12px_28px_rgba(24,28,20,0.1)] transition-all group`}
            >
              <div className="min-w-0 flex-1 flex flex-col justify-between h-full gap-2 z-10">
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/85 text-[#4E7725] flex items-center justify-center shadow-sm">
                  <Utensils className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs sm:text-sm font-bold leading-snug line-clamp-2 text-[#181A17]">
                    {meal.title}
                  </p>
                  <p className="text-[11px] font-semibold text-[#4A5045] tabular-nums mt-0.5">
                    {meal.calories} kcal · {meal.proteinG}g P
                  </p>
                </div>
              </div>

              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden shrink-0 border-4 border-white/75 shadow-md bg-white/60">
                <img
                  src={meal.img}
                  alt={meal.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4-Up White Rounded-Square Quick Actions matching IMG_6499 Screen 1 */}
      <section className="grid grid-cols-4 gap-2.5 sm:gap-4" aria-label="Smart meal tools">
        <button
          type="button"
          onClick={() => onOpenAiCoach?.('ask')}
          className="relative hf-card-surface rounded-[22px] px-2 py-4 sm:p-4 flex flex-col items-center justify-center text-center gap-2 hover:border-[#6F9E3C]/70 transition-all active:scale-95"
        >
          <span className=" -top-2.5 px-2.5 py-0.5 rounded-full bg-[#6F9E3C] text-white text-[10px] font-bold tracking-tight shadow-sm absolute">
            New
          </span>
          <span className="w-11 h-11 rounded-2xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#93C552] flex items-center justify-center">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold leading-tight">Ask AI</p>
            <p className="hidden sm:block text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">
              Coach
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onDirectScan) {
              onDirectScan();
            } else {
              onOpenNutritionTab?.('scanner');
            }
          }}
          className="hf-card-surface rounded-[22px] px-2 py-4 sm:p-4 flex flex-col items-center justify-center text-center gap-2 hover:border-[#6F9E3C]/70 transition-all active:scale-95"
        >
          <span className="w-11 h-11 rounded-2xl bg-[#FFF4DC] dark:bg-[#332712] text-[#C9831C] dark:text-[#FBBF24] flex items-center justify-center">
            <ScanLine className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold leading-tight">Scan Meal</p>
            <p className="hidden sm:block text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">
              Photo macros
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenAiCoach?.('recipes')}
          className="hf-card-surface rounded-[22px] px-2 py-4 sm:p-4 flex flex-col items-center justify-center text-center gap-2 hover:border-[#6F9E3C]/70 transition-all active:scale-95"
        >
          <span className="w-11 h-11 rounded-2xl bg-[#FFF7DF] dark:bg-[#332C14] text-[#D97706] dark:text-[#FCD34D] flex items-center justify-center">
            <ChefHat className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold leading-tight">Recipes</p>
            <p className="hidden sm:block text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">
              High-protein
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenAiCoach?.('market')}
          className="hf-card-surface rounded-[22px] px-2 py-4 sm:p-4 flex flex-col items-center justify-center text-center gap-2 hover:border-[#6F9E3C]/70 transition-all active:scale-95"
        >
          <span className="w-11 h-11 rounded-2xl bg-[#FDECE8] dark:bg-[#361D19] text-[#D9533F] dark:text-[#FCA5A5] flex items-center justify-center">
            <ShoppingBasket className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold leading-tight">Market List</p>
            <p className="hidden sm:block text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">
              Groceries
            </p>
          </div>
        </button>
      </section>

      {/* Main Split: Today's Nutrition (IMG_6499 3-Ring Card + Breakdown) & Botanical Hydration + Workout */}
      <section className="grid lg:grid-cols-12 gap-5 items-stretch" aria-label="Daily nutrition and hydration">
        <div className="lg:col-span-7 hf-card-surface rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Today&apos;s Nutrition</h2>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                {selectedDateIso === todayIso ? 'Daily macro & hydration progress' : `Snapshot for ${selectedDateIso}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('nutrition')}
              aria-label="Open full nutrition view"
              className="w-9 h-9 rounded-full bg-[#F6F7F2] dark:bg-[#141812] hover:bg-[#EDF5E3] dark:hover:bg-[#233018] flex items-center justify-center text-[#787E73] dark:text-[#9CA594]"
            >
              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 3 Rounded Ring Tiles matching IMG_6499 Screen 1 */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {cards.protein && (
              <button
                type="button"
                onClick={() => onNavigate('nutrition')}
                className="p-3.5 sm:p-4 rounded-[22px] bg-[#F8F9F5] dark:bg-[#141812] hover:bg-[#EDF5E3]/70 dark:hover:bg-[#233018] flex flex-col items-center text-center gap-2 transition-colors"
              >
                <ProgressRing
                  value={proteinPct}
                  size={66}
                  strokeWidth={6}
                  gradient={['#E6A23C', '#F59E0B']}
                  label="Protein intake percentage"
                >
                  <span className="text-sm font-bold tabular-nums">{proteinPct}%</span>
                </ProgressRing>
                <span className="text-xs font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#E6A23C]" aria-hidden="true" />
                  Protein
                </span>
              </button>
            )}

            {cards.calories && (
              <button
                type="button"
                onClick={() => onNavigate('nutrition')}
                className="p-3.5 sm:p-4 rounded-[22px] bg-[#F8F9F5] dark:bg-[#141812] hover:bg-[#EDF5E3]/70 dark:hover:bg-[#233018] flex flex-col items-center text-center gap-2 transition-colors"
              >
                <ProgressRing
                  value={caloriePct}
                  size={66}
                  strokeWidth={6}
                  gradient={['#6F9E3C', '#93C552']}
                  label="Calories intake percentage"
                >
                  <span className="text-sm font-bold tabular-nums">{caloriePct}%</span>
                </ProgressRing>
                <span className="text-xs font-semibold flex items-center gap-1">
                  <Flame className="w-3 h-3 text-[#6F9E3C]" aria-hidden="true" />
                  Calories
                </span>
              </button>
            )}

            {cards.water && (
              <button
                type="button"
                onClick={() => onNavigate('hydration')}
                className="p-3.5 sm:p-4 rounded-[22px] bg-[#F8F9F5] dark:bg-[#141812] hover:bg-[#EDF5E3]/70 dark:hover:bg-[#233018] flex flex-col items-center text-center gap-2 transition-colors"
              >
                <ProgressRing
                  value={waterPct}
                  size={66}
                  strokeWidth={6}
                  gradient={['#82B84A', '#B7E187']}
                  label="Hydration percentage"
                >
                  <span className="text-sm font-bold tabular-nums">{waterPct}%</span>
                </ProgressRing>
                <span className="text-xs font-semibold flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-[#2D9CDB]" aria-hidden="true" />
                  Hydration
                </span>
              </button>
            )}
          </div>

          {/* Summary Breakdown Rows matching IMG_6499 Screen 1 */}
          <div className="divide-y divide-[#ECEFE7] dark:divide-[#2B3227]">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Calories &amp; Macros</p>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {macros.calories.toLocaleString()} kcal / {caloriesLeft.toLocaleString()} kcal left ·{' '}
                  {burnedKcal.toLocaleString()} burned
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onDirectScan ? onDirectScan() : onOpenNutritionTab?.('scanner')
                }
                className="min-h-[36px] px-3.5 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Meal Photo
              </button>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Protein Intake</p>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {Math.round(macros.proteinG)}g taken / {proteinLeft}g remaining
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAiCoach?.('insights')}
                className="min-h-[36px] px-3.5 rounded-full bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3D20] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                AI Insights
              </button>
            </div>

            <div className="pt-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Hydration Tracker</p>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {formatWaterWithUnit(activeWaterMl, prefs.waterUnit)} of{' '}
                  {formatWaterWithUnit(state.user.waterTargetMl, prefs.waterUnit)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddWater(250, 'Quick glass')}
                className="min-h-[36px] px-3.5 rounded-full bg-[#E8F4FA] hover:bg-[#D5ECF7] dark:bg-[#132A36] dark:hover:bg-[#193847] text-[#1D75B8] dark:text-[#67E8F9] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                250 ml
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Botanical Water Wave Vessel + Workout Card */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {cards.water && (
            <div className="relative overflow-hidden rounded-[28px] p-6 bg-gradient-to-br from-[#1C3826] via-[#152E32] to-[#11232C] border border-[#2B4939] text-white flex-1 flex flex-col justify-between min-h-[220px] shadow-[0_14px_34px_rgba(24,42,30,0.16)]">
              <div
                className="absolute inset-x-0 bottom-0 transition-all duration-700 ease-out pointer-events-none"
                style={{ height: `${waveHeightPct}%` }}
                aria-hidden="true"
              >
                <svg
                  className="absolute -top-6 left-0 w-[200%] h-7 hf-wave-svg text-[#38BDF8]/55 fill-current"
                  viewBox="0 0 1200 60"
                  preserveAspectRatio="none"
                >
                  <path d="M0,30 C150,60 350,0 600,30 C850,60 1050,0 1200,30 L1200,60 L0,60 Z" />
                </svg>
                <svg
                  className="absolute -top-4 left-0 w-[200%] h-6 hf-wave-svg-slow text-[#0284C7] fill-current"
                  viewBox="0 0 1200 60"
                  preserveAspectRatio="none"
                >
                  <path d="M0,24 C200,56 400,2 600,28 C800,54 1000,6 1200,24 L1200,60 L0,60 Z" />
                </svg>
                <div className="w-full h-full bg-gradient-to-b from-[#0284C7] to-[#0369A1]" />
              </div>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('hydration')}
                  className="flex items-center gap-2 text-xs font-semibold text-white/95 hover:text-white"
                >
                  <span className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
                    <Droplets className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                  </span>
                  Water Intake
                </button>
                <span className="text-xs font-bold tabular-nums text-white/90">{waterPct}%</span>
              </div>

              <div className="relative z-10 space-y-0.5 my-3">
                <p className="text-3xl sm:text-4xl font-bold tabular-nums tracking-tight">
                  {formatWaterWithUnit(activeWaterMl, prefs.waterUnit)}
                </p>
                <p className="text-xs text-white/80 tabular-nums">
                  Goal {formatWaterWithUnit(state.user.waterTargetMl, prefs.waterUnit)}
                </p>
              </div>

              <div className="relative z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddWater(250, 'Quick glass')}
                  className="flex-1 min-h-[42px] rounded-full bg-white/22 hover:bg-white/30 backdrop-blur-md text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add 250 ml
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('hydration')}
                  aria-label="Open hydration tracker"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center transition-colors shrink-0"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {cards.workout && (
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="hf-card-surface rounded-[26px] p-5 flex items-center justify-between gap-4 text-left hover:border-[#6F9E3C]/65 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-12 h-12 rounded-2xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#93C552] flex items-center justify-center shrink-0">
                  <Dumbbell className="w-6 h-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">
                    Active Workout
                  </p>
                  <p className="text-sm font-bold truncate mt-0.5">
                    {nextWorkout ? nextWorkout.name.split('—')[0].trim() : 'Rest day'}
                  </p>
                  <p className="text-xs text-[#4E7725] dark:text-[#93C552] font-semibold tabular-nums mt-0.5">
                    {workoutDoneSets}/{workoutTotalSets} sets completed
                  </p>
                </div>
              </div>
              <ProgressRing
                value={workoutPct}
                size={54}
                strokeWidth={5.5}
                gradient={['#6F9E3C', '#93C552']}
                label="Workout progress"
              >
                <span className="text-[11px] font-bold tabular-nums">{workoutPct}%</span>
              </ProgressRing>
            </button>
          )}
        </div>
      </section>

      {/* Main Split: Daily Habits + Streak Rings & Timeline Reminders */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section
          className={`${
            showRightStack ? 'lg:col-span-7' : 'lg:col-span-12'
          } hf-card-surface rounded-[28px] p-6 space-y-4`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Today&apos;s Habits</h2>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                {habitProgress.percent}% complete ({completedIds.length} of {state.habits.length}) ·
                Tap or swipe right
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Manage
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {state.habits.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-semibold">No habits scheduled</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Add your first routine using the + button.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {state.habits.map((habit) => (
                <SwipeHabitItem
                  key={habit.id}
                  habit={habit}
                  done={completedIds.includes(habit.id)}
                  onToggle={() => onToggleHabit(habit.id)}
                  onDelete={() => onDeleteHabit(habit.id)}
                />
              ))}
            </div>
          )}
        </section>

        {showRightStack && (
          <div className="lg:col-span-5 space-y-5">
            {cards.streaks && (
              <section className="hf-card-surface rounded-[28px] p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold">Weekly Streak Rings</h2>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      {streak} consecutive active days
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('insights')}
                    className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    Insights
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {last7.map((iso) => {
                    const count = state.habitLogs[iso]?.length ?? 0;
                    const pct =
                      state.habits.length > 0
                        ? Math.min(100, (count / state.habits.length) * 100)
                        : 0;
                    const dateObj = new Date(`${iso}T00:00:00`);
                    const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'narrow' });
                    const isToday = iso === todayIso;
                    return (
                      <div key={iso} className="flex flex-col items-center gap-1.5">
                        <ProgressRing
                          value={pct}
                          size={42}
                          strokeWidth={4.5}
                          gradient={isToday ? ['#6F9E3C', '#93C552'] : ['#82B84A', '#B7E187']}
                          label={`${iso}: ${Math.round(pct)}%`}
                        >
                          <span className="text-[11px] font-bold text-[#181A17] dark:text-[#F3F6EE]">
                            {weekday}
                          </span>
                        </ProgressRing>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {cards.reminders && (
              <section className="hf-card-surface rounded-[28px] p-6 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
                    <h2 className="text-base font-bold">Daily Timeline</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] hover:underline whitespace-nowrap shrink-0 min-h-[36px]"
                  >
                    Edit
                  </button>
                </div>

                {upcomingReminders.length === 0 ? (
                  <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                    All reminders are paused.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingReminders.map((rem) => (
                      <div key={rem.id} className="flex items-center gap-3.5">
                        <span className="w-12 text-xs font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594] shrink-0">
                          {rem.time}
                        </span>
                        <div className="flex-1 px-4 py-3 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] flex items-center justify-between gap-2 min-w-0">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{rem.label}</p>
                            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">
                              {rem.category}
                            </p>
                          </div>
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#6F9E3C] shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  ShieldCheck,
  Sparkles,
  Trophy,
  Utensils,
  Zap,
} from 'lucide-react';
import type { AnalyticsRange, HabitFuelState } from '../types/habitfuel';
import {
  computePeriodAnalytics,
  evaluateAchievementBadges,
  parseLocalDate,
} from '../utils/analyticsEngine';
import {
  formatVolume,
  getLastNDays,
  getMonthCalendarCells,
  shiftIsoDate,
} from '../utils/fitnessMath';
import { computeWeeklyStreakRings } from '../utils/habitTracker';

interface InsightsViewProps {
  state: HabitFuelState;
  todayIso: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RANGE_OPTIONS: Array<{ id: AnalyticsRange; label: string }> = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'all', label: 'All time' },
];

function MiniRing({
  percent,
  color,
  size = 52,
  strokeWidth = 5,
  children,
}: {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}) {
  const safePct = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (safePct / 100) * circ;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-[#E8ECE3] dark:text-[#2B3227]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums">
        {children ?? `${safePct}%`}
      </div>
    </div>
  );
}

function getBadgeIcon(id: string, className: string) {
  switch (id) {
    case 'ach_first_habit':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case 'ach_streak_3':
      return <Zap className={className} aria-hidden="true" />;
    case 'ach_streak_7':
      return <Flame className={className} aria-hidden="true" />;
    case 'ach_streak_14':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'ach_streak_30':
      return <Trophy className={className} aria-hidden="true" />;
    case 'ach_hydration_champion':
      return <Droplets className={className} aria-hidden="true" />;
    case 'ach_gym_consistency':
      return <Dumbbell className={className} aria-hidden="true" />;
    case 'ach_nutrition_master':
      return <Utensils className={className} aria-hidden="true" />;
    default:
      return <Award className={className} aria-hidden="true" />;
  }
}

export function InsightsView({ state, todayIso }: InsightsViewProps) {
  const [tab, setTab] = useState<'overview' | 'streaks' | 'calendar' | 'achievements'>('overview');
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [nutritionMetric, setNutritionMetric] = useState<'calories' | 'protein'>('calories');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [weekOffset, setWeekOffset] = useState(0);

  const todayDate = parseLocalDate(todayIso);
  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const analytics = useMemo(
    () => computePeriodAnalytics(state, todayIso, range),
    [state, todayIso, range],
  );

  const achievements = useMemo(
    () => evaluateAchievementBadges(state, todayIso),
    [state, todayIso],
  );
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const filteredBadges = achievements.filter((b) =>
    badgeFilter === 'all' ? true : badgeFilter === 'unlocked' ? b.unlocked : !b.unlocked,
  );

  const activeWeekStart = shiftIsoDate(todayIso, weekOffset * 7);
  const weeklyRings = useMemo(
    () => computeWeeklyStreakRings(state.habits, state.habitLogs, activeWeekStart, todayIso),
    [state.habits, state.habitLogs, activeWeekStart, todayIso],
  );

  const last7 = useMemo(() => getLastNDays(todayIso, 7), [todayIso]);
  const calendarCells = useMemo(() => getMonthCalendarCells(calYear, calMonth), [calYear, calMonth]);
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  // Chart scaling
  const buckets = analytics.chartBuckets;
  const nutritionTarget =
    nutritionMetric === 'calories' ? state.user.dailyCalorieTarget : state.user.proteinTargetG;
  const maxNutrition = Math.max(
    nutritionTarget,
    ...buckets.map((b) => (nutritionMetric === 'calories' ? b.caloriesAvg : b.proteinGAvg)),
    1,
  ) * 1.12;
  const nutritionTargetLineBottomPct = Math.min(96, Math.max(4, (nutritionTarget / maxNutrition) * 100));

  const maxWater = Math.max(
    state.user.waterTargetMl,
    ...buckets.map((b) => b.waterMlAvg),
    1,
  ) * 1.12;
  const waterTargetLineBottomPct = Math.min(96, Math.max(4, (state.user.waterTargetMl / maxWater) * 100));

  // Selected calendar day metrics
  const selectedDayHabitIds = Array.from(new Set(state.habitLogs[selectedDate] ?? []));
  const selectedDayWater = state.waterLogs
    .filter((w) => w.dateIso === selectedDate)
    .reduce((sum, w) => sum + w.amountMl, 0);
  const selectedDayMeals = state.meals.filter((m) => m.dateIso === selectedDate);
  const selectedDayCalories = selectedDayMeals.reduce((sum, m) => sum + m.calories, 0);
  const selectedDayProtein = Math.round(selectedDayMeals.reduce((sum, m) => sum + m.proteinG, 0) * 10) / 10;

  const recentDailyPoints = useMemo(
    () => [...analytics.dailyPoints].reverse().slice(0, range === '7d' ? 7 : 14),
    [analytics.dailyPoints, range],
  );

  const rangeLabel = RANGE_OPTIONS.find((r) => r.id === range)?.label ?? '7 days';

  const perfectDaysCount = useMemo(
    () =>
      analytics.dailyPoints.filter(
        (d) => d.scheduledHabits > 0 && d.completedHabits === d.scheduledHabits,
      ).length,
    [analytics.dailyPoints],
  );

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Analytics &amp; Achievements
            </h1>
            <p className="text-sm text-[#596054] dark:text-[#9CA594] mt-1">
              Real local statistics across habits, nutrition, hydration, workouts, and streaks.
            </p>
          </div>

          <div
            className="inline-flex p-1 rounded-xl bg-[#EDF2E7] dark:bg-[#141812] overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Analytics sections"
          >
            {(
              [
                ['overview', 'Overview'],
                ['streaks', 'Streaks'],
                ['calendar', 'Calendar'],
                ['achievements', 'Achievements'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === key
                    ? 'bg-white dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] shadow-sm'
                    : 'text-[#596054] dark:text-[#9CA594]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Range Switcher (7d / 30d / 90d / All time) */}
        {(tab === 'overview' || tab === 'streaks') && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1.5 flex-wrap"
              role="group"
              aria-label="Select analytics time range"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    range === opt.id
                      ? 'bg-[#6F9E3C] text-white shadow-sm'
                      : 'bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594] hover:border-[#6F9E3C]/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
              Showing {analytics.dayCount} day{analytics.dayCount === 1 ? '' : 's'}
              <span aria-hidden="true"> · </span>
              {analytics.dates[0]} to {analytics.dates.at(-1)}
            </p>
          </div>
        )}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Hero KPI Cards with Animated Progress Rings */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#6F9E3C]" aria-hidden="true" />
                  Habits completed
                </p>
                <p className="text-2xl font-bold tabular-nums">{analytics.totalCompletedHabits}</p>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  of {analytics.totalScheduledHabits} scheduled
                </p>
              </div>
              <MiniRing percent={analytics.habitCompletionPercent} color="#6F9E3C" size={58} />
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#2D9CDB]" aria-hidden="true" />
                  Water intake
                </p>
                <p className="text-2xl font-bold tabular-nums">
                  {formatVolume(analytics.totalWaterMl, state.units)}
                </p>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  Avg {formatVolume(analytics.avgWaterMl, state.units)}/day · {analytics.hydrationDaysMet} goal days
                </p>
              </div>
              <MiniRing
                percent={
                  state.user.waterTargetMl > 0
                    ? Math.round((analytics.avgWaterMl / state.user.waterTargetMl) * 100)
                    : 0
                }
                color="#2D9CDB"
                size={58}
              />
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-[#E6A23C]" aria-hidden="true" />
                  Nutrition avg
                </p>
                <p className="text-2xl font-bold tabular-nums">
                  {analytics.avgCalories} <span className="text-xs font-medium text-[#787E73]">kcal</span>
                </p>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums truncate">
                  {analytics.avgProteinG}g protein/day avg
                </p>
              </div>
              <MiniRing
                percent={
                  state.user.proteinTargetG > 0
                    ? Math.round((analytics.avgProteinG / state.user.proteinTargetG) * 100)
                    : 0
                }
                color="#E6A23C"
                size={58}
              />
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594] flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-[#93C552]" aria-hidden="true" />
                  Workout consistency
                </p>
                <p className="text-2xl font-bold tabular-nums">
                  {analytics.workoutsCompleted} / {analytics.workoutTargetForRange}
                </p>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  Streak: {analytics.currentStreak}d (best {analytics.longestStreak}d)
                </p>
              </div>
              <MiniRing percent={analytics.workoutConsistencyPercent} color="#93C552" size={58} />
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Nutrition Calories / Protein Trend Chart */}
            <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    {nutritionMetric === 'calories' ? 'Calories Consumed' : 'Protein Consumption'}
                  </h2>
                  <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                    {rangeLabel} · Target:{' '}
                    {nutritionMetric === 'calories'
                      ? `${state.user.dailyCalorieTarget} kcal/day`
                      : `${state.user.proteinTargetG} g/day`}
                  </p>
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-[#EDF2E7] dark:bg-[#141812]">
                  <button
                    type="button"
                    onClick={() => setNutritionMetric('calories')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      nutritionMetric === 'calories'
                        ? 'bg-[#E6A23C] text-white'
                        : 'text-[#787E73] dark:text-[#9CA594]'
                    }`}
                  >
                    Calories
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutritionMetric('protein')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      nutritionMetric === 'protein'
                        ? 'bg-[#6F9E3C] text-white'
                        : 'text-[#787E73] dark:text-[#9CA594]'
                    }`}
                  >
                    Protein
                  </button>
                </div>
              </div>

              {/* Separate label row strictly above plot area so dashed target line never crosses numbers */}
              <div className="space-y-1.5 pt-2">
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
                >
                  {buckets.map((b) => {
                    const val = nutritionMetric === 'calories' ? b.caloriesAvg : b.proteinGAvg;
                    return (
                      <span
                        key={`${b.key}_lbl`}
                        className="text-[10px] font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594] truncate"
                      >
                        {val > 0 ? (nutritionMetric === 'calories' ? Math.round(val) : `${Math.round(val)}g`) : '–'}
                      </span>
                    );
                  })}
                </div>
                <div className="relative h-44 flex items-end gap-1.5 border-b border-[#E8ECE3] dark:border-[#2B3227]">
                  <div
                    className="absolute left-0 right-0 border-t border-dashed pointer-events-none"
                    style={{
                      bottom: `${nutritionTargetLineBottomPct}%`,
                      borderColor: nutritionMetric === 'calories' ? 'rgba(230,162,60,0.65)' : 'rgba(111,158,60,0.65)',
                    }}
                    aria-hidden="true"
                  />
                  {buckets.map((b) => {
                    const val = nutritionMetric === 'calories' ? b.caloriesAvg : b.proteinGAvg;
                    const hPct = val > 0 ? Math.max(5, Math.round((val / maxNutrition) * 100)) : 2;
                    return (
                      <div key={b.key} className="flex-1 h-full flex items-end justify-center">
                        <div
                          className={`w-full max-w-[38px] rounded-t-lg transition-all duration-500 ${
                            val === 0
                              ? 'bg-[#E8ECE3]/60 dark:bg-[#232920]/70'
                              : nutritionMetric === 'calories'
                                ? 'bg-gradient-to-t from-[#C78521] to-[#E6A23C]'
                                : 'bg-gradient-to-t from-[#6F9E3C] to-[#93C552]'
                          }`}
                          style={{ height: `${hPct}%` }}
                          title={b.tooltip}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
                >
                  {buckets.map((b) => (
                    <span
                      key={`${b.key}_axis`}
                      className="text-[10px] font-medium text-[#787E73] dark:text-[#9CA594] truncate"
                    >
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Hydration Volume Trend Chart */}
            <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
              <div>
                <h2 className="text-base font-bold">Hydration Consumption</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {rangeLabel} · Target: {formatVolume(state.user.waterTargetMl, state.units)}/day
                </p>
              </div>

              <div className="space-y-1.5 pt-2">
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
                >
                  {buckets.map((b) => (
                    <span
                      key={`${b.key}_wlbl`}
                      className="text-[10px] font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594] truncate"
                    >
                      {b.waterMlAvg > 0 ? `${(b.waterMlAvg / 1000).toFixed(1)}L` : '–'}
                    </span>
                  ))}
                </div>
                <div className="relative h-44 flex items-end gap-1.5 border-b border-[#E8ECE3] dark:border-[#2B3227]">
                  <div
                    className="absolute left-0 right-0 border-t border-dashed border-[#2D9CDB]/70 pointer-events-none"
                    style={{ bottom: `${waterTargetLineBottomPct}%` }}
                    aria-hidden="true"
                  />
                  {buckets.map((b) => {
                    const hPct =
                      b.waterMlAvg > 0 ? Math.max(5, Math.round((b.waterMlAvg / maxWater) * 100)) : 2;
                    const met = b.waterMlAvg >= state.user.waterTargetMl;
                    return (
                      <div key={b.key} className="flex-1 h-full flex items-end justify-center">
                        <div
                          className={`w-full max-w-[38px] rounded-t-lg transition-all duration-500 ${
                            b.waterMlAvg === 0
                              ? 'bg-[#E8ECE3]/60 dark:bg-[#232920]/70'
                              : met
                                ? 'bg-gradient-to-t from-[#1D75B8] to-[#56CCF2]'
                                : 'bg-[#2D9CDB]/65'
                          }`}
                          style={{ height: `${hPct}%` }}
                          title={`${b.label}: ${b.waterMlAvg} ml avg`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
                >
                  {buckets.map((b) => (
                    <span
                      key={`${b.key}_waxis`}
                      className="text-[10px] font-medium text-[#787E73] dark:text-[#9CA594] truncate"
                    >
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Habit Completion Rate Chart */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Habit Completion Trend</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {analytics.habitCompletionPercent}% overall completion across {rangeLabel.toLowerCase()}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#4E7725] dark:text-[#93C552] tabular-nums">
                {perfectDaysCount} perfect day{perfectDaysCount === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-1.5 pt-1">
              <div
                className="grid gap-1.5 text-center"
                style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
              >
                {buckets.map((b) => (
                  <span
                    key={`${b.key}_hlbl`}
                    className="text-[10px] font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594]"
                  >
                    {b.habitPercent}%
                  </span>
                ))}
              </div>
              <div className="h-36 flex items-end gap-1.5 border-b border-[#E8ECE3] dark:border-[#2B3227]">
                {buckets.map((b) => (
                  <div key={b.key} className="flex-1 h-full flex items-end justify-center">
                    <div
                      className={`w-full max-w-[44px] rounded-t-lg transition-all duration-500 ${
                        b.habitPercent === 0
                          ? 'bg-[#E8ECE3]/60 dark:bg-[#232920]/70'
                          : b.habitPercent >= 80
                            ? 'bg-gradient-to-t from-[#5E8930] to-[#93C552]'
                            : 'bg-gradient-to-t from-[#6F9E3C] to-[#2D9CDB]'
                      }`}
                      style={{ height: `${Math.max(4, b.habitPercent)}%` }}
                      title={b.tooltip}
                    />
                  </div>
                ))}
              </div>
              <div
                className="grid gap-1.5 text-center"
                style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
              >
                {buckets.map((b) => (
                  <span
                    key={`${b.key}_haxis`}
                    className="text-[10px] font-medium text-[#787E73] dark:text-[#9CA594] truncate"
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Daily Activity Summary Table */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
                <h2 className="text-base font-bold">Daily Activity Summary</h2>
              </div>
              <span className="text-xs text-[#787E73] dark:text-[#9CA594]">
                Click any row to inspect in Calendar
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8ECE3] dark:border-[#2B3227] text-left text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 px-3">Habits</th>
                    <th className="py-2.5 px-3">Water</th>
                    <th className="py-2.5 px-3">Calories</th>
                    <th className="py-2.5 px-3">Protein</th>
                    <th className="py-2.5 pl-3 text-right">Workout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                  {recentDailyPoints.map((pt) => (
                    <tr
                      key={pt.dateIso}
                      onClick={() => {
                        setSelectedDate(pt.dateIso);
                        const dt = parseLocalDate(pt.dateIso);
                        setCalYear(dt.getFullYear());
                        setCalMonth(dt.getMonth());
                        setTab('calendar');
                      }}
                      className="cursor-pointer hover:bg-[#F6F7F2] dark:hover:bg-[#232920] transition-colors"
                    >
                      <td className="py-3 pr-4 text-xs font-semibold tabular-nums whitespace-nowrap">
                        {pt.dateIso === todayIso ? `Today · ${pt.label}` : pt.label}
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums">
                        <span className="font-bold">{pt.completedHabits}/{pt.scheduledHabits}</span>{' '}
                        <span className="text-[#787E73] dark:text-[#9CA594]">({pt.habitPercent}%)</span>
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums text-[#1D75B8] dark:text-[#7AD3FA] font-medium">
                        {formatVolume(pt.waterMl, state.units)}
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums">
                        {pt.calories > 0 ? `${pt.calories} kcal` : '–'}
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums">
                        {pt.proteinG > 0 ? `${pt.proteinG} g` : '–'}
                      </td>
                      <td className="py-3 pl-3 text-right text-xs font-semibold">
                        {pt.workoutCompleted ? (
                          <span className="text-[#4E7725] dark:text-[#93C552]">Completed</span>
                        ) : (
                          <span className="text-[#787E73]">Rest</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* STREAKS TAB */}
      {tab === 'streaks' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-1">
              <p className="text-xs text-[#787E73] dark:text-[#9CA594] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#E6A23C]" aria-hidden="true" />
                Current streak
              </p>
              <p className="text-3xl font-bold tabular-nums">{analytics.currentStreak}d</p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-1">
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Longest streak</p>
              <p className="text-3xl font-bold tabular-nums text-[#6F9E3C] dark:text-[#93C552]">
                {analytics.longestStreak}d
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-1">
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Perfect days</p>
              <p className="text-3xl font-bold tabular-nums text-[#4E7725] dark:text-[#93C552]">
                {perfectDaysCount}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-1">
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Workouts logged</p>
              <p className="text-3xl font-bold tabular-nums">{state.completedWorkoutDates.length}</p>
            </div>
          </div>

          {/* Weekly Mon–Sun Streak Rings */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Weekly Streak Rings</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  {weeklyRings.weekLabel}
                  <span aria-hidden="true"> · </span>
                  {weeklyRings.completedDays} active · {weeklyRings.missedDays} missed
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => w - 1)}
                  aria-label="Previous week"
                  className="w-9 h-9 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                  disabled={weekOffset === 0}
                  aria-label="Next week"
                  className="w-9 h-9 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center">
              {weeklyRings.days.map((d) => {
                const ringColor =
                  d.state === 'complete'
                    ? '#6F9E3C'
                    : d.state === 'today'
                      ? '#93C552'
                      : d.state === 'partial'
                        ? '#2D9CDB'
                        : d.state === 'missed'
                          ? '#EF6C57'
                          : '#787E73';
                return (
                  <div key={d.dateIso} className="flex flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">
                      {d.dayShort}
                    </span>
                    <MiniRing percent={d.percent} color={ringColor} size={48} strokeWidth={5}>
                      <span className="text-[10px] font-bold">{d.dayNumber}</span>
                    </MiniRing>
                    <span className="text-[10px] tabular-nums text-[#787E73] dark:text-[#9CA594]">
                      {d.completedCount}/{d.scheduledCount}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Habit-Specific Streaks */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <h2 className="text-lg font-bold">Habit-Specific Streaks</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {analytics.habitStreaks.map((hs) => (
                <div
                  key={hs.habitId}
                  className="p-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: hs.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-bold truncate">{hs.title}</span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-[#E6A23C] shrink-0">
                      {hs.currentStreak}d streak
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E8ECE3] dark:bg-[#2B3227] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${hs.completionPercent}%`,
                        backgroundColor: hs.color,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                    <span>
                      {hs.completedInRange}/{hs.scheduledInRange} in {rangeLabel.toLowerCase()} ({hs.completionPercent}%)
                    </span>
                    <span>Best: {hs.longestStreak}d</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 7-Day Consistency Matrix */}
          <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <h2 className="text-lg font-bold">7-Day Consistency Matrix</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8ECE3] dark:border-[#2B3227]">
                    <th className="text-left py-2.5 pr-4 text-xs font-semibold text-[#596054] dark:text-[#9CA594]">
                      Habit
                    </th>
                    {last7.map((iso) => (
                      <th
                        key={iso}
                        className="text-center py-2.5 px-2 text-xs font-semibold text-[#596054] dark:text-[#9CA594] tabular-nums"
                      >
                        {parseLocalDate(iso).toLocaleDateString('en-US', { weekday: 'narrow' })}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                  {state.habits.map((habit) => (
                    <tr key={habit.id}>
                      <td className="py-3 pr-4 text-xs font-medium whitespace-nowrap">
                        {habit.title}
                      </td>
                      {last7.map((iso) => {
                        const completed = (state.habitLogs[iso] ?? []).includes(habit.id);
                        return (
                          <td key={iso} className="py-3 px-2 text-center">
                            <span
                              className={`inline-block w-6 h-6 rounded-md ${
                                completed ? 'bg-[#6F9E3C]' : 'bg-[#EDF2E7] dark:bg-[#232920]'
                              }`}
                              title={`${habit.title} — ${iso}: ${completed ? 'Completed' : 'Missed'}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* CALENDAR TAB */}
      {tab === 'calendar' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-8 p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{monthLabel}</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="w-10 h-10 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="w-10 h-10 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-[#787E73] dark:text-[#9CA594]">
              {WEEKDAYS.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((iso, idx) => {
                if (!iso) return <div key={`blank_${idx}`} />;
                const count = new Set(state.habitLogs[iso] ?? []).size;
                const ratio = state.habits.length > 0 ? count / state.habits.length : 0;
                const dayNum = Number(iso.split('-')[2]);
                const isSelected = iso === selectedDate;
                const isPast = iso < todayIso;

                let cellBg = 'bg-[#F6F7F2] dark:bg-[#141812]';
                if (ratio >= 0.8) cellBg = 'bg-[#6F9E3C] text-white dark:bg-[#6F9E3C] dark:text-white';
                else if (ratio >= 0.4) cellBg = 'bg-[#B7E187]/65 text-[#2D4715] dark:bg-[#233018] dark:text-[#B7E187]';
                else if (ratio > 0) cellBg = 'bg-[#EAF6FD] text-[#1D75B8] dark:bg-[#142733] dark:text-[#7AD3FA]';
                else if (isPast) cellBg = 'bg-[#FEF2EE]/75 text-[#D6503B] dark:bg-[#381C18]/65 dark:text-[#F68E7C]';

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={`aspect-square rounded-xl flex items-center justify-center text-xs font-semibold tabular-nums transition-transform hover:scale-[1.03] ${cellBg} ${
                      isSelected ? 'ring-2 ring-[#6F9E3C]' : ''
                    }`}
                    aria-label={`${iso}: ${count} habits completed`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-[#787E73] dark:text-[#9CA594]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#6F9E3C]" /> 80%+
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#93C552]" /> 40–79%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#2D9CDB]" /> Started
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#EF6C57]/60" /> Missed
              </span>
            </div>
          </section>

          <aside className="lg:col-span-4 p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4 h-fit">
            <div>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Selected day</p>
              <h3 className="text-lg font-bold tabular-nums">{selectedDate}</h3>
            </div>
            <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227] text-sm">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#596054] dark:text-[#9CA594]">Habits completed</span>
                <span className="font-bold tabular-nums">
                  {selectedDayHabitIds.length}/{state.habits.length}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#596054] dark:text-[#9CA594]">Calories logged</span>
                <span className="font-bold tabular-nums">{selectedDayCalories} kcal</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#596054] dark:text-[#9CA594]">Protein logged</span>
                <span className="font-bold tabular-nums">{selectedDayProtein} g</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#596054] dark:text-[#9CA594]">Hydration</span>
                <span className="font-bold tabular-nums">
                  {formatVolume(selectedDayWater, state.units)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#596054] dark:text-[#9CA594]">Workout session</span>
                <span className="font-bold">
                  {state.completedWorkoutDates.includes(selectedDate) ? (
                    <span className="text-[#4E7725] dark:text-[#93C552]">Completed</span>
                  ) : (
                    'Rest day'
                  )}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ACHIEVEMENTS TAB */}
      {tab === 'achievements' && (
        <div className="space-y-5">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <MiniRing
                percent={Math.round((unlockedCount / Math.max(1, achievements.length)) * 100)}
                color="#6F9E3C"
                size={68}
                strokeWidth={7}
              >
                <span className="text-sm font-bold">{unlockedCount}/{achievements.length}</span>
              </MiniRing>
              <div>
                <h2 className="text-lg font-bold">Achievement Badges</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#6F9E3C]" aria-hidden="true" />
                  Unlocked once and persisted with original earn date — zero duplicates.
                </p>
              </div>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#EDF2E7] dark:bg-[#141812]">
              {(
                [
                  ['all', 'All'],
                  ['unlocked', 'Unlocked'],
                  ['locked', 'In progress'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBadgeFilter(key)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    badgeFilter === key
                      ? 'bg-[#6F9E3C] text-white'
                      : 'text-[#787E73] dark:text-[#9CA594]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredBadges.map((item) => {
              const pct = Math.min(100, Math.round((item.current / Math.max(1, item.target)) * 100));
              return (
                <article
                  key={item.id}
                  className={`p-5 rounded-3xl border space-y-4 transition-all ${
                    item.unlocked
                      ? 'bg-gradient-to-br from-[#EDF5E3] to-[#EAF6FD] dark:from-[#233018]/75 dark:to-[#142733]/60 border-[#93C552]/65'
                      : 'bg-white dark:bg-[#1C2119] border-[#E8ECE3] dark:border-[#2B3227]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        item.unlocked
                          ? 'bg-gradient-to-br from-[#6F9E3C] to-[#93C552] text-white shadow-sm'
                          : 'bg-[#EDF2E7] dark:bg-[#141812] text-[#787E73]'
                      }`}
                    >
                      {getBadgeIcon(item.id, 'w-6 h-6')}
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        item.unlocked
                          ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187]'
                          : 'bg-[#EDF2E7] dark:bg-[#141812] text-[#787E73] dark:text-[#9CA594]'
                      }`}
                    >
                      {item.unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">
                      {item.category}
                    </p>
                    <h3 className="text-base font-bold mt-0.5">{item.title}</h3>
                    <p className="text-xs text-[#596054] dark:text-[#C5CDBB] mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-semibold tabular-nums">
                      <span className="text-[#787E73] dark:text-[#9CA594]">
                        {item.unlockedDateIso ? `Earned ${item.unlockedDateIso}` : 'Progress'}
                      </span>
                      <span>
                        {item.current}/{item.target}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#E8ECE3] dark:bg-[#141812] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          item.unlocked
                            ? 'bg-gradient-to-r from-[#6F9E3C] to-[#93C552]'
                            : 'bg-gradient-to-r from-[#93C552] to-[#2D9CDB]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

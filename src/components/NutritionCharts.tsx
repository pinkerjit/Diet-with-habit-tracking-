import type { MealEntry } from '../types/habitfuel';
import { getLastNDays } from '../utils/fitnessMath';
import { calculateMacroDistribution, DAILY_MEAL_CATEGORIES, GYM_MEAL_CATEGORIES } from '../utils/nutritionMath';

interface NutritionChartsProps {
  todayIso: string;
  meals: MealEntry[];
  todayTotals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatsG: number;
    fiberG: number;
  };
  calorieTarget: number;
  proteinTargetG: number;
}

export function NutritionCharts({
  todayIso,
  meals,
  todayTotals,
  calorieTarget,
  proteinTargetG,
}: NutritionChartsProps) {
  const dist = calculateMacroDistribution(todayTotals);
  const last7 = getLastNDays(todayIso, 7);

  const dailySeries = last7.map((iso) => {
    const dayMeals = meals.filter((m) => m.dateIso === iso);
    const cals = dayMeals.reduce((sum, m) => sum + Math.round(m.calories), 0);
    const prot = Math.round(dayMeals.reduce((sum, m) => sum + m.proteinG, 0));
    const dateObj = new Date(`${iso}T00:00:00`);
    const label = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    return { iso, label, cals, prot, isToday: iso === todayIso };
  });

  const maxCal = Math.max(calorieTarget, ...dailySeries.map((d) => d.cals), 100);
  const todayMeals = meals.filter((m) => m.dateIso === todayIso);

  const slotData = [...DAILY_MEAL_CATEGORIES, ...GYM_MEAL_CATEGORIES].map((cat) => ({
    cat,
    cals: todayMeals.filter((m) => m.mealType === cat).reduce((s, m) => s + m.calories, 0),
  }));
  const maxSlot = Math.max(...slotData.map((s) => s.cals), 100);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pLen = (dist.proteinPct / 100) * circumference;
  const cLen = (dist.carbsPct / 100) * circumference;
  const fLen = (dist.fatsPct / 100) * circumference;

  return (
    <div className="grid lg:grid-cols-12 gap-5">
      {/* Macro Energy Split Donut Chart */}
      <section className="lg:col-span-5 hf-card-surface rounded-[28px] p-6 flex flex-col justify-between gap-5">
        <div>
          <h2 className="text-base font-bold">Macro Energy Split</h2>
          <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">
            Share of today&apos;s calories from protein, carbs, and fats
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 132 132"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label={`Macro split: ${dist.proteinPct}% protein, ${dist.carbsPct}% carbs, ${dist.fatsPct}% fats`}
            >
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                strokeWidth="16"
                className="stroke-[#ECEFE7] dark:stroke-[#2B3227]"
              />
              {dist.totalMacroCalories > 0 && (
                <>
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#E6A23C"
                    strokeWidth="16"
                    strokeDasharray={`${pLen} ${circumference - pLen}`}
                    strokeDashoffset="0"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#6F9E3C"
                    strokeWidth="16"
                    strokeDasharray={`${cLen} ${circumference - cLen}`}
                    strokeDashoffset={-pLen}
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#EF6C57"
                    strokeWidth="16"
                    strokeDasharray={`${fLen} ${circumference - fLen}`}
                    strokeDashoffset={-(pLen + cLen)}
                  />
                </>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-bold tabular-nums">{todayTotals.calories}</span>
              <span className="text-[11px] text-[#787E73] dark:text-[#9CA594]">kcal</span>
            </div>
          </div>

          <div className="space-y-3 w-full">
            {[
              { label: 'Protein', pct: dist.proteinPct, grams: todayTotals.proteinG, dot: 'bg-[#E6A23C]' },
              { label: 'Carbs', pct: dist.carbsPct, grams: todayTotals.carbsG, dot: 'bg-[#6F9E3C]' },
              { label: 'Fats', pct: dist.fatsPct, grams: todayTotals.fatsG, dot: 'bg-[#EF6C57]' },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 font-medium">
                  <span className={`w-2.5 h-2.5 rounded-full ${row.dot}`} aria-hidden="true" />
                  {row.label}
                </span>
                <span className="tabular-nums text-[#787E73] dark:text-[#9CA594]">
                  <strong className="text-[#181A17] dark:text-[#F3F6EE]">{row.pct}%</strong> ({Math.round(row.grams)} g)
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7-Day Calorie Pill Bar Chart */}
      <section className="lg:col-span-7 hf-card-surface rounded-[28px] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">7-Day Calorie Intake</h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5 tabular-nums">
              Target line: {calorieTarget.toLocaleString()} kcal · Protein goal: {proteinTargetG} g
            </p>
          </div>
        </div>

        <div className="relative h-44 pt-2">
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 border-t border-dashed border-[#6F9E3C]/55"
            style={{ bottom: `${Math.min(96, Math.round((calorieTarget / maxCal) * 82) + 16)}%` }}
          />
          <div className="h-full grid grid-cols-7 gap-2.5 items-end">
            {dailySeries.map((day) => {
              const heightPct = day.cals > 0 ? Math.max(10, Math.round((day.cals / maxCal) * 82)) : 4;
              return (
                <div key={day.iso} className="h-full flex flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594]">
                    {day.cals > 0 ? day.cals : '—'}
                  </span>
                  <div className="w-full max-w-[32px] flex-1 flex items-end">
                    <div
                      title={`${day.iso}: ${day.cals} kcal · ${day.prot}g protein`}
                      className={`w-full rounded-full transition-all duration-300 ${
                        day.isToday
                          ? 'bg-gradient-to-t from-[#6F9E3C] to-[#93C552]'
                          : 'bg-[#EDF5E3] dark:bg-[#233018]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday
                        ? 'text-[#4E7725] dark:text-[#93C552] font-bold'
                        : 'text-[#787E73] dark:text-[#9CA594]'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-[#ECEFE7] dark:border-[#2B3227] space-y-2.5">
          <p className="text-xs font-semibold text-[#787E73] dark:text-[#9CA594]">
            Today&apos;s Calories by Meal Slot
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5">
            {slotData.map((slot) => {
              const width = slot.cals > 0 ? Math.max(8, Math.round((slot.cals / maxSlot) * 100)) : 0;
              return (
                <div key={slot.cat} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate font-medium">{slot.cat}</span>
                    <span className="tabular-nums text-[#787E73] dark:text-[#9CA594] shrink-0">
                      {slot.cals}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#ECEFE7] dark:bg-[#2B3227] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        slot.cat.includes('workout') ? 'bg-[#E6A23C]' : 'bg-[#6F9E3C]'
                      }`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

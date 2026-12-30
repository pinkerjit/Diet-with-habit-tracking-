import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Utensils } from 'lucide-react';
import type { MealEntry, MealType, UserProfile } from '../types/habitfuel';
import { calculateMacroTotals } from '../utils/fitnessMath';
import {
  getCalendarWeekDays,
  groupMealsForSchedule,
  shiftIsoDate,
} from '../utils/mealScannerUtils';
import { ProgressRing } from './ProgressRing';

interface MealSchedulePanelProps {
  todayIso: string;
  user: UserProfile;
  meals: MealEntry[];
  onQuickAddSlot: (slot: MealType, dateIso: string) => void;
  onDeleteMeal: (mealId: string) => void;
}

export function MealSchedulePanel({
  todayIso,
  user,
  meals,
  onQuickAddSlot,
  onDeleteMeal,
}: MealSchedulePanelProps) {
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);

  const weekDays = getCalendarWeekDays(selectedDateIso);
  const monthLabel = weekDays[3]?.monthYearLabel || 'This Week';
  const dayMeals = meals.filter((m) => m.dateIso === selectedDateIso);
  const dayTotals = calculateMacroTotals(dayMeals);
  const slotGroups = groupMealsForSchedule(meals, selectedDateIso, user.dailyCalorieTarget);

  const proteinPct = Math.min(100, Math.round((dayTotals.proteinG / Math.max(1, user.proteinTargetG)) * 100));
  const caloriePct = Math.min(100, Math.round((dayTotals.calories / Math.max(1, user.dailyCalorieTarget)) * 100));
  const fatsPct = Math.min(100, Math.round((dayTotals.fatsG / Math.max(1, user.fatsTargetG)) * 100));

  return (
    <div className="space-y-6">
      {/* Month Header + 7-Day Interactive Calendar Strip matching IMG_6499 Screen 3 */}
      <section className="hf-card-surface rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setSelectedDateIso((prev) => shiftIsoDate(prev, -7))}
            className="w-10 h-10 rounded-full border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#262E22]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="text-center">
            <h2 className="text-base sm:text-lg font-bold">{monthLabel}</h2>
            {selectedDateIso !== todayIso && (
              <button
                type="button"
                onClick={() => setSelectedDateIso(todayIso)}
                className="text-xs font-semibold text-[#6F9E3C] dark:text-[#82B84A] hover:underline"
              >
                Jump to today
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setSelectedDateIso((prev) => shiftIsoDate(prev, 7))}
            className="w-10 h-10 rounded-full border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#262E22]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const selected = day.iso === selectedDateIso;
            const hasMeals = meals.some((m) => m.dateIso === day.iso);
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setSelectedDateIso(day.iso)}
                aria-pressed={selected}
                className={`py-2.5 px-1 rounded-2xl flex flex-col items-center gap-1 transition-colors ${
                  selected
                    ? 'bg-[#6F9E3C] text-white shadow-[0_6px_16px_rgba(111,158,60,0.3)]'
                    : 'bg-[#F8F9F5] dark:bg-[#141812] text-[#787E73] dark:text-[#9CA594] hover:bg-[#EDF5E3] dark:hover:bg-[#233018]'
                }`}
              >
                <span className="text-[11px] font-medium">{day.weekdayShort}</span>
                <span className="text-sm font-bold tabular-nums">{day.dayNum}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasMeals ? (selected ? 'bg-white' : 'bg-[#6F9E3C]') : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Nutrition Goal 3-Ring Overview matching IMG_6499 Screen 3 */}
      <section className="hf-card-surface rounded-[28px] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Daily Nutrition Goal</h2>
          <span className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
            {selectedDateIso}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] flex flex-col items-center text-center gap-2">
            <ProgressRing
              value={proteinPct}
              size={68}
              strokeWidth={7}
              gradient={['#E6A23C', '#F59E0B']}
              label="Schedule protein goal"
            >
              <span className="text-xs font-bold tabular-nums">{proteinPct}%</span>
            </ProgressRing>
            <div>
              <p className="text-xs font-semibold">Protein</p>
              <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                {Math.round(dayTotals.proteinG)}g/{user.proteinTargetG}g
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] flex flex-col items-center text-center gap-2">
            <ProgressRing
              value={caloriePct}
              size={68}
              strokeWidth={7}
              gradient={['#6F9E3C', '#93C552']}
              label="Schedule calories goal"
            >
              <span className="text-xs font-bold tabular-nums">{caloriePct}%</span>
            </ProgressRing>
            <div>
              <p className="text-xs font-semibold">Calories</p>
              <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                {dayTotals.calories}/{user.dailyCalorieTarget}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8F9F5] dark:bg-[#141812] flex flex-col items-center text-center gap-2">
            <ProgressRing
              value={fatsPct}
              size={68}
              strokeWidth={7}
              gradient={['#82B84A', '#B7E187']}
              label="Schedule fats goal"
            >
              <span className="text-xs font-bold tabular-nums">{fatsPct}%</span>
            </ProgressRing>
            <div>
              <p className="text-xs font-semibold">Fats</p>
              <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] tabular-nums">
                {Math.round(dayTotals.fatsG)}g/{user.fatsTargetG}g
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Time-Slotted Meal Schedule Cards with Inline + Add Food matching IMG_6499 Screen 3 */}
      <div className="grid md:grid-cols-2 gap-4">
        {slotGroups.map((group) => (
          <section
            key={group.slot}
            className="hf-card-surface rounded-[26px] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
                  {group.slot}
                </h3>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums mt-0.5">
                  <strong className="text-[#181A17] dark:text-[#F3F6EE]">{group.consumedKcal}</strong> /{' '}
                  {group.targetKcal} Kcal
                </p>
              </div>
              <button
                type="button"
                onClick={() => onQuickAddSlot(group.slot, selectedDateIso)}
                className="min-h-[36px] px-3.5 rounded-full bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2D3D20] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Food
              </button>
            </div>

            {group.items.length === 0 ? (
              <p className="text-xs text-[#787E73] dark:text-[#9CA594] py-2">
                No foods logged for {group.slot.toLowerCase()} on this day.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEFE7] dark:divide-[#2B3227]">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                        {item.servingLabel} · {item.proteinG}g P · {item.loggedAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold tabular-nums">
                        {item.calories} kcal
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => onDeleteMeal(item.id)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#787E73] hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

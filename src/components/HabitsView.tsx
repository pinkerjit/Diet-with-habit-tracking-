import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  BookOpen,
  Brain,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Sunrise,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import type {
  Habit,
  HabitCategory,
  HabitIconName,
  HabitScheduleType,
} from '../types/habitfuel';
import {
  calculateCurrentStreak,
  calculateLongestStreak,
  getLastNDays,
  shiftIsoDate,
  validateHabitInput,
} from '../utils/fitnessMath';
import {
  computeWeeklyStreakRings,
  formatSelectedDaysSummary,
  getHabitStatusForDate,
  getMondayOfWeek,
  isHabitScheduledOnDate,
} from '../utils/habitTracker';
import { ProgressRing } from './ProgressRing';

interface HabitsViewProps {
  habits: Habit[];
  habitLogs: Record<string, string[]>;
  todayIso: string;
  onToggleHabit: (habitId: string, dateIso: string) => void;
  onAddHabit: (habit: Omit<Habit, 'id' | 'createdAt'>) => void;
  onUpdateHabit: (habitId: string, updates: Partial<Omit<Habit, 'id' | 'createdAt'>>) => void;
  onDeleteHabit: (habitId: string) => void;
}

const CATEGORIES: HabitCategory[] = ['Fitness', 'Nutrition', 'Hydration', 'Recovery', 'Mindset'];

const ICON_OPTIONS: Array<{ key: HabitIconName; label: string; render: (cls: string) => ReactNode }> = [
  { key: 'sunrise', label: 'Sunrise', render: (c) => <Sunrise className={c} aria-hidden="true" /> },
  { key: 'droplets', label: 'Water', render: (c) => <Droplets className={c} aria-hidden="true" /> },
  { key: 'activity', label: 'Exercise', render: (c) => <Activity className={c} aria-hidden="true" /> },
  { key: 'dumbbell', label: 'Gym', render: (c) => <Dumbbell className={c} aria-hidden="true" /> },
  { key: 'utensils', label: 'Food', render: (c) => <Utensils className={c} aria-hidden="true" /> },
  { key: 'footprints', label: 'Walk', render: (c) => <Footprints className={c} aria-hidden="true" /> },
  { key: 'book', label: 'Read', render: (c) => <BookOpen className={c} aria-hidden="true" /> },
  { key: 'moon', label: 'Sleep', render: (c) => <Moon className={c} aria-hidden="true" /> },
  { key: 'brain', label: 'Mind', render: (c) => <Brain className={c} aria-hidden="true" /> },
  { key: 'stretch', label: 'Stretch', render: (c) => <Sparkles className={c} aria-hidden="true" /> },
  { key: 'heart', label: 'Health', render: (c) => <Heart className={c} aria-hidden="true" /> },
  { key: 'flame', label: 'Streak', render: (c) => <Flame className={c} aria-hidden="true" /> },
];

const COLOR_OPTIONS = [
  { hex: '#6F9E3C', label: 'Botanical olive' },
  { hex: '#2D9CDB', label: 'Hydration aqua' },
  { hex: '#93C552', label: 'Meadow leaf' },
  { hex: '#E6A23C', label: 'Warm amber' },
  { hex: '#EF6C57', label: 'Coral berry' },
  { hex: '#4E7725', label: 'Forest sage' },
  { hex: '#D97706', label: 'Honey gold' },
  { hex: '#0D9488', label: 'Teal fern' },
];

const DAY_CHIPS = [
  { num: 1, short: 'M', label: 'Monday' },
  { num: 2, short: 'T', label: 'Tuesday' },
  { num: 3, short: 'W', label: 'Wednesday' },
  { num: 4, short: 'T', label: 'Thursday' },
  { num: 5, short: 'F', label: 'Friday' },
  { num: 6, short: 'S', label: 'Saturday' },
  { num: 7, short: 'S', label: 'Sunday' },
];

function renderHabitIcon(icon: HabitIconName, className: string): ReactNode {
  return ICON_OPTIONS.find((i) => i.key === icon)?.render(className) ?? <Sparkles className={className} />;
}

export function HabitsView({
  habits,
  habitLogs,
  todayIso,
  onToggleHabit,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
}: HabitsViewProps) {
  const [weekStartIso, setWeekStartIso] = useState(() => getMondayOfWeek(todayIso));
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [statusFilter, setStatusFilter] = useState<'scheduled' | 'completed' | 'missed' | 'all'>('scheduled');
  const [showHistory, setShowHistory] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Fitness');
  const [icon, setIcon] = useState<HabitIconName>('dumbbell');
  const [color, setColor] = useState('#6F9E3C');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [targetLabel, setTargetLabel] = useState('1 completion');
  const [targetPerWeek, setTargetPerWeek] = useState(7);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [formError, setFormError] = useState<string | null>(null);

  const currentMonday = getMondayOfWeek(todayIso);
  const isCurrentWeek = weekStartIso === currentMonday;
  const weeklySummary = computeWeeklyStreakRings(habits, habitLogs, weekStartIso, todayIso);
  const currentStreak = calculateCurrentStreak(habitLogs, todayIso, 1);
  const bestStreak = calculateLongestStreak(habitLogs, 1);

  const todayScheduled = habits.filter((h) => isHabitScheduledOnDate(h, todayIso));
  const todayDoneIds = habitLogs[todayIso] ?? [];
  const todayPct =
    todayScheduled.length > 0
      ? Math.round((todayScheduled.filter((h) => todayDoneIds.includes(h.id)).length / todayScheduled.length) * 100)
      : 0;

  const selectedScheduled = habits.filter((h) => isHabitScheduledOnDate(h, selectedDate));
  const selectedDoneIds = habitLogs[selectedDate] ?? [];
  const selectedPct =
    selectedScheduled.length > 0
      ? Math.round(
          (selectedScheduled.filter((h) => selectedDoneIds.includes(h.id)).length / selectedScheduled.length) *
            100,
        )
      : 0;

  const visibleHabits = habits.filter((habit) => {
    const status = getHabitStatusForDate(habit, selectedDate, habitLogs, todayIso);
    if (statusFilter === 'all') return true;
    if (statusFilter === 'completed') return status === 'completed';
    if (statusFilter === 'missed') {
      return status === 'missed' || (selectedDate === todayIso && status === 'pending');
    }
    // scheduled
    return status !== 'unscheduled';
  });

  const missedCountSelected = habits.filter((h) => {
    const s = getHabitStatusForDate(h, selectedDate, habitLogs, todayIso);
    return s === 'missed';
  }).length;

  const historyDays = getLastNDays(todayIso, 14);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Fitness');
    setIcon('dumbbell');
    setColor('#6F9E3C');
    setScheduleType('daily');
    setSelectedDays([1, 2, 3, 4, 5, 6, 7]);
    setTargetLabel('30 min');
    setTargetPerWeek(7);
    setReminderTime('08:00');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingId(habit.id);
    setTitle(habit.title);
    setCategory(habit.category);
    setIcon(habit.icon);
    setColor(habit.color);
    setScheduleType(habit.scheduleType);
    setSelectedDays(habit.selectedDays);
    setTargetLabel(habit.targetLabel);
    setTargetPerWeek(habit.targetPerWeek);
    setReminderTime(habit.reminderTime);
    setFormError(null);
    setModalOpen(true);
  };

  const toggleDayChip = (dayNum: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayNum) ? prev.filter((d) => d !== dayNum) : [...prev, dayNum].sort((a, b) => a - b),
    );
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const effectiveDays = scheduleType === 'selected_days' ? selectedDays : [1, 2, 3, 4, 5, 6, 7];
    const effectiveFreq =
      scheduleType === 'daily'
        ? 7
        : scheduleType === 'selected_days'
          ? selectedDays.length
          : targetPerWeek;

    const check = validateHabitInput({ title, targetPerWeek: Math.max(1, effectiveFreq) });
    if (!check.valid) {
      setFormError(check.error ?? 'Check habit details.');
      return;
    }
    if (scheduleType === 'selected_days' && selectedDays.length === 0) {
      setFormError('Select at least one day of the week.');
      return;
    }
    if (!targetLabel.trim()) {
      setFormError('Enter a personal target (e.g., 30 min, 8 glasses).');
      return;
    }

    const payload = {
      title: title.trim(),
      category,
      icon,
      color,
      scheduleType,
      selectedDays: effectiveDays,
      targetLabel: targetLabel.trim(),
      targetPerWeek: effectiveFreq,
      reminderTime,
    };

    if (editingId) {
      onUpdateHabit(editingId, payload);
    } else {
      onAddHabit(payload);
    }
    setModalOpen(false);
  };

  const shiftWeek = (deltaWeeks: number) => {
    const nextMonday = shiftIsoDate(weekStartIso, deltaWeeks * 7);
    setWeekStartIso(nextMonday);
    if (nextMonday === currentMonday) {
      setSelectedDate(todayIso);
    } else {
      setSelectedDate(nextMonday);
    }
  };

  const selectedLabel =
    selectedDate === todayIso
      ? 'Today'
      : new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Daily Habit Tracker</h1>
          <p className="text-sm text-[#787E73] dark:text-[#9CA594] mt-1">
            One-tap check-ins, custom schedules, missed tracking, and weekly streak rings.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-5 rounded-full bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          New habit
        </button>
      </div>

      {/* Mon–Sun Weekly Streak Rings Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Weekly Streak Rings</h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
              {weeklySummary.weekLabel}
              <span aria-hidden="true"> · </span>
              Monday – Sunday
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={() => {
                  setWeekStartIso(currentMonday);
                  setSelectedDate(todayIso);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold mr-1"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={() => shiftWeek(-1)}
              aria-label="Previous week"
              className="w-10 h-10 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => shiftWeek(1)}
              disabled={isCurrentWeek}
              aria-label="Next week"
              className="w-10 h-10 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920] disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 7 Circular Indicators (Mon..Sun) */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {weeklySummary.days.map((day) => {
            const isSelected = day.dateIso === selectedDate;
            const ringGradient: [string, string] =
              day.state === 'complete'
                ? ['#6F9E3C', '#93C552']
                : day.state === 'missed'
                  ? ['#EF6C57', '#E6A23C']
                  : day.state === 'today'
                    ? ['#2D9CDB', '#6F9E3C']
                    : day.state === 'partial'
                      ? ['#E6A23C', '#93C552']
                      : ['#D7DDD0', '#D7DDD0'];

            return (
              <button
                key={day.dateIso}
                type="button"
                onClick={() => setSelectedDate(day.dateIso)}
                aria-label={`${day.dayShort} ${day.dayNumber}: ${day.completedCount}/${day.scheduledCount} completed`}
                className={`p-1.5 sm:p-2.5 rounded-2xl flex flex-col items-center gap-1.5 transition-colors ${
                  isSelected
                    ? 'bg-[#EDF5E3] dark:bg-[#233018] ring-2 ring-[#6F9E3C]'
                    : 'hover:bg-[#F6F7F2] dark:hover:bg-[#232920]'
                }`}
              >
                <span className="text-[11px] font-medium text-[#787E73] dark:text-[#9CA594]">
                  {day.dayShort}
                </span>
                <ProgressRing
                  value={day.percent}
                  size={44}
                  strokeWidth={4.5}
                  gradient={ringGradient}
                  trackClass="stroke-[#E8ECE3] dark:stroke-[#2B3227]"
                  label={`${day.dateIso} ${day.percent}%`}
                >
                  <span className="text-xs font-bold tabular-nums text-[#181A17] dark:text-[#F3F6EE]">
                    {day.dayNumber}
                  </span>
                </ProgressRing>
                <span className="text-[10px] font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594]">
                  {day.state === 'upcoming' ? '–' : `${day.percent}%`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Streak & Week Summary Stats */}
        <div className="pt-4 border-t border-[#E8ECE3] dark:border-[#2B3227] grid grid-cols-2 sm:grid-cols-5 gap-3 text-center sm:text-left">
          <div>
            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">Today</p>
            <p className="text-base font-bold tabular-nums text-[#2D9CDB]">{todayPct}%</p>
          </div>
          <div>
            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">Completed days</p>
            <p className="text-base font-bold tabular-nums text-[#6F9E3C] dark:text-[#93C552]">
              {weeklySummary.completedDays}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">Missed days</p>
            <p className="text-base font-bold tabular-nums text-[#EF6C57]">
              {weeklySummary.missedDays}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">Current streak</p>
            <p className="text-base font-bold tabular-nums text-[#4E7725] dark:text-[#B7E187]">{currentStreak} days</p>
          </div>
          <div>
            <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">Best streak</p>
            <p className="text-base font-bold tabular-nums text-[#E6A23C]">{bestStreak} days</p>
          </div>
        </div>
      </section>

      {/* Active Day Header + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold">{selectedLabel}</h2>
          <span className="text-xs font-medium text-[#787E73] dark:text-[#9CA594] tabular-nums">
            {selectedPct}% complete
            {missedCountSelected > 0 ? ` · ${missedCountSelected} missed` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['scheduled', 'Scheduled'],
              ['completed', 'Completed'],
              ['missed', 'Missed'],
              ['all', 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === key
                  ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187]'
                  : 'text-[#787E73] dark:text-[#9CA594] hover:bg-white dark:hover:bg-[#1C2119]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Habit Cards with One-Tap Check-In */}
      {visibleHabits.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-center space-y-2">
          <h3 className="text-base font-bold">No habits match this filter</h3>
          <p className="text-sm text-[#787E73] dark:text-[#9CA594]">
            Try switching filters or add a new custom habit for your routine.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3.5">
          {visibleHabits.map((habit) => {
            const status = getHabitStatusForDate(habit, selectedDate, habitLogs, todayIso);
            const done = status === 'completed';
            const isMissed = status === 'missed';

            return (
              <article
                key={habit.id}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Custom colored icon badge */}
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${habit.color}22`,
                      color: habit.color,
                    }}
                  >
                    {renderHabitIcon(habit.icon, 'w-5 h-5')}
                  </div>

                  <div className="min-w-0">
                    <h3
                      className={`text-sm font-bold truncate ${
                        done ? 'line-through text-[#787E73]' : 'text-[#181A17] dark:text-[#F3F6EE]'
                      }`}
                    >
                      {habit.title}
                    </h3>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] truncate mt-0.5 tabular-nums">
                      {habit.targetLabel}
                      <span aria-hidden="true"> · </span>
                      {formatSelectedDaysSummary(habit.scheduleType, habit.selectedDays, habit.targetPerWeek)}
                    </p>
                    <p
                      className={`text-[11px] font-semibold mt-0.5 ${
                        done
                          ? 'text-[#6F9E3C] dark:text-[#93C552]'
                          : isMissed
                            ? 'text-[#EF6C57]'
                            : 'text-[#787E73] dark:text-[#9CA594]'
                      }`}
                    >
                      {done
                        ? 'Completed'
                        : isMissed
                          ? 'Missed'
                          : status === 'unscheduled'
                            ? 'Not scheduled'
                            : 'Pending'}
                      <span aria-hidden="true" className="text-[#787E73]"> · </span>
                      <span className="text-[#787E73] dark:text-[#9CA594] tabular-nums">
                        {habit.reminderTime}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Actions: Edit, Delete, Prominent One-Tap Check-In */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(habit)}
                    aria-label={`Edit habit ${habit.title}`}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#787E73] dark:text-[#9CA594] hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(habit.id)}
                    aria-label={`Delete habit ${habit.title}`}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#787E73] dark:text-[#9CA594] hover:text-[#EF6C57] hover:bg-[#FDECE9] dark:hover:bg-[#331E1A]"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleHabit(habit.id, selectedDate)}
                    aria-label={`${done ? 'Undo check-in' : 'Check in'}: ${habit.title} on ${selectedDate}`}
                    className={`ml-1 w-11 h-11 rounded-full border-2 flex items-center justify-center transition-all duration-200 active:scale-90 ${
                      done
                        ? 'bg-[#6F9E3C] border-[#6F9E3C] text-white hf-check-pop'
                        : 'bg-transparent hover:bg-[#6F9E3C]/10'
                    }`}
                    style={!done ? { borderColor: habit.color, color: habit.color } : undefined}
                  >
                    <Check className={`w-5 h-5 ${done ? 'stroke-[3]' : 'stroke-[2] opacity-60'}`} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Historical Records Matrix Toggle */}
      <section className="rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
            <h2 className="text-base font-bold">14-Day Historical Records</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] text-xs font-semibold"
          >
            {showHistory ? 'Hide history' : 'View history'}
          </button>
        </div>

        {showHistory && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E8ECE3] dark:border-[#2B3227]">
                  <th className="text-left py-2 pr-3 font-semibold text-[#787E73] dark:text-[#9CA594]">
                    Habit
                  </th>
                  {historyDays.map((iso) => (
                    <th
                      key={iso}
                      className="text-center py-2 px-1 font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594]"
                    >
                      {Number(iso.split('-')[2])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                {habits.map((habit) => (
                  <tr key={habit.id}>
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{habit.title}</td>
                    {historyDays.map((iso) => {
                      const st = getHabitStatusForDate(habit, iso, habitLogs, todayIso);
                      return (
                        <td key={iso} className="py-2.5 px-1 text-center">
                          <span
                            title={`${habit.title} (${iso}): ${st}`}
                            className={`inline-block w-4 h-4 rounded-sm ${
                              st === 'completed'
                                ? 'bg-[#6F9E3C]'
                                : st === 'missed'
                                  ? 'bg-[#EF6C57]/65'
                                  : st === 'pending'
                                    ? 'bg-[#E6A23C]/50'
                                    : 'bg-[#E8ECE3] dark:bg-[#2B3227]'
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#787E73] dark:text-[#9CA594]">
              <span>Green: Completed</span>
              <span>Coral: Missed</span>
              <span>Amber: Pending today</span>
              <span>Stone: Off schedule</span>
            </div>
          </div>
        )}
      </section>

      {/* Create / Edit Habit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit habit' : 'Create custom habit'}
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingId ? 'Edit Habit' : 'Create Custom Habit'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close habit dialog"
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="hf-habit-name" className="block text-xs font-semibold mb-1.5">
                  Habit name
                </label>
                <input
                  id="hf-habit-name"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Cold shower, Take creatine"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hf-habit-cat" className="block text-xs font-semibold mb-1.5">
                    Category
                  </label>
                  <select
                    id="hf-habit-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as HabitCategory)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="hf-habit-time" className="block text-xs font-semibold mb-1.5">
                    Reminder time
                  </label>
                  <input
                    id="hf-habit-time"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="hf-habit-target" className="block text-xs font-semibold mb-1.5">
                  Personal target
                </label>
                <input
                  id="hf-habit-target"
                  type="text"
                  value={targetLabel}
                  onChange={(e) => setTargetLabel(e.target.value)}
                  placeholder="e.g., 30 min, 2.8 L, 20 pages"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                />
              </div>

              {/* Icon Picker */}
              <div>
                <p className="text-xs font-semibold mb-2">Choose icon</p>
                <div className="grid grid-cols-6 gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const active = icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIcon(opt.key)}
                        aria-label={`Icon ${opt.label}`}
                        className={`h-11 rounded-xl flex items-center justify-center border transition-colors ${
                          active
                            ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                            : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                        }`}
                      >
                        {opt.render('w-5 h-5')}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Picker */}
              <div>
                <p className="text-xs font-semibold mb-2">Choose color</p>
                <div className="flex flex-wrap gap-2.5">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.hex}
                      type="button"
                      onClick={() => setColor(opt.hex)}
                      aria-label={`Color ${opt.label}`}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform ${
                        color === opt.hex ? 'ring-2 ring-offset-2 ring-[#6F9E3C] dark:ring-offset-[#1C2119] scale-105' : ''
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    >
                      {color === opt.hex && <Check className="w-4 h-4 text-white stroke-[3]" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Schedule Type */}
              <div>
                <p className="text-xs font-semibold mb-2">Schedule</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['daily', 'Daily'],
                      ['weekly', 'Weekly'],
                      ['selected_days', 'Selected days'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setScheduleType(key)}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                        scheduleType === key
                          ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                          : 'border-[#DCE2D4] dark:border-[#2B3227]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {scheduleType === 'weekly' && (
                  <div className="mt-3">
                    <label htmlFor="hf-weekly-target" className="block text-xs mb-1">
                      Target days per week ({targetPerWeek}x)
                    </label>
                    <input
                      id="hf-weekly-target"
                      type="range"
                      min={1}
                      max={7}
                      value={targetPerWeek}
                      onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                      className="w-full accent-[#6F9E3C]"
                    />
                  </div>
                )}

                {scheduleType === 'selected_days' && (
                  <div className="mt-3 grid grid-cols-7 gap-1.5">
                    {DAY_CHIPS.map((d) => {
                      const active = selectedDays.includes(d.num);
                      return (
                        <button
                          key={d.num}
                          type="button"
                          onClick={() => toggleDayChip(d.num)}
                          aria-label={d.label}
                          aria-pressed={active}
                          className={`h-10 rounded-xl text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[#6F9E3C] text-white'
                              : 'bg-[#F6F7F2] dark:bg-[#141812] text-[#787E73] dark:text-[#9CA594]'
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#EF6C57]">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E8ECE3] dark:border-[#2B3227]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold"
              >
                {editingId ? 'Save changes' : 'Create habit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

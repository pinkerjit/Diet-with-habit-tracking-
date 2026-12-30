import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  Info,
  Plus,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { ReminderItem, WaterLog } from '../types/habitfuel';
import { triggerHapticFeedback } from '../utils/celebration';
import { getLastNDays, getMonthCalendarCells } from '../utils/fitnessMath';
import {
  computeWeeklyHydrationAnalytics,
  DEFAULT_QUICK_WATER_OPTIONS,
  findLastWaterLogForDate,
  formatLitersShort,
  formatMlAndLiters,
  parseCustomWaterInput,
  summarizeHydrationForDate,
} from '../utils/hydrationMath';

interface HydrationViewProps {
  todayIso: string;
  targetMl: number;
  waterLogs: WaterLog[];
  reminders: ReminderItem[];
  onAddWater: (amountMl: number, label: string) => void;
  onDeleteWaterLog: (id: string) => void;
  onUpdateTargetMl: (targetMl: number) => void;
  onAddReminder: (input: Omit<ReminderItem, 'id'>) => void;
  onToggleReminder: (reminderId: string) => void;
  onDeleteReminder: (reminderId: string) => void;
}

interface WaterDropBurst {
  id: number;
  xPct: number;
  delayMs: number;
  sizePx: number;
  ripplePct: number;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function HydrationView({
  todayIso,
  targetMl,
  waterLogs,
  reminders,
  onAddWater,
  onDeleteWaterLog,
  onUpdateTargetMl,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
}: HydrationViewProps) {
  const [tab, setTab] = useState<'tracker' | 'analytics' | 'reminders'>('tracker');
  const [customValue, setCustomValue] = useState('');
  const [customUnit, setCustomUnit] = useState<'ml' | 'l'>('ml');
  const [customLabel, setCustomLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; canUndo: boolean } | null>(null);
  const [dropBursts, setDropBursts] = useState<WaterDropBurst[]>([]);
  const [surfaceRippleTick, setSurfaceRippleTick] = useState(0);
  const burstSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const todayDate = new Date(`${todayIso}T00:00:00`);
  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [targetInput, setTargetInput] = useState(String(targetMl));

  const [remLabel, setRemLabel] = useState('');
  const [remTime, setRemTime] = useState('14:30');
  const [remError, setRemError] = useState<string | null>(null);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const t of activeTimers) {
        window.clearTimeout(t);
      }
    };
  }, []);

  const todaySummary = useMemo(
    () => summarizeHydrationForDate(waterLogs, todayIso, targetMl),
    [waterLogs, todayIso, targetMl],
  );
  const todayLogs = useMemo(
    () => waterLogs.filter((w) => w.dateIso === todayIso),
    [waterLogs, todayIso],
  );
  const latestTodayLog = useMemo(
    () => findLastWaterLogForDate(waterLogs, todayIso),
    [waterLogs, todayIso],
  );
  const remainingMl = Math.max(0, targetMl - todaySummary.totalMl);
  const weeklyAnalytics = useMemo(
    () => computeWeeklyHydrationAnalytics(waterLogs, todayIso, targetMl),
    [waterLogs, todayIso, targetMl],
  );

  // 16-week contribution heatmap grid
  const heatmapDays = useMemo(() => getLastNDays(todayIso, 112), [todayIso]);
  const heatmapWeeks = useMemo(() => {
    const cols: string[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      cols.push(heatmapDays.slice(i, i + 7));
    }
    return cols;
  }, [heatmapDays]);

  const hydrationStreak = useMemo(() => {
    let cur = 0;
    const rev = [...heatmapDays].reverse();
    for (const iso of rev) {
      const s = summarizeHydrationForDate(waterLogs, iso, targetMl);
      if (s.totalMl > 0) cur += 1;
      else if (iso !== todayIso) break;
    }
    let best = 0;
    let run = 0;
    for (const iso of heatmapDays) {
      const s = summarizeHydrationForDate(waterLogs, iso, targetMl);
      if (s.totalMl > 0) {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    return { cur, best };
  }, [heatmapDays, waterLogs, targetMl, todayIso]);

  const currentMonthTotalMl = useMemo(() => {
    const prefix = todayIso.slice(0, 7);
    return waterLogs
      .filter((w) => w.dateIso.startsWith(prefix))
      .reduce((sum, w) => sum + w.amountMl, 0);
  }, [waterLogs, todayIso]);

  const calendarCells = useMemo(() => getMonthCalendarCells(calYear, calMonth), [calYear, calMonth]);
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const selectedDaySummary = useMemo(
    () => summarizeHydrationForDate(waterLogs, selectedDateIso, targetMl),
    [waterLogs, selectedDateIso, targetMl],
  );
  const selectedDayLogs = useMemo(
    () => waterLogs.filter((w) => w.dateIso === selectedDateIso),
    [waterLogs, selectedDateIso],
  );
  const hydrationReminders = useMemo(
    () => reminders.filter((r) => r.category === 'Hydration'),
    [reminders],
  );
  const maxWeeklyMl = Math.max(targetMl, weeklyAnalytics.peakMl, 500);
  const waveHeightPct = Math.max(14, Math.min(92, todaySummary.percent));

  const consistencyLabel =
    weeklyAnalytics.goalMetDays >= 5
      ? 'Strong'
      : weeklyAnalytics.goalMetDays >= 3
        ? 'Steady'
        : 'Building';

  const triggerToast = (msg: string, canUndo = false) => {
    setToast({ msg, canUndo });
    const tid = window.setTimeout(() => setToast(null), 3200);
    timersRef.current.push(tid);
  };

  const spawnInteractiveDrops = (amountMl: number) => {
    const dropCount = amountMl >= 350 ? 4 : 3;
    const baseSeq = ++burstSeqRef.current;
    const newDrops: WaterDropBurst[] = Array.from({ length: dropCount }, (_, idx) => ({
      id: baseSeq * 10 + idx,
      xPct: 32 + idx * 14 + ((baseSeq + idx) % 3) * 3,
      delayMs: idx * 90,
      sizePx: amountMl >= 350 ? 14 : 11,
      ripplePct: waveHeightPct,
    }));

    setDropBursts((prev) => [...prev.slice(-8), ...newDrops]);
    setSurfaceRippleTick((t) => t + 1);

    const cleanupTimer = window.setTimeout(() => {
      const dropIds = new Set(newDrops.map((d) => d.id));
      setDropBursts((prev) => prev.filter((d) => !dropIds.has(d.id)));
    }, 1050);
    timersRef.current.push(cleanupTimer);
  };

  const handleQuickAdd = (ml: number, label: string) => {
    onAddWater(ml, label);
    triggerHapticFeedback('water');
    spawnInteractiveDrops(ml);
    triggerToast(`Added ${formatMlAndLiters(ml)} (${label}).`, true);
  };

  const handleUndoLast = () => {
    if (!latestTodayLog) return;
    onDeleteWaterLog(latestTodayLog.id);
    triggerHapticFeedback('tap');
    triggerToast(`Removed last entry: ${formatMlAndLiters(latestTodayLog.amountMl)}.`, false);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = parseCustomWaterInput(customValue, customUnit);
    if (!res.valid || !res.amountMl) {
      setError(res.error ?? 'Enter a valid water amount.');
      return;
    }
    const label = customLabel.trim() || 'Custom drink';
    onAddWater(res.amountMl, label);
    triggerHapticFeedback('water');
    spawnInteractiveDrops(res.amountMl);
    setCustomValue('');
    setCustomLabel('');
    setError(null);
    triggerToast(`Added ${formatMlAndLiters(res.amountMl)}.`, true);
  };

  const applyTargetValue = (val: number) => {
    const clamped = Math.max(1000, Math.min(6000, Math.round(val / 50) * 50));
    onUpdateTargetMl(clamped);
    setTargetInput(String(clamped));
  };

  const handleAddHydrationReminder = (e: FormEvent) => {
    e.preventDefault();
    if (!remLabel.trim()) {
      setRemError('Please enter a reminder label.');
      return;
    }
    onAddReminder({
      label: remLabel.trim(),
      category: 'Hydration',
      time: remTime,
      enabled: true,
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    });
    setRemLabel('');
    setRemError(null);
    triggerToast(`Hydration reminder scheduled for ${remTime}.`, false);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const dropFallDistancePx = Math.max(48, Math.round(((100 - waveHeightPct) / 100) * 210));

  return (
    <div className="space-y-6">
      {/* Header + Segmented Pill Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Stay hydrated</h1>
          <p className="text-sm text-[#787E73] dark:text-[#9CA594] mt-1">
            One-tap water check-ins, animated liquid fill, 16-week grid, and hydration reminders.
          </p>
        </div>

        <div
          className="inline-flex p-1 rounded-full bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] self-start sm:self-auto"
          role="tablist"
          aria-label="Hydration sections"
        >
          {(
            [
              ['tracker', 'Tracker'],
              ['analytics', 'Analytics & Grid'],
              ['reminders', 'Reminders'],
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
                  ? 'bg-[#2D9CDB] text-white shadow-sm'
                  : 'text-[#787E73] dark:text-[#9CA594] hover:text-[#181A17] dark:hover:text-[#F3F6EE]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#EAF6FD] dark:bg-[#132B3A] border border-[#2D9CDB]/40 text-[#1D75B8] dark:text-[#7AD3FA] text-sm font-medium flex items-center justify-between gap-3"
        >
          <span>{toast.msg}</span>
          {toast.canUndo && latestTodayLog && (
            <button
              type="button"
              onClick={handleUndoLast}
              className="text-xs font-bold underline flex items-center gap-1 shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              Undo
            </button>
          )}
        </div>
      )}

      {/* TAB 1: TRACKER DASHBOARD */}
      {tab === 'tracker' && (
        <div className="space-y-6">
          {/* 4 Summary Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5" aria-label="Hydration summary">
            <div className="hf-card-surface p-4 rounded-3xl">
              <p className="text-xs font-medium text-[#787E73] dark:text-[#9CA594]">Daily Target</p>
              <p className="text-xl font-bold tabular-nums mt-1">{targetMl.toLocaleString()} ml</p>
              <p className="text-xs text-[#2D9CDB] tabular-nums">
                {formatLitersShort(targetMl)}
              </p>
            </div>
            <div className="hf-card-surface p-4 rounded-3xl">
              <p className="text-xs font-medium text-[#787E73] dark:text-[#9CA594]">Consumed Today</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {todaySummary.totalMl.toLocaleString()} ml
              </p>
              <p className="text-xs text-[#2D9CDB] tabular-nums">
                {formatLitersShort(todaySummary.totalMl)}
              </p>
            </div>
            <div className="hf-card-surface p-4 rounded-3xl">
              <p className="text-xs font-medium text-[#787E73] dark:text-[#9CA594]">Remaining</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {remainingMl === 0 ? 'Goal met' : `${remainingMl.toLocaleString()} ml`}
              </p>
              <p className="text-xs text-[#6F9E3C] tabular-nums">
                {remainingMl === 0 ? '100%+ reached' : formatLitersShort(remainingMl)}
              </p>
            </div>
            <div className="hf-card-surface p-4 rounded-3xl">
              <p className="text-xs font-medium text-[#787E73] dark:text-[#9CA594]">Check-ins</p>
              <p className="text-xl font-bold tabular-nums mt-1">{todaySummary.checkIns}</p>
              <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Logged today</p>
            </div>
          </section>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Animated Wave & Interactive Droplet Hydration Vessel */}
            <section className="lg:col-span-5 space-y-4">
              <div
                data-testid="hydration-wave-tank"
                className="relative overflow-hidden rounded-[28px] p-6 bg-gradient-to-b from-[#152D2E] via-[#12221D] to-[#0D1613] border border-[#274139] text-white min-h-[304px] flex flex-col justify-between shadow-[0_18px_48px_rgba(45,156,219,0.16)]"
              >
                {/* Smooth Rising Wave Liquid Fill */}
                <div
                  data-testid="hydration-wave-fill"
                  className="absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-out pointer-events-none"
                  style={{ height: `${waveHeightPct}%` }}
                  aria-hidden="true"
                >
                  <div className="relative w-full h-full hf-wave-bob">
                    {/* Back crest wave */}
                    <svg
                      className="absolute -top-7 left-0 w-[200%] h-8 hf-wave-svg text-[#56CCF2]/55 fill-current"
                      viewBox="0 0 1200 60"
                      preserveAspectRatio="none"
                    >
                      <path d="M0,30 C150,55 300,5 600,30 C900,55 1050,5 1200,30 L1200,60 L0,60 Z" />
                    </svg>
                    {/* Front primary wave */}
                    <svg
                      className="absolute -top-4 left-0 w-[200%] h-7 hf-wave-svg-slow text-[#2D9CDB]/90 fill-current"
                      viewBox="0 0 1200 60"
                      preserveAspectRatio="none"
                    >
                      <path d="M0,26 C180,4 380,52 600,26 C820,4 1020,52 1200,26 L1200,60 L0,60 Z" />
                    </svg>
                    <div className="w-full h-full bg-gradient-to-b from-[#2D9CDB]/90 via-[#1D75B8] to-[#112A36]/95 relative overflow-hidden">
                      {/* Ambient rising micro bubbles */}
                      <span
                        className="absolute bottom-3 left-[22%] w-1.5 h-1.5 rounded-full bg-white/35 hf-water-bubble"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="absolute bottom-5 left-[54%] w-2 h-2 rounded-full bg-[#7AD3FA]/35 hf-water-bubble"
                        style={{ animationDelay: '900ms' }}
                      />
                      <span
                        className="absolute bottom-2 left-[78%] w-1.5 h-1.5 rounded-full bg-white/30 hf-water-bubble"
                        style={{ animationDelay: '1600ms' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Interactive Droplets & Surface Splash Ripples on Check-in */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                  {dropBursts.map((drop) => (
                    <div
                      key={drop.id}
                      data-testid="hydration-water-drop"
                      className="absolute top-6 hf-water-drop"
                      style={
                        {
                          left: `${drop.xPct}%`,
                          animationDelay: `${drop.delayMs}ms`,
                          '--drop-distance': `${dropFallDistancePx}px`,
                        } as CSSProperties
                      }
                    >
                      <svg
                        width={drop.sizePx}
                        height={Math.round(drop.sizePx * 1.45)}
                        viewBox="0 0 24 34"
                        fill="none"
                      >
                        <path
                          d="M12 1.5C12 1.5 22 14.2 22 22C22 27.5228 17.5228 32 12 32C6.47715 32 2 27.5228 2 22C2 14.2 12 1.5 12 1.5Z"
                          fill="#7AD3FA"
                          fillOpacity="0.95"
                        />
                        <circle cx="8.5" cy="21" r="2.2" fill="#EAF6FD" fillOpacity="0.7" />
                      </svg>
                    </div>
                  ))}

                  {surfaceRippleTick > 0 && dropBursts.length > 0 && (
                    <div
                      key={surfaceRippleTick}
                      data-testid="hydration-splash-ripple"
                      className="absolute left-1/2 w-24 h-6 rounded-full border-2 border-[#7AD3FA]/80 hf-water-splash"
                      style={{ bottom: `${waveHeightPct}%` }}
                    />
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white/95">
                    <span className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
                      <Droplets className="w-4 h-4 text-[#7AD3FA]" aria-hidden="true" />
                    </span>
                    Water intake
                  </span>
                  <span className="text-xs font-bold tabular-nums text-white/90">
                    Hydration {todaySummary.percent}%
                  </span>
                </div>

                <div className="relative z-10 space-y-1 my-6">
                  <p className="text-5xl font-bold tabular-nums tracking-tight">
                    {todaySummary.totalMl.toLocaleString()} ml
                  </p>
                  <p className="text-sm text-white/80 tabular-nums">
                    Goal {targetMl.toLocaleString()} ml ({formatLitersShort(targetMl)})
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(250, 'Quick glass')}
                    className="flex-1 min-h-[44px] rounded-full bg-white/22 hover:bg-white/30 backdrop-blur-md text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add 250 ml
                  </button>
                  <button
                    type="button"
                    onClick={handleUndoLast}
                    disabled={!latestTodayLog}
                    aria-label="Undo last water entry"
                    className="min-h-[44px] px-4 rounded-full bg-white/12 hover:bg-white/22 disabled:opacity-40 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Undo
                  </button>
                </div>
              </div>

              {/* Personal Target Customizer */}
              <div className="hf-card-surface p-5 rounded-[28px] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="water-goal-slider" className="text-xs font-semibold">
                    Personal daily target
                  </label>
                  <span className="text-xs font-bold tabular-nums text-[#2D9CDB]">
                    {formatMlAndLiters(targetMl)}
                  </span>
                </div>
                <input
                  id="water-goal-slider"
                  type="range"
                  min={1000}
                  max={5500}
                  step={50}
                  value={Math.min(5500, targetMl)}
                  onChange={(e) => applyTargetValue(Number(e.target.value))}
                  className="w-full accent-[#2D9CDB]"
                />
                <div className="flex items-center gap-2">
                  <label htmlFor="water-goal-input" className="sr-only">
                    Exact daily target in ml
                  </label>
                  <input
                    id="water-goal-input"
                    type="number"
                    min={1000}
                    max={6000}
                    step={50}
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="flex-1 h-10 px-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => applyTargetValue(Number(targetInput) || targetMl)}
                    className="h-10 px-4 rounded-full bg-[#2D9CDB] hover:bg-[#1D75B8] text-white text-xs font-bold transition-colors"
                  >
                    Set ml
                  </button>
                </div>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] leading-relaxed flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2D9CDB]" aria-hidden="true" />
                  <span>
                    There is no single universal target—individual fluid needs vary with climate,
                    body size, exercise, and diet. Adjust this goal freely to fit you.
                  </span>
                </p>
              </div>
            </section>

            {/* Right Column: Quick Add + Custom + Daily Water History */}
            <div className="lg:col-span-7 space-y-5">
              <section className="hf-card-surface p-6 rounded-[28px] space-y-4">
                <h2 className="text-lg font-bold">One-Tap Quick Add</h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {DEFAULT_QUICK_WATER_OPTIONS.map((item) => (
                    <button
                      key={item.ml}
                      type="button"
                      onClick={() => handleQuickAdd(item.ml, item.label)}
                      className="min-h-[76px] p-2.5 rounded-2xl bg-[#EAF6FD] hover:bg-[#D6EEFC] dark:bg-[#142733] dark:hover:bg-[#1A3444] border border-[#BBE4FA] dark:border-[#214559] transition-all active:scale-95 flex flex-col items-center justify-center gap-0.5"
                    >
                      <span className="text-sm font-bold tabular-nums text-[#1D75B8] dark:text-[#7AD3FA]">
                        +{item.ml} ml
                      </span>
                      <span className="text-[11px] text-[#596054] dark:text-[#9CA594]">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Custom Water Quantity Form */}
                <form
                  onSubmit={handleCustomSubmit}
                  className="pt-4 border-t border-[#E8ECE3] dark:border-[#2B3227] space-y-3"
                >
                  <p className="text-xs font-semibold">Custom water quantity</p>
                  <div className="grid sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-4">
                      <label htmlFor="custom-water-val" className="sr-only">
                        Custom water quantity
                      </label>
                      <input
                        id="custom-water-val"
                        type="number"
                        step={customUnit === 'l' ? '0.05' : '10'}
                        value={customValue}
                        onChange={(e) => setCustomValue(e.target.value)}
                        placeholder={customUnit === 'l' ? 'e.g., 0.75' : 'e.g., 400'}
                        className="w-full h-11 px-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3 inline-flex p-1 rounded-2xl bg-[#EDF2E7] dark:bg-[#141812]">
                      {(['ml', 'l'] as const).map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => setCustomUnit(unit)}
                          className={`flex-1 h-9 rounded-xl text-xs font-bold transition-colors ${
                            customUnit === unit
                              ? 'bg-white dark:bg-[#2D9CDB] text-[#1D75B8] dark:text-white shadow-sm'
                              : 'text-[#787E73] dark:text-[#9CA594]'
                          }`}
                        >
                          {unit === 'l' ? 'Litres' : 'ml'}
                        </button>
                      ))}
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="custom-water-label" className="sr-only">
                        Drink label
                      </label>
                      <input
                        id="custom-water-label"
                        type="text"
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        placeholder="Label (optional)"
                        className="w-full h-11 px-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="w-full h-11 rounded-full bg-[#2D9CDB] hover:bg-[#1D75B8] text-white text-sm font-bold flex items-center justify-center gap-1 transition-colors"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                  </div>
                  {error && (
                    <p role="alert" className="text-xs font-medium text-[#D6503B]">
                      {error}
                    </p>
                  )}
                </form>
              </section>

              {/* Today's Water History */}
              <section className="hf-card-surface p-6 rounded-[28px] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">Daily Water History</h2>
                  <span className="text-xs font-semibold tabular-nums text-[#787E73] dark:text-[#9CA594]">
                    {todaySummary.checkIns} check-ins
                  </span>
                </div>

                {todayLogs.length === 0 ? (
                  <p className="py-6 text-sm text-[#787E73] dark:text-[#9CA594]">
                    No water logged today yet. Tap any quick-add button above to record your first
                    drink.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                    {todayLogs.map((entry) => (
                      <div key={entry.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-[#2D9CDB]/15 text-[#1D75B8] dark:text-[#7AD3FA] flex items-center justify-center shrink-0">
                            <Droplets className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{entry.label}</p>
                            <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                              {entry.loggedAt}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold tabular-nums">
                            {formatMlAndLiters(entry.amountMl)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteWaterLog(entry.id)}
                            aria-label={`Remove ${entry.amountMl}ml ${entry.label}`}
                            className="w-9 h-9 rounded-full flex items-center justify-center text-[#787E73] hover:text-[#EF6C57] hover:bg-[#FEF2EE] dark:hover:bg-[#381C18] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 16-WEEK HEATMAP GRID, PILL BAR CHART & CALENDAR */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <section className="rounded-[28px] p-6 bg-gradient-to-br from-[#1B2418] via-[#151D13] to-[#11160F] text-white border border-[#2B3227] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold tracking-tight">16-Week Hydration Consistency</h2>
                <p className="text-xs text-[#9CA594] mt-0.5 tabular-nums">
                  {heatmapDays[0]} — {todayIso}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#9CA594]">
                <span>Less</span>
                <span className="w-3 h-3 rounded bg-[#263022]" />
                <span className="w-3 h-3 rounded bg-[#2D9CDB]/45" />
                <span className="w-3 h-3 rounded bg-[#2D9CDB]/80" />
                <span className="w-3 h-3 rounded bg-[#7AD3FA]" />
                <span>Goal</span>
              </div>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="inline-flex gap-1.5 min-w-max">
                <div className="grid grid-rows-7 gap-1.5 pr-2 text-[10px] text-[#9CA594] font-medium">
                  {WEEKDAY_HEADERS.map((wd) => (
                    <span key={wd} className="h-4 flex items-center">
                      {wd}
                    </span>
                  ))}
                </div>
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={`wk-${wIdx}`} className="grid grid-rows-7 gap-1.5">
                    {week.map((iso) => {
                      const sum = summarizeHydrationForDate(waterLogs, iso, targetMl);
                      const cellBg =
                        sum.totalMl === 0
                          ? 'bg-[#263022]'
                          : sum.goalMet
                            ? 'bg-[#7AD3FA]'
                            : sum.percent >= 50
                              ? 'bg-[#2D9CDB]/80'
                              : 'bg-[#2D9CDB]/45';
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelectedDateIso(iso)}
                          title={`${iso}: ${formatMlAndLiters(sum.totalMl)} (${sum.percent}%)`}
                          aria-label={`${iso}: ${sum.percent}% of water goal`}
                          className={`w-4 h-4 rounded-[4px] transition-transform hover:scale-125 ${cellBg} ${
                            selectedDateIso === iso ? 'ring-2 ring-[#93C552]' : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5 pt-2">
              <div className="p-4 rounded-2xl bg-[#1C2119] border border-[#2B3227] space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA594] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#7AD3FA]" aria-hidden="true" />
                  Current Streak
                </p>
                <p className="text-2xl font-bold tabular-nums text-[#7AD3FA]">
                  {hydrationStreak.cur}{' '}
                  <span className="text-sm font-medium text-white/80">days</span>
                </p>
                <p className="text-xs text-[#9CA594] tabular-nums">
                  Longest: {hydrationStreak.best} days
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#1C2119] border border-[#2B3227] space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA594]">
                  Consistency
                </p>
                <p className="text-2xl font-bold text-white">{consistencyLabel}</p>
                <p className="text-xs text-[#9CA594] tabular-nums">
                  {weeklyAnalytics.goalMetDays}/7 days hit target
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#1C2119] border border-[#2B3227] space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA594]">
                  Current Month
                </p>
                <p className="text-2xl font-bold tabular-nums text-[#93C552]">
                  {formatLitersShort(currentMonthTotalMl)}
                </p>
                <p className="text-xs text-[#9CA594] tabular-nums">
                  This week: {formatLitersShort(weeklyAnalytics.totalWeekMl)}
                </p>
              </div>
            </div>
          </section>

          <section className="hf-card-surface p-6 rounded-[28px] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Water Intake (Litres)</h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5 tabular-nums">
                  Dashed line indicates your {formatMlAndLiters(targetMl)} daily target
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#2D9CDB]">
                Avg {formatLitersShort(weeklyAnalytics.averageMl)} / day
              </span>
            </div>

            <div className="relative h-48 pt-6">
              <div
                aria-hidden="true"
                className="absolute left-0 right-0 border-t border-dashed border-[#2D9CDB]/70 z-10 pointer-events-none"
                style={{ bottom: `calc(${Math.min(100, (targetMl / maxWeeklyMl) * 82)}% + 24px)` }}
              />
              <div className="h-full grid grid-cols-7 gap-3 items-end">
                {weeklyAnalytics.days.map((day) => {
                  const h = day.totalMl > 0 ? Math.max(12, (day.totalMl / maxWeeklyMl) * 82) : 6;
                  return (
                    <div key={day.dateIso} className="h-full flex flex-col items-center justify-end gap-2">
                      <span className="px-2 py-0.5 rounded-full border border-[#BBE4FA] dark:border-[#214559] bg-[#EAF6FD] dark:bg-[#142733] text-[10px] font-bold tabular-nums text-[#1D75B8] dark:text-[#7AD3FA]">
                        {day.totalMl > 0 ? formatLitersShort(day.totalMl).replace(' L', '') : '0'}
                      </span>
                      <div className="w-full max-w-[36px] flex-1 flex items-end justify-center">
                        <div
                          title={`${day.dateIso}: ${formatMlAndLiters(day.totalMl)}`}
                          className={`w-full rounded-full transition-all duration-500 ${
                            day.goalMet
                              ? 'bg-gradient-to-t from-[#1D75B8] to-[#2D9CDB]'
                              : day.isToday
                                ? 'bg-gradient-to-t from-[#6F9E3C] to-[#2D9CDB]'
                                : 'bg-gradient-to-t from-[#7AD3FA] to-[#BBE4FA] dark:from-[#1B2F3D] dark:to-[#2D9CDB]'
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-medium ${
                          day.isToday
                            ? 'text-[#2D9CDB] font-bold'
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
          </section>

          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-7 hf-card-surface p-6 rounded-[28px] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-[#2D9CDB]" aria-hidden="true" />
                  {monthLabel}
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => shiftMonth(-1)}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F2F5ED] dark:hover:bg-[#232920]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => shiftMonth(1)}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F2F5ED] dark:hover:bg-[#232920]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">
                {WEEKDAY_HEADERS.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((iso, idx) => {
                  if (!iso) return <div key={`blank_${idx}`} />;
                  const sum = summarizeHydrationForDate(waterLogs, iso, targetMl);
                  const dayNum = Number(iso.slice(-2));
                  const isSelected = iso === selectedDateIso;
                  const shadeClass =
                    sum.totalMl === 0
                      ? 'bg-[#F6F7F2] dark:bg-[#141812] text-[#787E73] dark:text-[#9CA594]'
                      : sum.goalMet
                        ? 'bg-[#2D9CDB] text-white font-bold'
                        : sum.percent >= 50
                          ? 'bg-[#2D9CDB]/35 text-[#181A17] dark:text-[#F3F6EE] font-semibold'
                          : 'bg-[#2D9CDB]/15 text-[#181A17] dark:text-[#D9E0D2]';
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDateIso(iso)}
                      aria-label={`${iso}: ${sum.totalMl} ml (${sum.percent}%)`}
                      className={`h-11 rounded-2xl text-xs tabular-nums flex flex-col items-center justify-center transition-all ${shadeClass} ${
                        isSelected
                          ? 'ring-2 ring-[#6F9E3C] ring-offset-2 ring-offset-white dark:ring-offset-[#1C2119]'
                          : ''
                      }`}
                    >
                      <span>{dayNum}</span>
                      {sum.totalMl > 0 && (
                        <span className="text-[9px] leading-none opacity-85">
                          {formatLitersShort(sum.totalMl).replace(' L', '')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 hf-card-surface p-6 rounded-[28px] space-y-4">
              <div>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">Selected Day</p>
                <h3 className="text-lg font-bold mt-0.5 tabular-nums">{selectedDateIso}</h3>
                <p className="text-sm font-semibold tabular-nums text-[#2D9CDB] mt-1">
                  {formatMlAndLiters(selectedDaySummary.totalMl)} · {selectedDaySummary.percent}%
                </p>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                  {selectedDaySummary.checkIns} check-in(s) logged
                </p>
              </div>

              {selectedDayLogs.length === 0 ? (
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  No hydration entries recorded on this date.
                </p>
              ) : (
                <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
                  {selectedDayLogs.map((entry) => (
                    <div key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold">{entry.label}</p>
                        <p className="text-[#787E73] dark:text-[#9CA594] tabular-nums">
                          {entry.loggedAt}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums">
                        {formatMlAndLiters(entry.amountMl)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: HYDRATION REMINDERS */}
      {tab === 'reminders' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddHydrationReminder}
            className="hf-card-surface p-6 rounded-[28px] grid sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-6">
              <label htmlFor="hyd-rem-label" className="block text-xs font-semibold mb-1">
                Reminder label
              </label>
              <input
                id="hyd-rem-label"
                type="text"
                value={remLabel}
                onChange={(e) => setRemLabel(e.target.value)}
                placeholder="e.g., Mid-afternoon water glass"
                className="w-full h-11 px-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="hyd-rem-time" className="block text-xs font-semibold mb-1">
                Time
              </label>
              <input
                id="hyd-rem-time"
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full h-11 rounded-full bg-[#2D9CDB] hover:bg-[#1D75B8] text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                Add reminder
              </button>
            </div>
            {remError && (
              <p role="alert" className="sm:col-span-12 text-xs font-medium text-[#D6503B]">
                {remError}
              </p>
            )}
          </form>

          <section className="hf-card-surface rounded-[28px] divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
            {hydrationReminders.length === 0 ? (
              <p className="p-6 text-sm text-[#787E73] dark:text-[#9CA594]">
                No hydration reminders configured yet. Add one above to stay reminded across the
                day.
              </p>
            ) : (
              hydrationReminders.map((rem) => (
                <div key={rem.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold">{rem.label}</p>
                    <p className="text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums mt-0.5">
                      {rem.time} · {rem.days.join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rem.enabled}
                      aria-label={`Toggle reminder ${rem.label}`}
                      onClick={() => onToggleReminder(rem.id)}
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                        rem.enabled ? 'bg-[#2D9CDB]' : 'bg-[#DCE2D4] dark:bg-[#2B3227]'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                          rem.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete reminder ${rem.label}`}
                      onClick={() => onDeleteReminder(rem.id)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#787E73] hover:text-[#EF6C57]"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}

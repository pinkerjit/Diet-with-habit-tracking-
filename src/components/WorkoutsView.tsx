import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WORKOUT_SESSION_IMG } from '../data/seedData';
import type { UnitSystem, WeightUnit, WorkoutRoutine } from '../types/habitfuel';
import { playLoudAlarm, playTimerSound } from '../utils/soundUtils';

import {
  formatExerciseWeightInput,
  parseExerciseWeightToKg,
} from '../utils/weightInput';

interface WorkoutsViewProps {
  workouts: WorkoutRoutine[];
  units: UnitSystem;
  weightUnit?: WeightUnit;
  onUpdateExercise: (
    routineId: string,
    exerciseId: string,
    patch: { completedSets?: number; weightKg?: number },
  ) => void;
  onCompleteWorkout: (routineId: string) => void;
  onResetWorkout: (routineId: string) => void;
}

export function WorkoutsView({
  workouts,
  units,
  weightUnit,
  onUpdateExercise,
  onCompleteWorkout,
  onResetWorkout,
}: WorkoutsViewProps) {
  const effectiveWeightUnit: WeightUnit = weightUnit ?? (units === 'imperial' ? 'lb' : 'kg');
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState(workouts[0]?.id ?? '');

  // Rest Timer state
  const [restSecondsTotal, setRestSecondsTotal] = useState(60);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [alarmActive, setAlarmActive] = useState(false);
  const stopAlarmRef = useRef<(() => void) | null>(null);

  const triggerCameraWorkoutCompletion = () => {
    onCompleteWorkout(activeRoutine.id);
    setCameraModalOpen(false);
    setAlarmActive(true);
    const stopFn = playLoudAlarm();
    stopAlarmRef.current = stopFn;
  };

  const handleStopAlarm = () => {
    if (stopAlarmRef.current) {
      stopAlarmRef.current();
      stopAlarmRef.current = null;
    }
    setAlarmActive(false);
    playTimerSound('finish');
  };


  const activeRoutine = workouts.find((w) => w.id === selectedId) ?? workouts[0];

  // Timer countdown interval effect
  useEffect(() => {
    if (!isTimerRunning || restRemaining === null || restRemaining <= 0) {
      if (restRemaining === 0) {
        setIsTimerRunning(false);
        if (soundEnabled) playTimerSound('finish');
      }
      return;
    }

    const interval = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setIsTimerRunning(false);
          if (soundEnabled) playTimerSound('finish');
          return 0;
        }
        if (prev <= 4 && soundEnabled) {
          playTimerSound('tick');
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isTimerRunning, restRemaining, soundEnabled]);

  if (!activeRoutine) return null;

  const totalSets = activeRoutine.exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const doneSets = activeRoutine.exercises.reduce((sum, e) => sum + e.completedSets, 0);
  const pct = totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0;

  const startTimer = (seconds: number) => {
    setRestSecondsTotal(seconds);
    setRestRemaining(seconds);
    setIsTimerRunning(true);
    if (soundEnabled) playTimerSound('beep');
  };

  const toggleTimerPlayPause = () => {
    if (restRemaining === null) {
      startTimer(restSecondsTotal);
      return;
    }
    setIsTimerRunning((prev) => !prev);
    if (soundEnabled) playTimerSound('tick');
  };

  const adjustTimerTime = (deltaSec: number) => {
    setRestRemaining((prev) => {
      const current = prev !== null ? prev : restSecondsTotal;
      const next = Math.max(5, Math.min(600, current + deltaSec));
      setRestSecondsTotal(next);
      return next;
    });
    if (soundEnabled) playTimerSound('tick');
  };

  const formatTimerDisplay = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const timerProgressPct =
    restRemaining !== null && restSecondsTotal > 0
      ? Math.max(0, Math.min(100, Math.round((restRemaining / restSecondsTotal) * 100)))
      : 100;

  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timerProgressPct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Workout &amp; Rest Timer</h1>
          <p className="text-sm text-[#596054] dark:text-[#9CA594] mt-1">
            Track sets, adjust working weights, and run countdown timers with audio chimes and +/- 10s controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          className="self-start sm:self-auto min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold flex items-center gap-2 hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
        >
          {soundEnabled ? (
            <>
              <Volume2 className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
              Sound On
            </>
          ) : (
            <>
              <VolumeX className="w-4 h-4 text-[#787E73]" aria-hidden="true" />
              Sound Muted
            </>
          )}
        </button>
      </div>

      {/* Routine Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {workouts.map((routine) => (
          <button
            key={routine.id}
            type="button"
            onClick={() => setSelectedId(routine.id)}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              routine.id === activeRoutine.id
                ? 'bg-[#6F9E3C] text-white shadow-[0_8px_20px_rgba(111,158,60,0.28)]'
                : 'bg-white dark:bg-[#1C2119] border border-[#DCE2D4] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
            }`}
          >
            {routine.name.split('—')[0].trim()}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left / Hero Column: Workout Overview + Interactive Rest Timer Card with Animation & Controls */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-[28px] overflow-hidden bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] shadow-sm">
            <div className="relative h-44">
              {!imgError ? (
                <img
                  src={WORKOUT_SESSION_IMG}
                  alt="Gym rack with barbell and bumper plates"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#23381D] to-[#111410]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#111410]/90 via-[#111410]/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                <p className="text-xs text-white/80">{activeRoutine.scheduledDay}</p>
                <h2 className="text-lg font-bold mt-0.5">{activeRoutine.name}</h2>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="text-xs text-[#596054] dark:text-[#9CA594] space-y-1">
                <p>{activeRoutine.focusArea}</p>
                <p className="tabular-nums">
                  Estimated {activeRoutine.estimatedMinutes} min
                  {activeRoutine.lastCompletedDate ? ` · Last logged ${activeRoutine.lastCompletedDate}` : ''}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold tabular-nums">
                  <span>Session progress</span>
                  <span>
                    {doneSets}/{totalSets} sets ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#EDF2E7] dark:bg-[#141812] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#6F9E3C] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onCompleteWorkout(activeRoutine.id)}
                  className="min-h-[44px] w-full rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(111,158,60,0.28)]"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Finish workout
                </button>
                <button
                  type="button"
                  onClick={() => setCameraModalOpen(true)}
                  className="min-h-[42px] w-full rounded-2xl bg-gradient-to-r from-[#2D9CDB] to-[#6F9E3C] hover:opacity-95 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Camera Workout &amp; Auto Alarm
                </button>
                <button
                  type="button"
                  onClick={() => onResetWorkout(activeRoutine.id)}
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset sets
                </button>
              </div>

      {/* Alarm Ringing Banner Modal when workout done in front of camera */}
      {alarmActive && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-pulse"
        >
          <div className="w-full max-w-md rounded-[32px] bg-gradient-to-br from-[#2B1815] via-[#1C1210] to-[#14100F] border-2 border-[#EF6C57] p-7 text-white text-center space-y-5 shadow-[0_0_80px_rgba(239,108,87,0.45)]">
            <span className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#EF6C57]/20 text-[#EF6C57] animate-bounce mx-auto">
              <Camera className="w-10 h-10" />
            </span>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-[#F68E7C]">Workout Completed in Camera View!</h2>
              <p className="text-xs text-[#E4D5D2]">
                Auto loud alarm is ringing. Stop the alarm to confirm your completed session.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStopAlarm}
              className="w-full min-h-[50px] rounded-2xl bg-[#EF6C57] hover:bg-[#D6503B] text-white text-sm font-bold shadow-lg transition-transform active:scale-95"
            >
              Stop Alarm &amp; Save Workout
            </button>
          </div>
        </div>
      )}

      {/* Camera Workout Simulator Modal */}
      {cameraModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCameraModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[28px] bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#6F9E3C] flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </span>
                <h3 className="text-base font-bold">In-Front-of-Camera Workout Mode</h3>
              </div>
              <button
                type="button"
                onClick={() => setCameraModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative h-64 sm:h-72 rounded-2xl overflow-hidden bg-black border border-[#2B3227] flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-tr from-[#1B2418]/85 to-[#111410]/60 flex items-center justify-center">
                <div className="text-center space-y-2 p-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6F9E3C]/25 text-[#B7E187] text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#93C552] animate-ping" />
                    Person detected in camera frame
                  </div>
                  <p className="text-xs text-white/80">
                    Perform reps in front of the camera. When your workout concludes, the auto alarm triggers instantly.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setCameraModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={triggerCameraWorkoutCompletion}
                className="flex-1 min-h-[44px] rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold shadow-md"
              >
                Workout Done &amp; Ring Alarm
              </button>
            </div>
          </div>
        </div>
      )}

            </div>
          </div>

          {/* Interactive Countdown Rest Timer Widget with Animation and +/- 10s */}
          <div className="rounded-[28px] p-6 bg-gradient-to-br from-[#1B2418] via-[#151D13] to-[#11160F] text-white border border-[#2B3227] shadow-xl space-y-5 text-center">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-white/90">
                <Timer className="w-4 h-4 text-[#93C552]" aria-hidden="true" />
                Rest Countdown Timer
              </span>
              <span className="text-xs text-[#9CA594] tabular-nums">
                {restRemaining !== null ? (isTimerRunning ? 'Running' : 'Paused') : 'Ready'}
              </span>
            </div>

            {/* Circular SVG Animated Progress Ring */}
            <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  strokeWidth="12"
                  className="stroke-[#263022]"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="url(#timerGradient)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-1000 ease-linear"
                />
                <defs>
                  <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#93C552" />
                    <stop offset="100%" stopColor="#2D9CDB" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold tabular-nums tracking-tight">
                  {formatTimerDisplay(restRemaining !== null ? restRemaining : restSecondsTotal)}
                </span>
                <span className="text-[11px] text-[#9CA594]">
                  {restRemaining !== null ? 'remaining' : 'target'}
                </span>
              </div>
            </div>

            {/* Play/Pause & -10s / +10s Controls */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => adjustTimerTime(-10)}
                aria-label="Subtract 10 seconds"
                className="min-h-[42px] px-3.5 rounded-2xl bg-[#232E1F] hover:bg-[#2D3B27] text-[#B7E187] text-xs font-bold flex items-center gap-1 transition-colors active:scale-95"
              >
                <Minus className="w-3.5 h-3.5" /> 10s
              </button>

              <button
                type="button"
                onClick={toggleTimerPlayPause}
                aria-label={isTimerRunning ? 'Pause timer' : 'Start timer'}
                className="w-14 h-14 rounded-full bg-gradient-to-r from-[#6F9E3C] to-[#2D9CDB] hover:opacity-95 text-white flex items-center justify-center shadow-[0_10px_24px_rgba(111,158,60,0.35)] transition-transform active:scale-95"
              >
                {isTimerRunning ? (
                  <Pause className="w-6 h-6 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => adjustTimerTime(10)}
                aria-label="Add 10 seconds"
                className="min-h-[42px] px-3.5 rounded-2xl bg-[#232E1F] hover:bg-[#2D3B27] text-[#B7E187] text-xs font-bold flex items-center gap-1 transition-colors active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" /> 10s
              </button>
            </div>

            {/* Preset Rest Durations */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {[30, 60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => startTimer(sec)}
                  className={`min-h-[36px] rounded-xl text-xs font-semibold transition-colors ${
                    restSecondsTotal === sec && restRemaining !== null
                      ? 'bg-[#6F9E3C] text-white shadow-md'
                      : 'bg-[#232E1F]/75 hover:bg-[#232E1F] text-[#9CA594] hover:text-white'
                  }`}
                >
                  {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Exercise Logger List */}
        <section className="lg:col-span-8 p-6 rounded-[28px] bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
          <h2 className="text-lg font-bold">Exercises</h2>
          <div className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
            {activeRoutine.exercises.map((ex) => {
              const finished = ex.completedSets >= ex.targetSets;
              return (
                <div
                  key={ex.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <h3 className={`text-sm font-bold ${finished ? 'text-[#6F9E3C] dark:text-[#93C552]' : ''}`}>
                      {ex.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#787E73] dark:text-[#9CA594] tabular-nums">
                      <span>
                        {ex.targetSets} sets × {ex.targetReps} reps
                      </span>
                      <span aria-hidden="true">·</span>
                      <label className="inline-flex items-center gap-1.5">
                        <span className="sr-only">Working weight for {ex.name} in {effectiveWeightUnit}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Working weight for ${ex.name} (${effectiveWeightUnit})`}
                          value={
                            weightDrafts[ex.id] ??
                            formatExerciseWeightInput(ex.weightKg, effectiveWeightUnit)
                          }
                          onChange={(e) => {
                            const raw = e.target.value;
                            setWeightDrafts((prev) => ({ ...prev, [ex.id]: raw }));
                            const parsed = parseExerciseWeightToKg(raw, effectiveWeightUnit);
                            if (parsed !== null) {
                              onUpdateExercise(activeRoutine.id, ex.id, { weightKg: parsed });
                            }
                          }}
                          onBlur={() => {
                            const draft = weightDrafts[ex.id];
                            if (draft !== undefined) {
                              const parsed = parseExerciseWeightToKg(draft, effectiveWeightUnit);
                              if (parsed !== null) {
                                onUpdateExercise(activeRoutine.id, ex.id, { weightKg: parsed });
                              }
                              setWeightDrafts((prev) => {
                                const next = { ...prev };
                                delete next[ex.id];
                                return next;
                              });
                            }
                          }}
                          className="w-16 h-7 px-2 rounded-lg bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold text-[#181A17] dark:text-[#F3F6EE] tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-[#6F9E3C]"
                        />
                        <span>
                          {ex.weightKg > 0 ? effectiveWeightUnit : `${effectiveWeightUnit} (BW)`}
                        </span>
                      </label>
                      <span aria-hidden="true">·</span>
                      <span>Rest {ex.restSeconds}s</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExercise(activeRoutine.id, ex.id, {
                          completedSets: Math.max(0, ex.completedSets - 1),
                        })
                      }
                      aria-label={`Decrease completed sets for ${ex.name}`}
                      className="w-10 h-10 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <span className="w-12 text-center text-sm font-bold tabular-nums">
                      {ex.completedSets}/{ex.targetSets}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(ex.targetSets, ex.completedSets + 1);
                        onUpdateExercise(activeRoutine.id, ex.id, { completedSets: next });
                        if (next > ex.completedSets) startTimer(ex.restSeconds);
                      }}
                      aria-label={`Log completed set for ${ex.name}`}
                      className="w-10 h-10 rounded-xl bg-[#EDF5E3] hover:bg-[#DFECCF] dark:bg-[#233018] dark:hover:bg-[#2E3F20] text-[#4E7725] dark:text-[#B7E187] flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startTimer(ex.restSeconds)}
                      aria-label={`Start ${ex.restSeconds}s rest timer for ${ex.name}`}
                      className="min-h-[40px] px-3 rounded-xl bg-[#F2F5ED] dark:bg-[#232920] text-xs font-semibold flex items-center gap-1 hover:bg-[#EDF5E3] dark:hover:bg-[#2E3F20]"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Timer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

import { useMemo, useState, type FormEvent } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  Dumbbell,
  Edit3,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sunrise,
  Trash2,
  Utensils,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ReminderItem,
  ReminderPriority,
  ReminderSound,
  ReminderType,
} from '../types/habitfuel';
import {
  REMINDER_PRIORITY_OPTIONS,
  REMINDER_SOUND_OPTIONS,
  REMINDER_TYPE_META,
  WEEKDAYS_SHORT,
  buildDeduplicationKey,
  getReminderTypeMeta,
  sortRemindersChronologically,
  validateReminderForm,
} from '../utils/reminderUtils';

type FilterGroup = 'all' | 'water' | 'meals' | 'workouts' | 'habits' | 'wake_sleep' | 'custom';

const FILTER_OPTIONS: Array<{ id: FilterGroup; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'water', label: 'Water' },
  { id: 'meals', label: 'Meals' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'habits', label: 'Habits' },
  { id: 'wake_sleep', label: 'Wake / Sleep' },
  { id: 'custom', label: 'Custom' },
];

const SNOOZE_CHOICES = [5, 10, 15, 30] as const;

interface RemindersManagerProps {
  reminders: ReminderItem[];
  todayIso: string;
  onAddReminder: (input: Omit<ReminderItem, 'id'>) => void;
  onUpdateReminder: (id: string, updates: Partial<Omit<ReminderItem, 'id'>>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onSnoozeReminder: (id: string, minutes?: number) => void;
  onDismissReminder: (id: string, triggerDateIso?: string) => void;
  onLoadExampleSchedule: () => void;
}

function getReminderIcon(type: ReminderType | undefined, className: string) {
  switch (type) {
    case 'wake_up':
      return <Sunrise className={className} aria-hidden="true" />;
    case 'water':
      return <Droplets className={className} aria-hidden="true" />;
    case 'breakfast':
    case 'lunch':
    case 'dinner':
      return <Utensils className={className} aria-hidden="true" />;
    case 'pre_workout':
    case 'post_workout':
      return <Dumbbell className={className} aria-hidden="true" />;
    case 'sleep':
      return <Moon className={className} aria-hidden="true" />;
    case 'habit':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

function formatShortTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) return null;
  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
}

function formatDaysLabel(days: string[]): string {
  if (days.length === 7) return 'Every day';
  if (
    days.length === 5 &&
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].every((d) => days.includes(d))
  ) {
    return 'Weekdays';
  }
  return days.join(', ');
}

function matchesFilter(rem: ReminderItem, filter: FilterGroup): boolean {
  if (filter === 'all') return true;
  const type = rem.reminderType ?? (rem.category === 'Hydration' ? 'water' : 'custom');
  if (filter === 'water') return type === 'water' || rem.category === 'Hydration';
  if (filter === 'meals') return type === 'breakfast' || type === 'lunch' || type === 'dinner' || rem.category === 'Meal';
  if (filter === 'workouts') return type === 'pre_workout' || type === 'post_workout' || rem.category === 'Workout';
  if (filter === 'habits') return type === 'habit';
  if (filter === 'wake_sleep') return type === 'wake_up' || type === 'sleep';
  return type === 'custom';
}

export function RemindersManager({
  reminders,
  todayIso,
  onAddReminder,
  onUpdateReminder,
  onToggleReminder,
  onDeleteReminder,
  onSnoozeReminder,
  onDismissReminder,
  onLoadExampleSchedule,
}: RemindersManagerProps) {
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [filter, setFilter] = useState<FilterGroup>('all');
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'info' | 'success' | 'warning';
    text: string;
  } | null>(null);
  const [previewReminderId, setPreviewReminderId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [remType, setRemType] = useState<ReminderType>('water');
  const [remLabel, setRemLabel] = useState('');
  const [remMessage, setRemMessage] = useState('');
  const [remTime, setRemTime] = useState('10:00');
  const [remDays, setRemDays] = useState<string[]>([...WEEKDAYS_SHORT]);
  const [remSound, setRemSound] = useState<ReminderSound>('default');
  const [remPriority, setRemPriority] = useState<ReminderPriority>('normal');
  const [remSnoozeMinutes, setRemSnoozeMinutes] = useState<number>(10);
  const [remExactTiming, setRemExactTiming] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sortedReminders = useMemo(() => sortRemindersChronologically(reminders), [reminders]);
  const filteredReminders = useMemo(
    () => sortedReminders.filter((rem) => matchesFilter(rem, filter)),
    [sortedReminders, filter],
  );

  const stats = useMemo(() => {
    const active = reminders.filter((r) => r.enabled).length;
    const highPriority = reminders.filter((r) => r.enabled && r.priority === 'high').length;
    const exact = reminders.filter((r) => r.enabled && r.exactTiming).length;
    return { total: reminders.length, active, highPriority, exact };
  }, [reminders]);

  const previewReminder = useMemo(
    () => reminders.find((r) => r.id === previewReminderId) ?? null,
    [reminders, previewReminderId],
  );

  const flashBanner = (text: string, tone: 'info' | 'success' | 'warning' = 'info') => {
    setStatusBanner({ text, tone });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      setNotifPermission('unsupported');
      flashBanner('Browser notifications are unavailable here; Android 13+ prompts at runtime.', 'info');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      flashBanner(
        result === 'granted'
          ? 'Notifications enabled.'
          : 'Notification permission was not granted. You can still preview reminders in-app.',
        result === 'granted' ? 'success' : 'warning',
      );
    } catch {
      flashBanner('Unable to request permission in this environment.', 'warning');
    }
  };

  const openCreateModal = (initialType: ReminderType = 'water') => {
    const meta = getReminderTypeMeta(initialType);
    setEditingId(null);
    setRemType(initialType);
    setRemLabel('');
    setRemMessage(meta.defaultMessage);
    setRemTime('18:00');
    setRemDays([...WEEKDAYS_SHORT]);
    setRemSound('default');
    setRemPriority('normal');
    setRemSnoozeMinutes(10);
    setRemExactTiming(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (rem: ReminderItem) => {
    const resolvedType =
      rem.reminderType ?? (rem.category === 'Hydration' ? 'water' : rem.category === 'Meal' ? 'lunch' : rem.category === 'Workout' ? 'pre_workout' : 'custom');
    const meta = getReminderTypeMeta(resolvedType);
    setEditingId(rem.id);
    setRemType(resolvedType);
    setRemLabel(rem.label);
    setRemMessage(rem.message ?? meta.defaultMessage);
    setRemTime(rem.time);
    setRemDays([...rem.days]);
    setRemSound(rem.sound ?? 'default');
    setRemPriority(rem.priority ?? 'normal');
    setRemSnoozeMinutes(rem.snoozeMinutes ?? 10);
    setRemExactTiming(Boolean(rem.exactTiming));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSelectType = (nextType: ReminderType) => {
    const prevMeta = getReminderTypeMeta(remType);
    const nextMeta = getReminderTypeMeta(nextType);
    setRemType(nextType);
    if (!editingId && (!remMessage.trim() || remMessage === prevMeta.defaultMessage)) {
      setRemMessage(nextMeta.defaultMessage);
    }
  };

  const toggleDay = (day: string) => {
    setRemDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleSaveReminder = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateReminderForm({
      label: remLabel,
      time: remTime,
      days: remDays,
    });
    if (!validation.valid) {
      setFormError(validation.error ?? 'Check reminder fields.');
      return;
    }

    const meta = getReminderTypeMeta(remType);
    const payload: Omit<ReminderItem, 'id'> = {
      label: remLabel.trim(),
      reminderType: remType,
      category: meta.category,
      time: remTime,
      enabled: editingId
        ? (reminders.find((r) => r.id === editingId)?.enabled ?? true)
        : true,
      days: WEEKDAYS_SHORT.filter((d) => remDays.includes(d)),
      sound: remSound,
      message: remMessage.trim() || meta.defaultMessage,
      priority: remPriority,
      exactTiming: remExactTiming,
      snoozeMinutes: remSnoozeMinutes,
    };

    if (editingId) {
      onUpdateReminder(editingId, {
        ...payload,
        // Clear duplicate key if user changed the time
        lastTriggeredKey:
          reminders.find((r) => r.id === editingId)?.time === remTime
            ? reminders.find((r) => r.id === editingId)?.lastTriggeredKey
            : undefined,
      });
      flashBanner(`Updated "${payload.label}".`, 'success');
    } else {
      onAddReminder(payload);
      flashBanner(`Added "${payload.label}" at ${payload.time}.`, 'success');
    }

    setModalOpen(false);
    setFormError(null);
  };

  const handlePreview = (rem: ReminderItem) => {
    const dedupKey = buildDeduplicationKey(todayIso, rem.time);
    if (rem.lastTriggeredKey === dedupKey) {
      flashBanner(
        `Duplicate prevented: "${rem.label}" already triggered or dismissed for ${todayIso} ${rem.time}.`,
        'warning',
      );
      return;
    }
    setPreviewReminderId(rem.id);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        const meta = getReminderTypeMeta(rem.reminderType);
        new Notification(rem.label, {
          body: rem.message ?? meta.defaultMessage,
          tag: `${rem.id}_${dedupKey}`,
        });
      } catch {
        // Fallback silently to the in-app banner
      }
    }
  };

  const handleSnooze = (rem: ReminderItem) => {
    const mins = rem.snoozeMinutes ?? 10;
    onSnoozeReminder(rem.id, mins);
    setPreviewReminderId(null);
    flashBanner(`Snoozed "${rem.label}" for ${mins} minutes.`, 'info');
  };

  const handleDismiss = (rem: ReminderItem) => {
    onDismissReminder(rem.id, todayIso);
    setPreviewReminderId(null);
    flashBanner(
      `Dismissed "${rem.label}". Repeat alert suppressed for ${rem.time} today.`,
      'success',
    );
  };

  const getSoundLabel = (sound: ReminderSound | undefined) =>
    REMINDER_SOUND_OPTIONS.find((s) => s.value === (sound ?? 'default'))?.label ?? 'System default';

  const getPriorityBadge = (priority: ReminderPriority | undefined) => {
    const val = priority ?? 'normal';
    const meta = REMINDER_PRIORITY_OPTIONS.find((p) => p.value === val) ?? REMINDER_PRIORITY_OPTIONS[1];
    return meta;
  };

  return (
    <div className="space-y-5">
      {/* Permission Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2D9CDB]/15 text-[#1D75B8] dark:text-[#7AD3FA] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold flex flex-wrap items-center gap-2">
              <span>Android 13+ notification permission</span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  notifPermission === 'granted'
                    ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#93C552]'
                    : 'bg-[#E6A23C]/15 text-[#9A5B0A] dark:text-[#F0BA65]'
                }`}
              >
                {notifPermission === 'unsupported' ? 'In-app preview' : notifPermission}
              </span>
            </p>
            <p className="text-xs text-[#596054] dark:text-[#9CA594] mt-1 leading-relaxed">
              WorkManager handles flexible recurring alerts in the background and restores schedules
              after reboot or time-zone changes. AlarmManager is used only when exact timing is opted in.
            </p>
          </div>
        </div>
        {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={requestNotificationPermission}
            className="min-h-[42px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            Allow notifications
          </button>
        )}
      </div>

      {/* Live Notification Preview Banner */}
      {previewReminder && (() => {
        const meta = getReminderTypeMeta(previewReminder.reminderType);
        const snoozeMins = previewReminder.snoozeMinutes ?? 10;
        return (
          <div
            role="status"
            aria-label="Live notification preview"
            className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#23381D] via-[#182414] to-[#111410] border border-[#6F9E3C]/50 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                style={{ backgroundColor: meta.accentHex }}
              >
                <BellRing className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B7E187]">
                  Notification preview · {meta.channelName} · {getSoundLabel(previewReminder.sound)}
                </p>
                <p className="text-sm font-bold mt-0.5 truncate">{previewReminder.label}</p>
                <p className="text-xs text-[#E8ECE3] mt-0.5">
                  {previewReminder.message ?? meta.defaultMessage}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSnooze(previewReminder)}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Snooze {snoozeMins}m
              </button>
              <button
                type="button"
                onClick={() => handleDismiss(previewReminder)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        );
      })()}

      {/* Feedback Banner */}
      {statusBanner && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 ${
            statusBanner.tone === 'warning'
              ? 'bg-[#E6A23C]/15 text-[#9A5B0A] dark:text-[#F0BA65] border border-[#E6A23C]/30'
              : statusBanner.tone === 'success'
                ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] border border-[#6F9E3C]/30'
                : 'bg-[#2D9CDB]/15 text-[#1D75B8] dark:text-[#7AD3FA] border border-[#2D9CDB]/30'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss reminder notice"
            className="p-1 opacity-80 hover:opacity-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]">
          <p className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">Active</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#4E7725] dark:text-[#93C552]">
            {stats.active}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]">
          <p className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">Total</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{stats.total}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]">
          <p className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">High priority</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#B4690E] dark:text-[#F0BA65]">
            {stats.highPriority}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]">
          <p className="text-[11px] font-semibold text-[#787E73] dark:text-[#9CA594]">Exact timing</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#1D75B8] dark:text-[#7AD3FA]">
            {stats.exact}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter reminders by type">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                filter === opt.id
                  ? 'bg-[#6F9E3C] text-white'
                  : 'bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594] hover:border-[#6F9E3C]/50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onLoadExampleSchedule();
              setFilter('all');
              flashBanner('Loaded the 9-step example daily schedule (07:00 – 22:00).', 'success');
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] text-xs font-semibold flex items-center gap-1.5 hover:border-[#6F9E3C]/50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Load example schedule
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('water')}
            className="min-h-[40px] px-4 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New reminder
          </button>
        </div>
      </div>

      {/* Reminders List */}
      <section
        aria-label="Scheduled reminders"
        className="rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] divide-y divide-[#E8ECE3] dark:divide-[#2B3227] overflow-hidden"
      >
        {filteredReminders.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <BellOff className="w-8 h-8 mx-auto text-[#9CA594]" aria-hidden="true" />
            <p className="text-sm font-semibold">No reminders match this filter</p>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
              Create a custom alert or switch back to All reminders.
            </p>
            <button
              type="button"
              onClick={() => openCreateModal('custom')}
              className="min-h-[40px] px-4 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-xs font-semibold"
            >
              Create reminder
            </button>
          </div>
        ) : (
          filteredReminders.map((rem) => {
            const meta = getReminderTypeMeta(rem.reminderType);
            const priorityMeta = getPriorityBadge(rem.priority);
            const snoozedTime = formatShortTime(rem.snoozedUntilIso);
            const dismissedToday = rem.lastTriggeredKey === buildDeduplicationKey(todayIso, rem.time);
            return (
              <div
                key={rem.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                  rem.enabled ? 'opacity-100' : 'opacity-60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: `${meta.accentHex}1F`,
                      color: meta.accentHex,
                    }}
                  >
                    {getReminderIcon(rem.reminderType, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold tabular-nums tracking-tight">
                        {rem.time}
                      </span>
                      <span className="text-sm font-bold truncate">{rem.label}</span>
                      <span
                        className={`text-[11px] font-semibold ${priorityMeta.badgeClass}`}
                      >
                        · {priorityMeta.label}
                      </span>
                      {rem.exactTiming && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D75B8] dark:text-[#7AD3FA]">
                          <AlarmClock className="w-3 h-3" aria-hidden="true" />
                          Exact
                        </span>
                      )}
                      {snoozedTime && (
                        <span className="text-[11px] font-semibold text-[#B4690E] dark:text-[#F0BA65] tabular-nums">
                          Snoozed until {snoozedTime}
                        </span>
                      )}
                      {dismissedToday && (
                        <span className="text-[11px] font-semibold text-[#4E7725] dark:text-[#93C552]">
                          Dismissed today
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#596054] dark:text-[#C5CDBB] leading-snug">
                      {rem.message ?? meta.defaultMessage}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#787E73] dark:text-[#9CA594]">
                      <span>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDaysLabel(rem.days)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Volume2 className="w-3 h-3" aria-hidden="true" />
                        {getSoundLabel(rem.sound)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Snooze {rem.snoozeMinutes ?? 10}m
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePreview(rem)}
                    aria-label={`Preview notification for ${rem.label}`}
                    className="min-h-[40px] px-3 rounded-xl bg-[#EDF2E7] dark:bg-[#232920] hover:bg-[#DCE5D3] dark:hover:bg-[#2B3227] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rem)}
                    aria-label={`Edit reminder ${rem.label}`}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[#787E73] dark:text-[#9CA594] hover:bg-[#F6F7F2] dark:hover:bg-[#232920] hover:text-[#181A17] dark:hover:text-white transition-colors"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteReminder(rem.id);
                      if (previewReminderId === rem.id) setPreviewReminderId(null);
                      flashBanner(`Deleted "${rem.label}".`, 'info');
                    }}
                    aria-label={`Delete reminder ${rem.label}`}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[#787E73] dark:text-[#9CA594] hover:bg-[#FEE8E5] dark:hover:bg-[#3A201E] hover:text-[#D6503B] dark:hover:text-[#F49A8B] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rem.enabled}
                    aria-label={`Toggle reminder ${rem.label}`}
                    onClick={() => onToggleReminder(rem.id)}
                    className={`ml-1 w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      rem.enabled ? 'bg-[#6F9E3C]' : 'bg-[#DCE2D4] dark:bg-[#2B3227]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        rem.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Native Android Behavior Note */}
      <div className="p-4 rounded-2xl bg-[#EDF2E7]/80 dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#4E7725] dark:text-[#93C552] mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-[11px] text-[#596054] dark:text-[#9CA594] leading-relaxed">
          All reminders persist locally in Room (Android) and offline storage (web preview).
          Deduplication keys prevent repeat alerts for the same date and time, while Notification
          Actions support direct <strong>Snooze</strong> and <strong>Dismiss</strong> from the shade.
        </p>
      </div>

      {/* Create / Edit Reminder Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit reminder' : 'Create new reminder'}
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveReminder}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">
                  {editingId ? 'Edit reminder' : 'New reminder'}
                </h2>
                <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
                  Choose a type, schedule, sound, priority, and custom alert message.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close reminder modal"
                className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Reminder Type Grid (all 10 types) */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold">Reminder type</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {REMINDER_TYPE_META.map((item) => {
                  const selected = remType === item.type;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => handleSelectType(item.type)}
                      className={`min-h-[42px] px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        selected
                          ? 'bg-[#EDF5E3] dark:bg-[#233018] border-[#6F9E3C] text-[#4E7725] dark:text-[#B7E187]'
                          : 'border-[#E8ECE3] dark:border-[#2B3227] text-[#596054] dark:text-[#9CA594]'
                      }`}
                    >
                      {getReminderIcon(item.type, 'w-3.5 h-3.5')}
                      <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title + Time */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="rem-modal-title" className="block text-xs font-semibold mb-1">
                  Title
                </label>
                <input
                  id="rem-modal-title"
                  type="text"
                  value={remLabel}
                  onChange={(e) => setRemLabel(e.target.value)}
                  placeholder="e.g., Post-workout protein shake"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm"
                />
              </div>
              <div>
                <label htmlFor="rem-modal-time" className="block text-xs font-semibold mb-1">
                  Time
                </label>
                <input
                  id="rem-modal-time"
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm tabular-nums"
                />
              </div>
            </div>

            {/* Custom Notification Message */}
            <div>
              <label htmlFor="rem-modal-message" className="block text-xs font-semibold mb-1">
                Custom notification message
              </label>
              <textarea
                id="rem-modal-message"
                rows={2}
                value={remMessage}
                onChange={(e) => setRemMessage(e.target.value)}
                placeholder="Write the message shown in the notification banner"
                className="w-full p-3 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-sm resize-none"
              />
            </div>

            {/* Repeat Days */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold">Repeat days</p>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setRemDays([...WEEKDAYS_SHORT])}
                    className="text-[#4E7725] dark:text-[#93C552] hover:underline"
                  >
                    Every day
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])}
                    className="text-[#4E7725] dark:text-[#93C552] hover:underline"
                  >
                    Weekdays
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemDays(['Mon', 'Tue', 'Thu', 'Fri'])}
                    className="text-[#4E7725] dark:text-[#93C552] hover:underline"
                  >
                    Gym days
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS_SHORT.map((day) => {
                  const selected = remDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleDay(day)}
                      className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#6F9E3C] border-[#6F9E3C] text-white'
                          : 'border-[#DCE2D4] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sound, Priority & Snooze */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="rem-modal-sound" className="block text-xs font-semibold mb-1">
                  Notification sound
                </label>
                <select
                  id="rem-modal-sound"
                  value={remSound}
                  onChange={(e) => setRemSound(e.target.value as ReminderSound)}
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-medium"
                >
                  {REMINDER_SOUND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rem-modal-priority" className="block text-xs font-semibold mb-1">
                  Priority
                </label>
                <select
                  id="rem-modal-priority"
                  value={remPriority}
                  onChange={(e) => setRemPriority(e.target.value as ReminderPriority)}
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-medium"
                >
                  {REMINDER_PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rem-modal-snooze" className="block text-xs font-semibold mb-1">
                  Snooze duration
                </label>
                <select
                  id="rem-modal-snooze"
                  value={remSnoozeMinutes}
                  onChange={(e) => setRemSnoozeMinutes(Number(e.target.value))}
                  className="w-full h-11 px-2.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-medium tabular-nums"
                >
                  {SNOOZE_CHOICES.map((min) => (
                    <option key={min} value={min}>
                      {min} minutes
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Opt-in Exact Timing */}
            <div className="p-3.5 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <AlarmClock className="w-3.5 h-3.5 text-[#2D9CDB]" aria-hidden="true" />
                  Exact timing (AlarmManager)
                </p>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] mt-0.5">
                  Optional on Android 12+. Falls back cleanly to WorkManager if exact-alarm permission is restricted.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={remExactTiming}
                aria-label="Toggle exact timing with AlarmManager"
                onClick={() => setRemExactTiming((prev) => !prev)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  remExactTiming ? 'bg-[#2D9CDB]' : 'bg-[#DCE2D4] dark:bg-[#2B3227]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    remExactTiming ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-semibold text-[#D6503B] dark:text-[#F49A8B]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DCE2D4] dark:border-[#2B3227] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                {editingId ? 'Save changes' : 'Save reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

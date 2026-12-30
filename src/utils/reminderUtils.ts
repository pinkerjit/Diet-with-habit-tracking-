import type {
  ReminderCategory,
  ReminderItem,
  ReminderPriority,
  ReminderSound,
  ReminderType,
} from '../types/habitfuel';

export const REMINDER_TYPE_META: Array<{
  type: ReminderType;
  label: string;
  category: ReminderCategory;
  channelName: string;
  defaultMessage: string;
  accentHex: string;
}> = [
  {
    type: 'wake_up',
    label: 'Wake-up',
    category: 'Habit',
    channelName: 'Wake & Sleep',
    defaultMessage: 'Good morning! Start your day with a calm check-in.',
    accentHex: '#E6A23C',
  },
  {
    type: 'water',
    label: 'Water',
    category: 'Hydration',
    channelName: 'Hydration',
    defaultMessage: 'Time for a glass of water to support steady hydration.',
    accentHex: '#2D9CDB',
  },
  {
    type: 'breakfast',
    label: 'Breakfast',
    category: 'Meal',
    channelName: 'Meals',
    defaultMessage: 'Fuel up with a balanced breakfast and log your macros.',
    accentHex: '#E6A23C',
  },
  {
    type: 'habit',
    label: 'Habit check-in',
    category: 'Habit',
    channelName: 'Daily Habits',
    defaultMessage: 'Check off your scheduled habits to protect your streak.',
    accentHex: '#6F9E3C',
  },
  {
    type: 'lunch',
    label: 'Lunch',
    category: 'Meal',
    channelName: 'Meals',
    defaultMessage: 'Pause for lunch and hit your midday protein goal.',
    accentHex: '#E6A23C',
  },
  {
    type: 'pre_workout',
    label: 'Pre-workout',
    category: 'Workout',
    channelName: 'Workouts',
    defaultMessage: 'Top up carbs and water 45 minutes before training.',
    accentHex: '#2D9CDB',
  },
  {
    type: 'post_workout',
    label: 'Post-workout',
    category: 'Workout',
    channelName: 'Workouts',
    defaultMessage: 'Great session! Log your post-workout protein & carbs.',
    accentHex: '#6F9E3C',
  },
  {
    type: 'dinner',
    label: 'Dinner',
    category: 'Meal',
    channelName: 'Meals',
    defaultMessage: 'Enjoy a nutritious dinner and complete today’s food diary.',
    accentHex: '#E6A23C',
  },
  {
    type: 'sleep',
    label: 'Sleep',
    category: 'Habit',
    channelName: 'Wake & Sleep',
    defaultMessage: 'Wind down screens and prepare for restorative sleep.',
    accentHex: '#4E7725',
  },
  {
    type: 'custom',
    label: 'Custom',
    category: 'Habit',
    channelName: 'General',
    defaultMessage: 'Time for your scheduled HabitFuel check-in.',
    accentHex: '#6F9E3C',
  },
];

export const REMINDER_SOUND_OPTIONS: Array<{ value: ReminderSound; label: string }> = [
  { value: 'default', label: 'System default' },
  { value: 'chime', label: 'Soft chime' },
  { value: 'gentle_bell', label: 'Gentle bell' },
  { value: 'energetic_pulse', label: 'Energetic pulse' },
  { value: 'silent', label: 'Silent (banner only)' },
];

export const REMINDER_PRIORITY_OPTIONS: Array<{
  value: ReminderPriority;
  label: string;
  badgeClass: string;
}> = [
  { value: 'low', label: 'Low', badgeClass: 'text-[#787E73] dark:text-[#9CA594]' },
  { value: 'normal', label: 'Normal', badgeClass: 'text-[#2D9CDB] dark:text-[#7AD3FA]' },
  { value: 'high', label: 'High', badgeClass: 'text-[#D6503B] dark:text-[#F49A8B]' },
];

export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function getReminderTypeMeta(type: ReminderType | undefined) {
  return REMINDER_TYPE_META.find((t) => t.type === type) ?? REMINDER_TYPE_META[9];
}

export function sortRemindersChronologically(reminders: ReminderItem[]): ReminderItem[] {
  return [...reminders].sort((a, b) => a.time.localeCompare(b.time));
}

export function buildDeduplicationKey(dateIso: string, time: string): string {
  return `${dateIso}_${time}`;
}

export function shouldTriggerReminder(
  reminder: ReminderItem,
  dateIso: string,
  currentTimeHHmm: string,
  weekdayShort: string,
): boolean {
  if (!reminder.enabled) return false;
  if (!reminder.days.includes(weekdayShort)) return false;
  if (reminder.time !== currentTimeHHmm) return false;
  const key = buildDeduplicationKey(dateIso, currentTimeHHmm);
  if (reminder.lastTriggeredKey === key) return false;
  return true;
}

export function computeSnoozeUntilIso(nowEpochMs: number, snoozeMinutes: number): string {
  const safeMin = Math.max(1, Math.min(120, Math.round(snoozeMinutes)));
  return new Date(nowEpochMs + safeMin * 60_000).toISOString();
}

export function validateReminderForm(input: {
  label: string;
  time: string;
  days: string[];
}): { valid: boolean; error?: string } {
  if (!input.label.trim()) {
    return { valid: false, error: 'Please enter a reminder title.' };
  }
  if (!/^\d{2}:\d{2}$/.test(input.time)) {
    return { valid: false, error: 'Choose a valid time (HH:MM).' };
  }
  if (input.days.length === 0) {
    return { valid: false, error: 'Select at least one repeat day.' };
  }
  return { valid: true };
}

export function buildExampleDailySchedule(): Omit<ReminderItem, 'id'>[] {
  const allDays = [...WEEKDAYS_SHORT];
  const gymDays = ['Mon', 'Tue', 'Thu', 'Fri'];
  return [
    {
      label: 'Wake up',
      reminderType: 'wake_up',
      category: 'Habit',
      time: '07:00',
      enabled: true,
      days: allDays,
      sound: 'gentle_bell',
      message: 'Good morning! Start your day hydrated and focused.',
      priority: 'high',
      exactTiming: true,
      snoozeMinutes: 5,
    },
    {
      label: 'Drink water',
      reminderType: 'water',
      category: 'Hydration',
      time: '07:30',
      enabled: true,
      days: allDays,
      sound: 'chime',
      message: 'Start your morning with 500 ml of water.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 10,
    },
    {
      label: 'Breakfast',
      reminderType: 'breakfast',
      category: 'Meal',
      time: '08:00',
      enabled: true,
      days: allDays,
      sound: 'default',
      message: 'Time for breakfast — log calories and protein.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 10,
    },
    {
      label: 'Habit check-in',
      reminderType: 'habit',
      category: 'Habit',
      time: '10:00',
      enabled: true,
      days: allDays,
      sound: 'chime',
      message: 'Quick check-in on your morning habits.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 15,
    },
    {
      label: 'Lunch',
      reminderType: 'lunch',
      category: 'Meal',
      time: '13:00',
      enabled: true,
      days: allDays,
      sound: 'default',
      message: 'Enjoy a balanced lunch and track macros.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 10,
    },
    {
      label: 'Pre-workout',
      reminderType: 'pre_workout',
      category: 'Workout',
      time: '16:30',
      enabled: true,
      days: gymDays,
      sound: 'energetic_pulse',
      message: 'Have light carbs and sip water before lifting.',
      priority: 'high',
      exactTiming: true,
      snoozeMinutes: 5,
    },
    {
      label: 'Gym session',
      reminderType: 'custom',
      category: 'Workout',
      time: '17:00',
      enabled: true,
      days: gymDays,
      sound: 'energetic_pulse',
      message: 'Time to hit the gym and log your sets.',
      priority: 'high',
      exactTiming: true,
      snoozeMinutes: 10,
    },
    {
      label: 'Dinner',
      reminderType: 'dinner',
      category: 'Meal',
      time: '19:00',
      enabled: true,
      days: allDays,
      sound: 'default',
      message: 'Finish your evening meal and hit your fiber goal.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 10,
    },
    {
      label: 'Sleep reminder',
      reminderType: 'sleep',
      category: 'Habit',
      time: '22:00',
      enabled: true,
      days: allDays,
      sound: 'gentle_bell',
      message: 'Wind down and aim for 7–8 hours of restful sleep.',
      priority: 'normal',
      exactTiming: false,
      snoozeMinutes: 15,
    },
  ];
}

export type MembershipTier = 'free' | 'premium';

export type SubscriptionStatus =
  | 'none'
  | 'pending'
  | 'active'
  | 'canceled'
  | 'grace_period'
  | 'on_hold'
  | 'paused'
  | 'expired'
  | 'revoked'
  | 'refunded';

export type BillingCycle = 'monthly' | 'yearly';

export type PremiumFeatureKey =
  | 'unlimited_habits'
  | 'advanced_nutrition'
  | 'ai_diet_planner'
  | 'ai_habit_coach'
  | 'advanced_hydration_analytics'
  | 'unlimited_reminders'
  | 'extended_analytics'
  | 'advanced_streaks'
  | 'cloud_backup'
  | 'export_reports'
  | 'premium_themes'
  | 'advanced_workouts'
  | 'exclusive_achievements'
  | 'ad_free';

export interface SubscriptionPlanSpec {
  productId: string;
  basePlanId: BillingCycle;
  title: string;
  subtitle: string;
  recommended: boolean;
  /** Populated exclusively at runtime from Google Play Billing ProductDetails. */
  localizedPrice: string | null;
  billingPeriodLabel: string;
  savingsBadge?: string;
}

export interface SubscriptionRecord {
  userId: string;
  productId: string;
  basePlanId: BillingCycle;
  /** One-way SHA-256 hash prefix of the Google Play purchase token (never store raw token in UI/clients). */
  purchaseTokenRef: string;
  status: SubscriptionStatus;
  purchaseDateMs: number;
  expirationTimeMs: number | null;
  nextRenewalTimeMs: number | null;
  autoRenewEnabled: boolean;
  verifiedAtMs: number;
  priceAmountMicros?: number;
  currencyCode?: string;
}

export interface AdminSubscriptionConfig {
  productId: string;
  monthlyBasePlanId: string;
  yearlyBasePlanId: string;
  freeMaxCustomHabits: number;
  freeMaxReminders: number;
  enabledPremiumFeatures: PremiumFeatureKey[];
  updatedAtIso: string;
}

export interface AdminSubscriptionMetrics {
  totalUsers: number;
  freeUsers: number;
  premiumSubscribers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  mrrUsd: number;
  yearlyRevenueUsd: number;
  conversionRatePct: number;
}

export const PLAY_SUBSCRIPTION_PRODUCT_ID = 'habitfuel_premium';
export const PLAY_BASE_PLAN_MONTHLY = 'monthly';
export const PLAY_BASE_PLAN_YEARLY = 'yearly';
export const ANDROID_PACKAGE_NAME = 'com.habitfuel.app';

export const FREE_PLAN_FEATURES: readonly string[] = [
  'Daily habit tracking',
  'Basic hydration tracking',
  'Basic nutrition tracking',
  'Basic reminders',
  'Weekly progress',
  'Basic statistics',
  'Limited habit customization',
];

export const PREMIUM_FEATURE_META: Record<
  PremiumFeatureKey,
  { title: string; description: string }
> = {
  unlimited_habits: {
    title: 'Unlimited custom habits',
    description: 'Create unlimited routines beyond the starter habit allowance.',
  },
  advanced_nutrition: {
    title: 'Advanced nutrition tracking',
    description: 'Unlock micronutrient depth, verified-source audits, and macro trends.',
  },
  ai_diet_planner: {
    title: 'AI gym diet planner',
    description: 'Generate personalized training-day and rest-day meal templates.',
  },
  ai_habit_coach: {
    title: 'AI fitness habit coach',
    description: 'Adaptive coaching nudges tuned to your adherence and recovery.',
  },
  advanced_hydration_analytics: {
    title: 'Advanced hydration analytics',
    description: 'Seasonal intake patterns, timing breakdowns, and goal forecasting.',
  },
  unlimited_reminders: {
    title: 'Unlimited customizable reminders',
    description: 'Schedule unlimited wake, meal, hydration, workout, and sleep alerts.',
  },
  extended_analytics: {
    title: 'Monthly and yearly analytics',
    description: 'Explore multi-month and annual progress comparisons.',
  },
  advanced_streaks: {
    title: 'Advanced streak statistics',
    description: 'Deep habit-level consistency curves and recovery streaks.',
  },
  cloud_backup: {
    title: 'Cloud backup and synchronization',
    description: 'Sync habits, nutrition, water, and workouts across devices.',
  },
  export_reports: {
    title: 'Export reports',
    description: 'Export shareable PDF/CSV wellness reports and full backups.',
  },
  premium_themes: {
    title: 'Premium themes',
    description: 'Additional OLED dark and curated Material 3 accent palettes.',
  },
  advanced_workouts: {
    title: 'Advanced workout planning',
    description: 'Periodized splits, progressive overload targets, and volume tracking.',
  },
  exclusive_achievements: {
    title: 'Exclusive achievements',
    description: 'Collect limited-edition milestone badges and seasonal challenges.',
  },
  ad_free: {
    title: 'No advertisements',
    description: 'Zero distractions across every HabitFuel screen.',
  },
};

export interface ComparisonRow {
  label: string;
  free: string;
  premium: string;
}

export const PLAN_COMPARISON_ROWS: readonly ComparisonRow[] = [
  { label: 'Custom habits', free: 'Limited (up to 5)', premium: 'Unlimited' },
  { label: 'Hydration tracking', free: 'Basic daily log', premium: 'Advanced analytics' },
  { label: 'Nutrition & diet', free: 'Basic food diary', premium: 'Advanced + AI gym planner' },
  { label: 'Coaching', free: 'Standard tips', premium: 'AI fitness habit coach' },
  { label: 'Reminders', free: 'Basic schedule', premium: 'Unlimited customizable' },
  { label: 'Analytics range', free: 'Weekly & basic', premium: 'Monthly & yearly' },
  { label: 'Streak insights', free: 'Basic weekly ring', premium: 'Advanced statistics' },
  { label: 'Cloud backup & sync', free: 'Device only', premium: 'Encrypted cloud sync' },
  { label: 'Reports & exports', free: '—', premium: 'Included' },
  { label: 'Themes & workouts', free: 'Core set', premium: 'Premium themes & splits' },
  { label: 'Achievements', free: 'Standard badges', premium: 'Exclusive badges' },
  { label: 'Advertisements', free: 'Standard', premium: 'No advertisements' },
];

export const DEFAULT_SUBSCRIPTION_PLANS: readonly SubscriptionPlanSpec[] = [
  {
    productId: PLAY_SUBSCRIPTION_PRODUCT_ID,
    basePlanId: PLAY_BASE_PLAN_MONTHLY,
    title: 'Premium Monthly',
    subtitle: 'Flexible month-to-month access. Cancel anytime in Google Play.',
    recommended: false,
    localizedPrice: null,
    billingPeriodLabel: '/ month',
  },
  {
    productId: PLAY_SUBSCRIPTION_PRODUCT_ID,
    basePlanId: PLAY_BASE_PLAN_YEARLY,
    title: 'Premium Yearly',
    subtitle: 'Best value for year-round habit consistency and training blocks.',
    recommended: true,
    localizedPrice: null,
    billingPeriodLabel: '/ year',
    savingsBadge: 'Best Value',
  },
];

export const DEFAULT_ADMIN_CONFIG: AdminSubscriptionConfig = {
  productId: PLAY_SUBSCRIPTION_PRODUCT_ID,
  monthlyBasePlanId: PLAY_BASE_PLAN_MONTHLY,
  yearlyBasePlanId: PLAY_BASE_PLAN_YEARLY,
  freeMaxCustomHabits: 5,
  freeMaxReminders: 4,
  enabledPremiumFeatures: Object.keys(PREMIUM_FEATURE_META) as PremiumFeatureKey[],
  updatedAtIso: new Date().toISOString().slice(0, 10),
};

/**
 * Determine whether a verified backend subscription record grants active Premium access.
 * Cancellation (`canceled`) does NOT revoke access while the paid period remains active.
 * `revoked`, `refunded`, `expired`, `pending`, `on_hold`, and `paused` never unlock access.
 */
export function isEntitlementActive(
  record: SubscriptionRecord | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!record) return false;
  if (!record.purchaseTokenRef || !record.productId) return false;

  const isActiveStatus =
    record.status === 'active' ||
    record.status === 'canceled' ||
    record.status === 'grace_period';

  if (!isActiveStatus) return false;
  if (record.expirationTimeMs === null) return false;
  return record.expirationTimeMs > nowMs;
}

export function getMembershipTier(
  record: SubscriptionRecord | null | undefined,
  nowMs: number = Date.now(),
): MembershipTier {
  return isEntitlementActive(record, nowMs) ? 'premium' : 'free';
}

export function hasFeatureAccess(
  record: SubscriptionRecord | null | undefined,
  feature: PremiumFeatureKey,
  enabledFeatures: readonly PremiumFeatureKey[] = DEFAULT_ADMIN_CONFIG.enabledPremiumFeatures,
  nowMs: number = Date.now(),
): boolean {
  if (!enabledFeatures.includes(feature)) return false;
  return isEntitlementActive(record, nowMs);
}

export function formatSubscriptionStatusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'canceled':
      return 'Canceled (active until period end)';
    case 'grace_period':
      return 'Grace period (renewal issue)';
    case 'pending':
      return 'Pending payment confirmation';
    case 'on_hold':
      return 'On hold (update payment in Play)';
    case 'paused':
      return 'Paused';
    case 'expired':
      return 'Expired';
    case 'revoked':
      return 'Revoked';
    case 'refunded':
      return 'Refunded';
    default:
      return 'Free plan';
  }
}

export function maskPurchaseTokenRef(rawRef: string): string {
  const cleaned = rawRef.trim();
  if (!cleaned) return '—';
  if (cleaned.length <= 10) return '••••••';
  return `${cleaned.slice(0, 6)}…${cleaned.slice(-4)}`;
}

export function buildPlayStoreManageUrl(
  productId: string = PLAY_SUBSCRIPTION_PRODUCT_ID,
  packageName: string = ANDROID_PACKAGE_NAME,
): string {
  const params = new URLSearchParams({ sku: productId, package: packageName });
  return `https://play.google.com/store/account/subscriptions?${params.toString()}`;
}

export function computeAdminMetrics(
  records: readonly SubscriptionRecord[],
  totalRegisteredUsers: number,
  nowMs: number = Date.now(),
): AdminSubscriptionMetrics {
  const activeRecords = records.filter((r) => isEntitlementActive(r, nowMs));
  const expiredCount = records.filter(
    (r) =>
      r.status === 'expired' ||
      r.status === 'revoked' ||
      r.status === 'refunded' ||
      (r.expirationTimeMs !== null && r.expirationTimeMs <= nowMs),
  ).length;

  let mrrMicros = 0;
  let yearlyMicros = 0;

  for (const rec of activeRecords) {
    const micros = rec.priceAmountMicros ?? 0;
    if (rec.basePlanId === 'yearly') {
      yearlyMicros += micros;
      mrrMicros += micros / 12;
    } else {
      mrrMicros += micros;
    }
  }

  const premiumSubscribers = activeRecords.length;
  const safeTotal = Math.max(totalRegisteredUsers, premiumSubscribers);
  const freeUsers = Math.max(0, safeTotal - premiumSubscribers);
  const conversionRatePct =
    safeTotal > 0 ? Math.round((premiumSubscribers / safeTotal) * 1000) / 10 : 0;

  return {
    totalUsers: safeTotal,
    freeUsers,
    premiumSubscribers,
    activeSubscriptions: activeRecords.length,
    expiredSubscriptions: expiredCount,
    mrrUsd: Math.round((mrrMicros / 1_000_000) * 100) / 100,
    yearlyRevenueUsd: Math.round((yearlyMicros / 1_000_000) * 100) / 100,
    conversionRatePct,
  };
}

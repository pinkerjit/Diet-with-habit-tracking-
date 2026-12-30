import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  computeAdminMetrics,
  DEFAULT_ADMIN_CONFIG,
  PREMIUM_FEATURE_META,
  type PremiumFeatureKey,
  type SubscriptionRecord,
} from '../utils/subscriptionLogic';

interface AdminSubscriptionViewProps {
  isVerifiedAdmin: boolean;
  totalUsers: number;
  subscriptionRecords: readonly SubscriptionRecord[];
}

export function AdminSubscriptionView({
  isVerifiedAdmin,
  totalUsers,
  subscriptionRecords,
}: AdminSubscriptionViewProps) {
  const metrics = computeAdminMetrics(subscriptionRecords, totalUsers);

  if (!isVerifiedAdmin) {
    return (
      <div className="max-w-2xl mx-auto p-8 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#E6A23C]/15 text-[#B4690E] dark:text-[#F0BA65] flex items-center justify-center">
          <Lock className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Administrator Access Required</h1>
        <p className="text-sm text-[#596054] dark:text-[#9CA594] leading-relaxed">
          The HabitFuel Subscription Admin Dashboard is restricted strictly to verified
          administrators listed in the protected Firestore <span className="font-mono text-xs">/admins/&#123;uid&#125;</span> registry.
          Ordinary accounts cannot view revenue totals or grant themselves Premium access.
        </p>
        <div className="p-4 rounded-2xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227] text-xs space-y-1.5">
          <p className="font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#6F9E3C]" aria-hidden="true" />
            Verified Security Protections Active
          </p>
          <p className="text-[#596054] dark:text-[#9CA594]">
            Client writes to <span className="font-mono">/subscriptions</span> and{' '}
            <span className="font-mono">/admins</span> are blocked in deployed Firestore security
            rules. Only the Google Play Developer API backend can update entitlements.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Subscription Admin Dashboard
          </h1>
          <p className="text-sm text-[#596054] dark:text-[#9CA594] mt-1">
            Live revenue metrics, subscriber counts, and Google Play Console product mapping.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-xl bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#93C552] text-xs font-bold inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          Verified Admin
        </span>
      </div>

      {/* 8 Requested KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total registered users', value: String(metrics.totalUsers) },
          { label: 'Free users', value: String(metrics.freeUsers) },
          { label: 'Premium subscribers', value: String(metrics.premiumSubscribers) },
          { label: 'Active subscriptions', value: String(metrics.activeSubscriptions) },
          { label: 'Expired / revoked', value: String(metrics.expiredSubscriptions) },
          { label: 'Monthly recurring rev.', value: `$${metrics.mrrUsd.toFixed(2)}` },
          { label: 'Yearly sub. revenue', value: `$${metrics.yearlyRevenueUsd.toFixed(2)}` },
          { label: 'Conversion rate', value: `${metrics.conversionRatePct}%` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227]"
          >
            <p className="text-xs text-[#787E73] dark:text-[#9CA594]">{kpi.label}</p>
            <p className="text-2xl font-bold tabular-nums mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Product ID & Entitlement Configuration */}
      <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Play Console Product Mapping</h2>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">
              Configured securely via backend environment &amp; Firestore <span className="font-mono">/subscriptionConfig</span>.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#B4690E] dark:text-[#F0BA65] inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Server-enforced
          </span>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227]">
            <p className="text-[#787E73] dark:text-[#9CA594]">Product ID</p>
            <p className="font-mono font-semibold mt-0.5">{DEFAULT_ADMIN_CONFIG.productId}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227]">
            <p className="text-[#787E73] dark:text-[#9CA594]">Monthly base plan</p>
            <p className="font-mono font-semibold mt-0.5">{DEFAULT_ADMIN_CONFIG.monthlyBasePlanId}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F7F2] dark:bg-[#141812] border border-[#DCE2D4] dark:border-[#2B3227]">
            <p className="text-[#787E73] dark:text-[#9CA594]">Yearly base plan</p>
            <p className="font-mono font-semibold mt-0.5">{DEFAULT_ADMIN_CONFIG.yearlyBasePlanId}</p>
          </div>
        </div>

        <div className="pt-2">
          <p className="text-xs font-semibold mb-2">Managed Premium Feature Entitlements</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(PREMIUM_FEATURE_META) as PremiumFeatureKey[]).map((key) => (
              <span
                key={key}
                className="px-2.5 py-1 rounded-lg bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187] text-[11px] font-medium"
              >
                {PREMIUM_FEATURE_META[key].title}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

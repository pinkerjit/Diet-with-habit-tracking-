import type { ReactNode } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import {
  hasFeatureAccess,
  PREMIUM_FEATURE_META,
  type PremiumFeatureKey,
  type SubscriptionRecord,
} from '../utils/subscriptionLogic';

interface PremiumFeatureGateProps {
  feature: PremiumFeatureKey;
  subscription: SubscriptionRecord | null;
  enabledFeatures?: readonly PremiumFeatureKey[];
  onUpgrade: () => void;
  children: ReactNode;
}

export function PremiumFeatureGate({
  feature,
  subscription,
  enabledFeatures,
  onUpgrade,
  children,
}: PremiumFeatureGateProps) {
  if (hasFeatureAccess(subscription, feature, enabledFeatures)) {
    return <>{children}</>;
  }

  const meta = PREMIUM_FEATURE_META[feature];

  return (
    <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#23381D] via-[#182414] to-[#111410] border border-[#6F9E3C]/40 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[#6F9E3C]/20 border border-[#6F9E3C]/40 text-[#93C552] flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#93C552]">
          HabitFuel Premium
        </p>
        <h3 className="text-lg font-bold text-white">{meta.title}</h3>
        <p className="text-xs text-[#C5CDBB] leading-relaxed">{meta.description}</p>
      </div>
      <button
        type="button"
        onClick={onUpgrade}
        className="min-h-[44px] px-5 rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
      >
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        View Premium Plans
      </button>
      <p className="text-[11px] text-[#9CA594]">
        Access unlocks immediately once Google Play purchase verification completes.
      </p>
    </div>
  );
}

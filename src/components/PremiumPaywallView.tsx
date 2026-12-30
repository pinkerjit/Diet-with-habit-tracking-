import { useState } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildPlayStoreManageUrl,
  DEFAULT_SUBSCRIPTION_PLANS,
  FREE_PLAN_FEATURES,
  PLAN_COMPARISON_ROWS,
  PREMIUM_FEATURE_META,
  formatSubscriptionStatusLabel,
  type BillingCycle,
  type PremiumFeatureKey,
  type SubscriptionRecord,
} from '../utils/subscriptionLogic';
import { PremiumFeatureGate } from './PremiumFeatureGate';

interface PremiumPaywallViewProps {
  subscription: SubscriptionRecord | null;
  isGoogleSignedIn: boolean;
  onRestorePurchases: () => Promise<void>;
  onOpenGoogleSignIn: () => Promise<unknown>;
  onClose?: () => void;
}

export function PremiumPaywallView({
  subscription,
  isGoogleSignedIn,
  onRestorePurchases,
  onOpenGoogleSignIn,
  onClose,
}: PremiumPaywallViewProps) {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>('yearly');
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'terms' | 'privacy' | null>(null);
  const [previewGateFeature, setPreviewGateFeature] = useState<PremiumFeatureKey>('ai_diet_planner');

  const selectedPlan =
    DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.basePlanId === selectedCycle) ??
    DEFAULT_SUBSCRIPTION_PLANS[1];

  const handleSubscribe = () => {
    setFeedback({
      tone: 'info',
      text: isGoogleSignedIn
        ? `Live purchases for "${selectedPlan.title}" run inside the Android Google Play build and are verified via the Play Developer API backend. No charge or mock unlock was made in this web preview.`
        : 'Sign in with Google first, then subscribe via the HabitFuel Android app installed from Google Play. No mock purchase was granted.',
    });
  };

  const handleRestore = async () => {
    setRestoring(true);
    setFeedback(null);
    try {
      await onRestorePurchases();
      setFeedback({
        tone: 'success',
        text: subscription
          ? `Verified status refreshed: ${formatSubscriptionStatusLabel(subscription.status)}.`
          : 'Checked your account. No active Google Play subscription was found.',
      });
    } catch {
      setFeedback({
        tone: 'info',
        text: 'Unable to check subscription right now. Sign in with Google and ensure rules/backend are configured.',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Deep Forest Hero Paywall */}
      <section className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#23381D] via-[#182414] to-[#111410] border border-[#6F9E3C]/40 text-white space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6F9E3C] to-[#4E7725] flex items-center justify-center shadow-[0_12px_32px_rgba(111,158,60,0.38)] shrink-0">
              <Crown className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">HabitFuel Premium</h1>
              <p className="text-sm text-[#C5CDBB] mt-0.5">
                AI coaching, advanced gym nutrition, multi-year analytics, and encrypted cloud sync.
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Premium view"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Plan Selector Cards — Zero hardcoded prices */}
        <div className="grid sm:grid-cols-2 gap-4">
          {DEFAULT_SUBSCRIPTION_PLANS.map((plan) => {
            const selected = selectedCycle === plan.basePlanId;
            return (
              <button
                key={plan.basePlanId}
                type="button"
                onClick={() => setSelectedCycle(plan.basePlanId)}
                aria-pressed={selected}
                className={`text-left p-5 rounded-2xl border transition-all ${
                  selected
                    ? 'bg-[#23381D]/95 border-[#93C552] ring-2 ring-[#6F9E3C]/50'
                    : 'bg-[#161D14]/85 border-[#2B3227] hover:border-[#4E7725]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-white">{plan.title}</span>
                  {plan.recommended && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#6F9E3C]/25 text-[#B7E187]">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#C5CDBB] mt-1.5">{plan.subtitle}</p>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-lg font-bold text-white">
                    {plan.localizedPrice ?? 'Price from Google Play'}
                  </span>
                  <span className="text-xs text-[#C5CDBB]">{plan.billingPeriodLabel}</span>
                </div>
                <p className="text-[11px] text-[#9CA594] mt-1 font-mono">
                  {plan.productId} · {plan.basePlanId}
                </p>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl text-xs font-medium flex items-start justify-between gap-3 ${
              feedback.tone === 'success'
                ? 'bg-[#6F9E3C]/20 border border-[#93C552]/40 text-[#D4F0B2]'
                : 'bg-[#2D9CDB]/20 border border-[#2D9CDB]/40 text-[#BAE6FD]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleSubscribe}
            className="flex-1 min-h-[52px] px-6 rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(111,158,60,0.35)] transition-colors"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Subscribe to {selectedPlan.title}
          </button>
          <button
            type="button"
            onClick={() => void handleRestore()}
            disabled={restoring}
            className="min-h-[52px] px-5 rounded-2xl border border-white/20 hover:bg-white/10 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${restoring ? 'animate-spin' : ''}`} aria-hidden="true" />
            Restore purchases
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs text-[#C5CDBB]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#93C552] shrink-0" aria-hidden="true" />
            <span>Server-verified via Google Play Developer API · Never unlocked locally</span>
          </div>
          {!isGoogleSignedIn && (
            <button
              type="button"
              onClick={() => void onOpenGoogleSignIn()}
              className="text-[#93C552] font-semibold hover:underline"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </section>

      {/* Free vs Premium Comparison Matrix */}
      <section className="p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
        <div>
          <h2 className="text-lg font-bold">Free vs Premium</h2>
          <p className="text-xs text-[#787E73] dark:text-[#9CA594] mt-0.5">
            Compare everything included in the Free plan with HabitFuel Premium.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E8ECE3] dark:border-[#2B3227] text-[#787E73] dark:text-[#9CA594]">
                <th className="py-2.5 pr-4 font-semibold">Feature</th>
                <th className="py-2.5 px-4 font-semibold">Free</th>
                <th className="py-2.5 pl-4 font-semibold text-[#4E7725] dark:text-[#93C552]">
                  Premium
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8ECE3] dark:divide-[#2B3227]">
              {PLAN_COMPARISON_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 pr-4 font-semibold">{row.label}</td>
                  <td className="py-3 px-4 text-[#787E73] dark:text-[#9CA594]">{row.free}</td>
                  <td className="py-3 pl-4 font-semibold text-[#4E7725] dark:text-[#93C552]">
                    {row.premium}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Benefits Grid + Live Feature Gate Preview */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-4">
          <h2 className="text-lg font-bold">Included in HabitFuel Premium</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {(Object.keys(PREMIUM_FEATURE_META) as PremiumFeatureKey[]).map((key) => (
              <div key={key} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#EDF5E3] dark:bg-[#233018] text-[#6F9E3C] dark:text-[#93C552] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold">{PREMIUM_FEATURE_META[key].title}</p>
                  <p className="text-[11px] text-[#787E73] dark:text-[#9CA594]">
                    {PREMIUM_FEATURE_META[key].description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E8ECE3] dark:border-[#2B3227]">
            <p className="text-xs font-semibold mb-2">Free plan includes</p>
            <p className="text-xs text-[#787E73] dark:text-[#9CA594]">
              {FREE_PLAN_FEATURES.join(' · ')}
            </p>
          </div>
        </section>

        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Feature Gate Preview</h2>
            <select
              aria-label="Preview gated premium feature"
              value={previewGateFeature}
              onChange={(e) => setPreviewGateFeature(e.target.value as PremiumFeatureKey)}
              className="h-9 px-2.5 rounded-xl bg-white dark:bg-[#1C2119] border border-[#DCE2D4] dark:border-[#2B3227] text-xs"
            >
              {(Object.keys(PREMIUM_FEATURE_META) as PremiumFeatureKey[]).map((key) => (
                <option key={key} value={key}>
                  {PREMIUM_FEATURE_META[key].title}
                </option>
              ))}
            </select>
          </div>
          <PremiumFeatureGate
            feature={previewGateFeature}
            subscription={subscription}
            onUpgrade={handleSubscribe}
          >
            <div className="p-6 rounded-3xl bg-[#EDF5E3] dark:bg-[#1E2B16] border border-[#6F9E3C]/40 text-center space-y-2">
              <p className="text-sm font-bold text-[#4E7725] dark:text-[#93C552]">
                Unlocked via Verified Entitlement
              </p>
              <p className="text-xs text-[#596054] dark:text-[#C5CDBB]">
                {PREMIUM_FEATURE_META[previewGateFeature].title} is active for your account.
              </p>
            </div>
          </PremiumFeatureGate>
        </section>
      </div>

      {/* Terms, Privacy & Cancellation Disclosures */}
      <footer className="p-5 rounded-2xl bg-[#EDF2E7] dark:bg-[#141812] border border-[#E8ECE3] dark:border-[#2B3227] text-center space-y-2.5">
        <p className="text-xs text-[#596054] dark:text-[#9CA594] max-w-2xl mx-auto leading-relaxed">
          Subscriptions renew automatically unless canceled in Google Play at least 24 hours before
          the end of the current billing period. Canceling never immediately removes access—you keep
          HabitFuel Premium until your paid period ends.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setLegalDialog('terms')}
            className="text-[#4E7725] dark:text-[#93C552] hover:underline"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => setLegalDialog('privacy')}
            className="text-[#4E7725] dark:text-[#93C552] hover:underline"
          >
            Privacy Policy
          </button>
          <a
            href={buildPlayStoreManageUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D75B8] dark:text-[#7AD3FA] hover:underline inline-flex items-center gap-1"
          >
            Manage in Google Play
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </footer>

      {legalDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalDialog === 'terms' ? 'Terms and Conditions' : 'Privacy Policy'}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalDialog(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {legalDialog === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                aria-label="Close legal dialog"
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F6F7F2] dark:hover:bg-[#232920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#596054] dark:text-[#9CA594] leading-relaxed">
              {legalDialog === 'terms'
                ? 'HabitFuel Premium is billed through Google Play Billing as an auto-renewing Monthly or Yearly subscription. Payments are charged to your Google Play account upon confirmation. You may cancel anytime via Google Play Subscriptions; paid access remains active through the end of the billing cycle. Refunds and chargebacks are managed by Google Play and immediately update server-verified entitlements.'
                : 'HabitFuel keeps health, nutrition, and hydration records private to your account. Only a one-way cryptographic hash reference of your Google Play purchase token is stored for entitlement verification—raw payment credentials are never received by HabitFuel.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalDialog(null)}
              className="w-full min-h-[42px] rounded-2xl bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

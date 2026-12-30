import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlayStoreManageUrl,
  computeAdminMetrics,
  getMembershipTier,
  hasFeatureAccess,
  isEntitlementActive,
  maskPurchaseTokenRef,
  PLAN_COMPARISON_ROWS,
  PREMIUM_FEATURE_META,
  type SubscriptionRecord,
} from './subscriptionLogic';

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const DAY_MS = 86_400_000;

function makeRecord(overrides: Partial<SubscriptionRecord> = {}): SubscriptionRecord {
  return {
    userId: 'user_123',
    productId: 'habitfuel_premium',
    basePlanId: 'monthly',
    purchaseTokenRef: 'sha256_abc123def456ghi789',
    status: 'active',
    purchaseDateMs: NOW - 10 * DAY_MS,
    expirationTimeMs: NOW + 20 * DAY_MS,
    nextRenewalTimeMs: NOW + 20 * DAY_MS,
    autoRenewEnabled: true,
    verifiedAtMs: NOW - 1_000,
    priceAmountMicros: 9_990_000,
    currencyCode: 'USD',
    ...overrides,
  };
}

test('active subscription grants premium tier and feature access', () => {
  const rec = makeRecord();
  assert.equal(isEntitlementActive(rec, NOW), true);
  assert.equal(getMembershipTier(rec, NOW), 'premium');
  assert.equal(hasFeatureAccess(rec, 'ai_diet_planner', undefined, NOW), true);
});

test('canceled subscription keeps premium access until paid period ends', () => {
  const canceledActive = makeRecord({
    status: 'canceled',
    autoRenewEnabled: false,
    expirationTimeMs: NOW + 5 * DAY_MS,
  });
  assert.equal(isEntitlementActive(canceledActive, NOW), true);

  const canceledEnded = makeRecord({
    status: 'canceled',
    autoRenewEnabled: false,
    expirationTimeMs: NOW - 1_000,
  });
  assert.equal(isEntitlementActive(canceledEnded, NOW), false);
  assert.equal(getMembershipTier(canceledEnded, NOW), 'free');
});

test('expired, revoked, refunded, pending, on_hold, and paused do not grant access', () => {
  for (const status of ['expired', 'revoked', 'refunded', 'pending', 'on_hold', 'paused'] as const) {
    const rec = makeRecord({ status, expirationTimeMs: NOW + 10 * DAY_MS });
    assert.equal(isEntitlementActive(rec, NOW), false, `${status} must stay locked`);
    assert.equal(hasFeatureAccess(rec, 'export_reports', undefined, NOW), false);
  }
});

test('grace_period retains access only while expiration is in the future', () => {
  assert.equal(
    isEntitlementActive(makeRecord({ status: 'grace_period', expirationTimeMs: NOW + DAY_MS }), NOW),
    true,
  );
  assert.equal(
    isEntitlementActive(makeRecord({ status: 'grace_period', expirationTimeMs: NOW - DAY_MS }), NOW),
    false,
  );
});

test('missing token ref or null record always denies premium access', () => {
  assert.equal(isEntitlementActive(null, NOW), false);
  assert.equal(isEntitlementActive(makeRecord({ purchaseTokenRef: '' }), NOW), false);
});

test('feature flag removal disables a premium feature even for active subscribers', () => {
  const rec = makeRecord();
  assert.equal(hasFeatureAccess(rec, 'ai_habit_coach', ['unlimited_habits'], NOW), false);
  assert.equal(hasFeatureAccess(rec, 'unlimited_habits', ['unlimited_habits'], NOW), true);
});

test('maskPurchaseTokenRef hides middle characters and handles empty strings', () => {
  assert.equal(maskPurchaseTokenRef('sha256_abc123def456ghi789'), 'sha256…i789');
  assert.equal(maskPurchaseTokenRef('short'), '••••••');
  assert.equal(maskPurchaseTokenRef(''), '—');
});

test('buildPlayStoreManageUrl encodes product and package query parameters', () => {
  const url = buildPlayStoreManageUrl('habitfuel_premium', 'com.habitfuel.app');
  assert.equal(
    url,
    'https://play.google.com/store/account/subscriptions?sku=habitfuel_premium&package=com.habitfuel.app',
  );
});

test('computeAdminMetrics calculates MRR, yearly revenue, and conversion rate accurately', () => {
  const records: SubscriptionRecord[] = [
    makeRecord({ userId: 'u1', basePlanId: 'monthly', priceAmountMicros: 10_000_000 }),
    makeRecord({ userId: 'u2', basePlanId: 'yearly', priceAmountMicros: 120_000_000 }),
    makeRecord({ userId: 'u3', status: 'expired', expirationTimeMs: NOW - DAY_MS }),
    makeRecord({ userId: 'u4', status: 'refunded', expirationTimeMs: NOW + DAY_MS }),
  ];
  const m = computeAdminMetrics(records, 10, NOW);
  assert.equal(m.totalUsers, 10);
  assert.equal(m.freeUsers, 8);
  assert.equal(m.premiumSubscribers, 2);
  assert.equal(m.activeSubscriptions, 2);
  assert.equal(m.expiredSubscriptions, 2);
  assert.equal(m.mrrUsd, 20);
  assert.equal(m.yearlyRevenueUsd, 120);
  assert.equal(m.conversionRatePct, 20);
});

test('all 14 requested premium features and comparison rows are defined', () => {
  assert.equal(Object.keys(PREMIUM_FEATURE_META).length, 14);
  assert.ok(PLAN_COMPARISON_ROWS.length >= 12);
});

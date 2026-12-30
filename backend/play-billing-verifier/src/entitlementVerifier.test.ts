import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePlayV2Response,
  hashPurchaseToken,
  validateVerifyRequestBody,
} from './entitlementVerifier';

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const FUTURE_ISO = new Date(NOW + 25 * 86_400_000).toISOString();
const PAST_ISO = new Date(NOW - 86_400_000).toISOString();
const TOKEN = 'purchase_token_example_1234567890';

test('validateVerifyRequestBody rejects wrong package, wrong product, and short token', () => {
  assert.equal(
    validateVerifyRequestBody(
      { purchaseToken: 'short', productId: 'habitfuel_premium', packageName: 'com.habitfuel.app' },
      'com.habitfuel.app',
      ['habitfuel_premium'],
    ).valid,
    false,
  );
  assert.equal(
    validateVerifyRequestBody(
      { purchaseToken: TOKEN, productId: 'hacked_plan', packageName: 'com.habitfuel.app' },
      'com.habitfuel.app',
      ['habitfuel_premium'],
    ).valid,
    false,
  );
  assert.equal(
    validateVerifyRequestBody(
      { purchaseToken: TOKEN, productId: 'habitfuel_premium', packageName: 'com.other.app' },
      'com.habitfuel.app',
      ['habitfuel_premium'],
    ).valid,
    false,
  );
  assert.equal(
    validateVerifyRequestBody(
      { purchaseToken: TOKEN, productId: 'habitfuel_premium', packageName: 'com.habitfuel.app' },
      'com.habitfuel.app',
      ['habitfuel_premium'],
    ).valid,
    true,
  );
});

test('evaluatePlayV2Response keeps canceled subscription active until expiry and hashes token', () => {
  const result = evaluatePlayV2Response({
    userId: 'uid_abc',
    purchaseToken: TOKEN,
    expectedProductId: 'habitfuel_premium',
    tokenPepper: 'test_pepper',
    nowMs: NOW,
    apiResponse: {
      subscriptionState: 'SUBSCRIPTION_STATE_CANCELED',
      startTime: new Date(NOW - 5 * 86_400_000).toISOString(),
      lineItems: [
        {
          productId: 'habitfuel_premium',
          expiryTime: FUTURE_ISO,
          autoRenewingPlan: { autoRenewEnabled: false },
          offerDetails: { basePlanId: 'yearly' },
        },
      ],
    },
  });

  assert.equal(result.status, 'canceled');
  assert.equal(result.basePlanId, 'yearly');
  assert.equal(result.grantsPremiumAccess, true);
  assert.equal(result.nextRenewalTimeMs, null);
  assert.notEqual(result.purchaseTokenRef, TOKEN);
  assert.equal(result.purchaseTokenRef, hashPurchaseToken(TOKEN, 'test_pepper'));
});

test('evaluatePlayV2Response revokes access on expired or revoked subscriptions', () => {
  const expired = evaluatePlayV2Response({
    userId: 'uid_abc',
    purchaseToken: TOKEN,
    expectedProductId: 'habitfuel_premium',
    tokenPepper: 'test_pepper',
    nowMs: NOW,
    apiResponse: {
      subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED',
      lineItems: [{ productId: 'habitfuel_premium', expiryTime: PAST_ISO }],
    },
  });
  assert.equal(expired.grantsPremiumAccess, false);

  const revoked = evaluatePlayV2Response({
    userId: 'uid_abc',
    purchaseToken: TOKEN,
    expectedProductId: 'habitfuel_premium',
    tokenPepper: 'test_pepper',
    nowMs: NOW,
    revoked: true,
    apiResponse: {
      subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
      lineItems: [{ productId: 'habitfuel_premium', expiryTime: FUTURE_ISO }],
    },
  });
  assert.equal(revoked.status, 'revoked');
  assert.equal(revoked.grantsPremiumAccess, false);
});

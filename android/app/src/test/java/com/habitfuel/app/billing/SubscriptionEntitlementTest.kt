package com.habitfuel.app.billing

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SubscriptionEntitlementTest {

    private val now = 1_798_545_600_000L
    private val dayMs = 86_400_000L

    @Test
    fun activeVerifiedSubscription_unlocksPremiumFeatures() {
        val state = EntitlementState(
            tier = MembershipTier.PREMIUM,
            status = SubscriptionStatus.ACTIVE,
            productId = SubscriptionConstants.PRODUCT_ID_PREMIUM,
            purchaseTokenRef = "sha256_valid_ref",
            expirationTimeMs = now + 30 * dayMs,
            signatureVerifiedByServer = true
        )
        assertTrue(
            EntitlementEvaluator.hasFeatureAccess(state, PremiumFeature.AI_DIET_PLANNER, nowMs = now)
        )
    }

    @Test
    fun canceledSubscription_retainsAccessWhilePaidPeriodActive() {
        assertTrue(
            EntitlementEvaluator.isActive(
                status = SubscriptionStatus.CANCELED,
                expirationTimeMs = now + 3 * dayMs,
                verifiedByServer = true,
                hasTokenRef = true,
                nowMs = now
            )
        )
        assertFalse(
            EntitlementEvaluator.isActive(
                status = SubscriptionStatus.CANCELED,
                expirationTimeMs = now - 1_000L,
                verifiedByServer = true,
                hasTokenRef = true,
                nowMs = now
            )
        )
    }

    @Test
    fun unverifiedLocalClaim_neverUnlocksPremium() {
        val forged = EntitlementState(
            tier = MembershipTier.PREMIUM,
            status = SubscriptionStatus.ACTIVE,
            productId = SubscriptionConstants.PRODUCT_ID_PREMIUM,
            purchaseTokenRef = "fake",
            expirationTimeMs = now + 365 * dayMs,
            signatureVerifiedByServer = false
        )
        assertFalse(
            EntitlementEvaluator.hasFeatureAccess(forged, PremiumFeature.EXPORT_REPORTS, nowMs = now)
        )
    }

    @Test
    fun expiredRevokedRefundedPending_denyAccess() {
        val blocked = listOf(
            SubscriptionStatus.EXPIRED,
            SubscriptionStatus.REVOKED,
            SubscriptionStatus.REFUNDED,
            SubscriptionStatus.PENDING,
            SubscriptionStatus.ON_HOLD,
            SubscriptionStatus.PAUSED
        )
        blocked.forEach { status ->
            assertFalse(
                "Expected $status to deny access",
                EntitlementEvaluator.isActive(
                    status = status,
                    expirationTimeMs = now + 10 * dayMs,
                    verifiedByServer = true,
                    hasTokenRef = true,
                    nowMs = now
                )
            )
        }
    }

    @Test
    fun disabledFeatureFlag_locksEvenForActiveSubscribers() {
        val state = EntitlementState(
            tier = MembershipTier.PREMIUM,
            status = SubscriptionStatus.ACTIVE,
            productId = SubscriptionConstants.PRODUCT_ID_PREMIUM,
            purchaseTokenRef = "sha256_valid_ref",
            expirationTimeMs = now + 10 * dayMs,
            signatureVerifiedByServer = true
        )
        assertFalse(
            EntitlementEvaluator.hasFeatureAccess(
                entitlement = state,
                feature = PremiumFeature.AI_HABIT_COACH,
                enabledFeatures = setOf(PremiumFeature.UNLIMITED_HABITS),
                nowMs = now
            )
        )
    }
}

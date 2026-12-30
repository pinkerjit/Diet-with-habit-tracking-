package com.habitfuel.app.billing

import com.android.billingclient.api.ProductDetails

object SubscriptionConstants {
    const val PRODUCT_ID_PREMIUM = "habitfuel_premium"
    const val BASE_PLAN_MONTHLY = "monthly"
    const val BASE_PLAN_YEARLY = "yearly"
    const val PACKAGE_NAME = "com.habitfuel.app"

    fun playStoreManagementUrl(
        productId: String = PRODUCT_ID_PREMIUM,
        packageName: String = PACKAGE_NAME
    ): String =
        "https://play.google.com/store/account/subscriptions?sku=$productId&package=$packageName"
}

enum class MembershipTier { FREE, PREMIUM }

enum class SubscriptionStatus {
    NONE,
    PENDING,
    ACTIVE,
    CANCELED,
    GRACE_PERIOD,
    ON_HOLD,
    PAUSED,
    EXPIRED,
    REVOKED,
    REFUNDED;

    companion object {
        fun fromWire(value: String?): SubscriptionStatus = when (value?.lowercase()) {
            "pending" -> PENDING
            "active" -> ACTIVE
            "canceled" -> CANCELED
            "grace_period" -> GRACE_PERIOD
            "on_hold" -> ON_HOLD
            "paused" -> PAUSED
            "expired" -> EXPIRED
            "revoked" -> REVOKED
            "refunded" -> REFUNDED
            else -> NONE
        }
    }
}

enum class PremiumFeature(val title: String, val description: String) {
    UNLIMITED_HABITS("Unlimited custom habits", "Create unlimited routines beyond the starter allowance."),
    ADVANCED_NUTRITION("Advanced nutrition tracking", "Micronutrient depth, verified food audits, and macro trends."),
    AI_DIET_PLANNER("AI gym diet planner", "Personalized training-day and rest-day meal templates."),
    AI_HABIT_COACH("AI fitness habit coach", "Adaptive coaching nudges tuned to your adherence."),
    ADVANCED_HYDRATION("Advanced hydration analytics", "Seasonal intake patterns and timing breakdowns."),
    UNLIMITED_REMINDERS("Unlimited customizable reminders", "Schedule unlimited wake, meal, water, and workout alerts."),
    EXTENDED_ANALYTICS("Monthly and yearly analytics", "Explore multi-month and annual progress trends."),
    ADVANCED_STREAKS("Advanced streak statistics", "Deep habit-level consistency and recovery streaks."),
    CLOUD_BACKUP("Cloud backup and synchronization", "Sync habits, nutrition, water, and workouts across devices."),
    EXPORT_REPORTS("Export reports", "Shareable PDF/CSV wellness reports and full backups."),
    PREMIUM_THEMES("Premium themes", "Additional OLED dark and Material 3 accent palettes."),
    ADVANCED_WORKOUTS("Advanced workout planning", "Periodized splits and progressive overload targets."),
    EXCLUSIVE_ACHIEVEMENTS("Exclusive achievements", "Limited-edition milestone badges and challenges."),
    AD_FREE("No advertisements", "Zero distractions across every HabitFuel screen.")
}

data class SubscriptionPlanUi(
    val productId: String,
    val basePlanId: String,
    val offerToken: String,
    val title: String,
    val formattedPrice: String, // Localized price from Google Play Billing ONLY (never hardcoded)
    val billingPeriodLabel: String,
    val recommended: Boolean,
    val productDetails: ProductDetails
)

data class EntitlementState(
    val tier: MembershipTier = MembershipTier.FREE,
    val status: SubscriptionStatus = SubscriptionStatus.NONE,
    val productId: String? = null,
    val basePlanId: String? = null,
    val purchaseTokenRef: String? = null,
    val purchaseDateMs: Long? = null,
    val expirationTimeMs: Long? = null,
    val nextRenewalTimeMs: Long? = null,
    val autoRenewEnabled: Boolean = false,
    val verifiedAtMs: Long? = null,
    val signatureVerifiedByServer: Boolean = false
) {
    val isPremiumActive: Boolean
        get() = EntitlementEvaluator.isActive(
            status = status,
            expirationTimeMs = expirationTimeMs,
            verifiedByServer = signatureVerifiedByServer,
            hasTokenRef = !purchaseTokenRef.isNullOrBlank()
        )
}

object EntitlementEvaluator {
    /**
     * Strict entitlement rule:
     * - Premium access is ONLY granted when backend-verified.
     * - `CANCELED` and `GRACE_PERIOD` retain access ONLY while expirationTimeMs > nowMs.
     * - `EXPIRED`, `REVOKED`, `REFUNDED`, `PENDING`, `ON_HOLD`, `PAUSED`, and `NONE` NEVER unlock access.
     */
    fun isActive(
        status: SubscriptionStatus,
        expirationTimeMs: Long?,
        verifiedByServer: Boolean,
        hasTokenRef: Boolean,
        nowMs: Long = System.currentTimeMillis()
    ): Boolean {
        if (!verifiedByServer || !hasTokenRef) return false
        val allowed = status == SubscriptionStatus.ACTIVE ||
            status == SubscriptionStatus.CANCELED ||
            status == SubscriptionStatus.GRACE_PERIOD
        if (!allowed) return false
        return expirationTimeMs != null && expirationTimeMs > nowMs
    }

    fun hasFeatureAccess(
        entitlement: EntitlementState,
        feature: PremiumFeature,
        enabledFeatures: Set<PremiumFeature> = PremiumFeature.entries.toSet(),
        nowMs: Long = System.currentTimeMillis()
    ): Boolean {
        if (feature !in enabledFeatures) return false
        return isActive(
            status = entitlement.status,
            expirationTimeMs = entitlement.expirationTimeMs,
            verifiedByServer = entitlement.signatureVerifiedByServer,
            hasTokenRef = !entitlement.purchaseTokenRef.isNullOrBlank(),
            nowMs = nowMs
        )
    }
}

sealed interface BillingEvent {
    data class PurchaseVerified(val entitlement: EntitlementState) : BillingEvent
    data class PurchasePending(val message: String) : BillingEvent
    data object PurchaseCanceled : BillingEvent
    data class BillingError(val responseCode: Int, val message: String) : BillingEvent
}

data class AdminSubscriptionMetrics(
    val totalUsers: Int,
    val freeUsers: Int,
    val premiumSubscribers: Int,
    val activeSubscriptions: Int,
    val expiredSubscriptions: Int,
    val mrrUsd: Double,
    val yearlyRevenueUsd: Double,
    val conversionRatePct: Double
)

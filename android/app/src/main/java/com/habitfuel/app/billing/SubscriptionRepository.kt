package com.habitfuel.app.billing

import android.app.Activity
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.Purchase
import com.habitfuel.app.data.local.dao.SubscriptionDao
import com.habitfuel.app.data.local.entity.SubscriptionEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Single source of truth for HabitFuel subscription entitlements.
 * - Verifies EVERY purchase and restore through SubscriptionVerificationClient before unlocking.
 * - Acknowledges verified purchases with Google Play so they are never auto-refunded after 3 days.
 * - Caches only non-sensitive metadata (hashed purchaseTokenRef) in Room.
 */
@Singleton
class SubscriptionRepository @Inject constructor(
    private val billingManager: BillingManager,
    private val verificationClient: SubscriptionVerificationClient,
    private val subscriptionDao: SubscriptionDao
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _entitlement = MutableStateFlow(EntitlementState())
    val entitlement: StateFlow<EntitlementState> = _entitlement.asStateFlow()

    val plans: StateFlow<List<SubscriptionPlanUi>> = billingManager.plans
    val billingError: StateFlow<String?> = billingManager.errorBanner
    val billingEvents: SharedFlow<BillingEvent> = billingManager.billingEvents

    private var activeUserId: String = ""
    private var idTokenProvider: (suspend () -> String?)? = null

    fun attachUser(userId: String, fetchIdToken: suspend () -> String?) {
        activeUserId = userId
        idTokenProvider = fetchIdToken
        billingManager.startConnection()

        scope.launch {
            subscriptionDao.observeEntitlement(userId).collect { entity ->
                _entitlement.value = entity?.toEntitlementState() ?: EntitlementState()
            }
        }

        scope.launch {
            billingManager.purchasedStream.collect { purchase ->
                verifyAndAcknowledgePurchase(purchase)
            }
        }
    }

    fun refreshPlans() {
        billingManager.querySubscriptionPlans()
    }

    fun purchase(activity: Activity, plan: SubscriptionPlanUi) {
        billingManager.launchSubscriptionPurchase(activity, plan)
    }

    fun restorePurchases(onDone: (Result<EntitlementState>) -> Unit) {
        billingManager.restorePurchases { purchases, result ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                onDone(
                    Result.failure(
                        IllegalStateException(
                            BillingManager.readableBillingError(result.responseCode, result.debugMessage)
                        )
                    )
                )
                return@restorePurchases
            }

            if (purchases.isEmpty()) {
                scope.launch {
                    if (activeUserId.isNotBlank()) {
                        subscriptionDao.clearEntitlement(activeUserId)
                    }
                    onDone(Result.success(EntitlementState()))
                }
                return@restorePurchases
            }

            scope.launch {
                val activePurchase = purchases.firstOrNull {
                    it.purchaseState == Purchase.PurchaseState.PURCHASED
                }
                if (activePurchase == null) {
                    onDone(Result.success(EntitlementState(status = SubscriptionStatus.PENDING)))
                    return@launch
                }
                onDone(verifyAndAcknowledgePurchase(activePurchase))
            }
        }
    }

    private suspend fun verifyAndAcknowledgePurchase(purchase: Purchase): Result<EntitlementState> {
        val productId = purchase.products.firstOrNull() ?: return Result.failure(
            IllegalStateException("Missing product ID on purchase.")
        )
        val idToken = idTokenProvider?.invoke()
            ?: return Result.failure(IllegalStateException("Sign in before verifying subscription."))

        val verification = verificationClient.verifySubscription(
            idToken = idToken,
            requestPayload = BackendVerificationRequest(
                purchaseToken = purchase.purchaseToken,
                productId = productId
            )
        )

        val state = verification.getOrElse { return Result.failure(it) }

        if (state.signatureVerifiedByServer && activeUserId.isNotBlank()) {
            subscriptionDao.upsertEntitlement(state.toEntity(activeUserId))
            // Acknowledge ONLY after backend verification succeeds
            if (!purchase.isAcknowledged) {
                billingManager.acknowledgePurchase(purchase.purchaseToken)
            }
        }

        _entitlement.value = state
        return Result.success(state)
    }

    fun hasAccess(feature: PremiumFeature): Boolean =
        EntitlementEvaluator.hasFeatureAccess(_entitlement.value, feature)

    fun clearError() = billingManager.clearError()

    private fun SubscriptionEntity.toEntitlementState(): EntitlementState {
        val parsedStatus = SubscriptionStatus.fromWire(status)
        val active = EntitlementEvaluator.isActive(
            status = parsedStatus,
            expirationTimeMs = expirationTimeMs,
            verifiedByServer = signatureVerifiedByServer,
            hasTokenRef = purchaseTokenRef.isNotBlank()
        )
        return EntitlementState(
            tier = if (active) MembershipTier.PREMIUM else MembershipTier.FREE,
            status = parsedStatus,
            productId = productId,
            basePlanId = basePlanId,
            purchaseTokenRef = purchaseTokenRef,
            purchaseDateMs = purchaseDateMs,
            expirationTimeMs = expirationTimeMs,
            nextRenewalTimeMs = nextRenewalTimeMs,
            autoRenewEnabled = autoRenewEnabled,
            verifiedAtMs = verifiedAtMs,
            signatureVerifiedByServer = signatureVerifiedByServer
        )
    }

    private fun EntitlementState.toEntity(userId: String) = SubscriptionEntity(
        userId = userId,
        productId = productId.orEmpty(),
        basePlanId = basePlanId.orEmpty(),
        purchaseTokenRef = purchaseTokenRef.orEmpty(),
        status = status.name.lowercase(),
        purchaseDateMs = purchaseDateMs ?: 0L,
        expirationTimeMs = expirationTimeMs,
        nextRenewalTimeMs = nextRenewalTimeMs,
        autoRenewEnabled = autoRenewEnabled,
        verifiedAtMs = verifiedAtMs ?: System.currentTimeMillis(),
        signatureVerifiedByServer = signatureVerifiedByServer
    )
}

package com.habitfuel.app.billing

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.*
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Production Google Play Billing Library v7.1.1 integration.
 * - Fetches localized subscription prices directly from Google Play Console (never hardcoded).
 * - Handles connection retries, pending purchases, acknowledgements, restore purchases, and errors.
 * - Forwards raw purchase tokens ONLY to the trusted backend verifier (never unlocks locally).
 */
@Singleton
class BillingManager @Inject constructor(
    @ApplicationContext private val context: Context
) : PurchasesUpdatedListener, BillingClientStateListener {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _plans = MutableStateFlow<List<SubscriptionPlanUi>>(emptyList())
    val plans: StateFlow<List<SubscriptionPlanUi>> = _plans.asStateFlow()

    private val _isConnected = MutableStateFlow(false)
    val isConnected: StateFlow<Boolean> = _isConnected.asStateFlow()

    private val _errorBanner = MutableStateFlow<String?>(null)
    val errorBanner: StateFlow<String?> = _errorBanner.asStateFlow()

    private val _pendingPurchaseToken = MutableSharedFlow<Purchase>(extraBufferCapacity = 4)
    val purchasedStream: SharedFlow<Purchase> = _pendingPurchaseToken.asSharedFlow()

    private val _billingEvents = MutableSharedFlow<BillingEvent>(extraBufferCapacity = 8)
    val billingEvents: SharedFlow<BillingEvent> = _billingEvents.asSharedFlow()

    private var reconnectAttempt = 0

    private val pendingPurchasesParams = PendingPurchasesParams.newBuilder()
        .enableOneTimeProducts()
        .enablePrepaidPlans()
        .build()

    private val billingClient: BillingClient = BillingClient.newBuilder(context)
        .setListener(this)
        .enablePendingPurchases(pendingPurchasesParams)
        .build()

    fun startConnection() {
        if (billingClient.isReady) {
            _isConnected.value = true
            querySubscriptionPlans()
            return
        }
        billingClient.startConnection(this)
    }

    override fun onBillingSetupFinished(result: BillingResult) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                reconnectAttempt = 0
                _isConnected.value = true
                _errorBanner.value = null
                querySubscriptionPlans()
            }
            BillingClient.BillingResponseCode.BILLING_UNAVAILABLE -> {
                _isConnected.value = false
                _errorBanner.value = "Google Play Billing is unavailable on this device."
                _billingEvents.tryEmit(BillingEvent.BillingError(result.responseCode, result.debugMessage))
            }
            else -> {
                _isConnected.value = false
                _errorBanner.value = readableBillingError(result.responseCode, result.debugMessage)
                _billingEvents.tryEmit(BillingEvent.BillingError(result.responseCode, result.debugMessage))
                scheduleReconnect()
            }
        }
    }

    override fun onBillingServiceDisconnected() {
        _isConnected.value = false
        scheduleReconnect()
    }

    private fun scheduleReconnect() {
        if (reconnectAttempt >= 5) return
        val delayMs = (1000L shl reconnectAttempt).coerceAtMost(30_000L)
        reconnectAttempt += 1
        scope.launch {
            delay(delayMs)
            startConnection()
        }
    }

    fun querySubscriptionPlans() {
        if (!billingClient.isReady) {
            startConnection()
            return
        }
        val products = listOf(
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(SubscriptionConstants.PRODUCT_ID_PREMIUM)
                .setProductType(BillingClient.ProductType.SUBS)
                .build()
        )
        val params = QueryProductDetailsParams.newBuilder().setProductList(products).build()

        billingClient.queryProductDetailsAsync(params) { result, detailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                _errorBanner.value = readableBillingError(result.responseCode, result.debugMessage)
                return@queryProductDetailsAsync
            }

            val mapped = detailsList.flatMap { product ->
                product.subscriptionOfferDetails.orEmpty().mapNotNull { offer ->
                    val phase = offer.pricingPhases.pricingPhaseList.lastOrNull() ?: return@mapNotNull null
                    val basePlanId = offer.basePlanId
                    val isYearly = basePlanId == SubscriptionConstants.BASE_PLAN_YEARLY
                    SubscriptionPlanUi(
                        productId = product.productId,
                        basePlanId = basePlanId,
                        offerToken = offer.offerToken,
                        title = if (isYearly) "Premium Yearly" else "Premium Monthly",
                        formattedPrice = phase.formattedPrice,
                        billingPeriodLabel = if (isYearly) "/ year" else "/ month",
                        recommended = isYearly,
                        productDetails = product
                    )
                }
            }.sortedBy { if (it.recommended) 1 else 0 }

            _plans.value = mapped
        }
    }

    fun launchSubscriptionPurchase(activity: Activity, plan: SubscriptionPlanUi): BillingResult {
        val productDetailsParams = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(plan.productDetails)
            .setOfferToken(plan.offerToken)
            .build()

        val flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(productDetailsParams))
            .build()

        return billingClient.launchBillingFlow(activity, flowParams)
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                purchases.orEmpty().forEach { handlePurchase(it) }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                _billingEvents.tryEmit(BillingEvent.PurchaseCanceled)
            }
            else -> {
                val msg = readableBillingError(result.responseCode, result.debugMessage)
                _errorBanner.value = msg
                _billingEvents.tryEmit(BillingEvent.BillingError(result.responseCode, msg))
            }
        }
    }

    private fun handlePurchase(purchase: Purchase) {
        when (purchase.purchaseState) {
            Purchase.PurchaseState.PENDING -> {
                _billingEvents.tryEmit(
                    BillingEvent.PurchasePending(
                        "Payment is pending confirmation in Google Play. Premium unlocks automatically once verified."
                    )
                )
            }
            Purchase.PurchaseState.PURCHASED -> {
                // Forward immediately to repository for trusted backend verification
                // before granting entitlement or acknowledging.
                _pendingPurchaseToken.tryEmit(purchase)
            }
            else -> Unit
        }
    }

    suspend fun acknowledgePurchase(purchaseToken: String): Result<Unit> =
        suspendCancellableCoroutine { cont ->
            val params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchaseToken)
                .build()
            billingClient.acknowledgePurchase(params) { result ->
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    cont.resume(Result.success(Unit)) {}
                } else {
                    cont.resume(
                        Result.failure(
                            IllegalStateException(
                                readableBillingError(result.responseCode, result.debugMessage)
                            )
                        )
                    ) {}
                }
            }
        }

    fun restorePurchases(onResult: (List<Purchase>, BillingResult) -> Unit) {
        if (!billingClient.isReady) {
            startConnection()
            return
        }
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS)
            .build()
        billingClient.queryPurchasesAsync(params) { result, purchases ->
            onResult(purchases, result)
        }
    }

    fun clearError() {
        _errorBanner.value = null
    }

    fun destroy() {
        scope.cancel()
        if (billingClient.isReady) {
            billingClient.endConnection()
        }
    }

    companion object {
        fun readableBillingError(code: Int, debug: String): String = when (code) {
            BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE,
            BillingClient.BillingResponseCode.NETWORK_ERROR ->
                "Unable to reach Google Play. Check your internet connection and retry."
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ->
                "You already have an active HabitFuel Premium subscription. Tap Restore Purchases."
            BillingClient.BillingResponseCode.DEVELOPER_ERROR ->
                "Subscription product configuration mismatch. Verify product IDs in Play Console."
            BillingClient.BillingResponseCode.ITEM_UNAVAILABLE ->
                "This subscription plan is currently unavailable in your region."
            else -> debug.ifBlank { "Billing error (code $code). Please try again." }
        }
    }
}

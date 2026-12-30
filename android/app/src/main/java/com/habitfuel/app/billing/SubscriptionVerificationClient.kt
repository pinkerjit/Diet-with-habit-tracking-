package com.habitfuel.app.billing

import com.habitfuel.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton

data class BackendVerificationRequest(
    val purchaseToken: String,
    val productId: String,
    val packageName: String = SubscriptionConstants.PACKAGE_NAME
)

/**
 * Calls the trusted HabitFuel verification backend (backed by Google Play Developer API).
 * Authenticates every call with the signed-in user's Firebase ID token.
 * NEVER grants premium locally if verification fails or times out.
 */
@Singleton
class SubscriptionVerificationClient @Inject constructor() {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    suspend fun verifySubscription(
        idToken: String,
        requestPayload: BackendVerificationRequest
    ): Result<EntitlementState> = withContext(Dispatchers.IO) {
        val baseUrl = BuildConfig.BILLING_BACKEND_URL.trimEnd('/')
        if (baseUrl.contains("YOUR_VERIFIER_HOST") || !baseUrl.startsWith("https://")) {
            return@withContext Result.failure(
                IllegalStateException(
                    "Billing verification backend URL is not configured. Set HABITFUEL_BILLING_BACKEND_URL."
                )
            )
        }

        val bodyJson = JSONObject()
            .put("purchaseToken", requestPayload.purchaseToken)
            .put("productId", requestPayload.productId)
            .put("packageName", requestPayload.packageName)
            .toString()

        val request = Request.Builder()
            .url("$baseUrl/api/billing/verify-subscription")
            .header("Authorization", "Bearer $idToken")
            .header("Content-Type", "application/json")
            .post(bodyJson.toRequestBody(jsonMediaType))
            .build()

        runCatching {
            client.newCall(request).execute().use { response ->
                val rawBody = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val errorMsg = runCatching {
                        JSONObject(rawBody).optString("error")
                    }.getOrNull().takeUnless { it.isNullOrBlank() }
                        ?: "Subscription verification failed (HTTP ${response.code})."
                    throw IllegalStateException(errorMsg)
                }

                val json = JSONObject(rawBody)
                val status = SubscriptionStatus.fromWire(json.optString("status"))
                val expirationMs = if (json.has("expirationTimeMs") && !json.isNull("expirationTimeMs")) {
                    json.optLong("expirationTimeMs")
                } else null
                val nextRenewalMs = if (json.has("nextRenewalTimeMs") && !json.isNull("nextRenewalTimeMs")) {
                    json.optLong("nextRenewalTimeMs")
                } else null
                val tokenRef = json.optString("purchaseTokenRef")
                val serverVerified = json.optBoolean("verified", false)

                val active = EntitlementEvaluator.isActive(
                    status = status,
                    expirationTimeMs = expirationMs,
                    verifiedByServer = serverVerified,
                    hasTokenRef = tokenRef.isNotBlank()
                )

                EntitlementState(
                    tier = if (active) MembershipTier.PREMIUM else MembershipTier.FREE,
                    status = status,
                    productId = json.optString("productId").ifBlank { null },
                    basePlanId = json.optString("basePlanId").ifBlank { null },
                    purchaseTokenRef = tokenRef.ifBlank { null },
                    purchaseDateMs = json.optLong("purchaseDateMs").takeIf { it > 0 },
                    expirationTimeMs = expirationMs,
                    nextRenewalTimeMs = nextRenewalMs,
                    autoRenewEnabled = json.optBoolean("autoRenewEnabled", false),
                    verifiedAtMs = json.optLong("verifiedAtMs", System.currentTimeMillis()),
                    signatureVerifiedByServer = serverVerified
                )
            }
        }
    }
}

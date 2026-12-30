package com.habitfuel.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Local cache of a backend-verified Google Play subscription entitlement.
 * Raw Google Play purchase tokens are NEVER persisted in Room — only a SHA-256 reference.
 * Premium access is derived exclusively from verified backend responses.
 */
@Entity(tableName = "subscription_entitlements")
data class SubscriptionEntity(
    @PrimaryKey val userId: String,
    val productId: String,
    val basePlanId: String,
    val purchaseTokenRef: String,
    val status: String,
    val purchaseDateMs: Long,
    val expirationTimeMs: Long?,
    val nextRenewalTimeMs: Long?,
    val autoRenewEnabled: Boolean,
    val verifiedAtMs: Long,
    val signatureVerifiedByServer: Boolean
)

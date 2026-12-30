package com.habitfuel.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.habitfuel.app.data.local.entity.SubscriptionEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface SubscriptionDao {
    @Query("SELECT * FROM subscription_entitlements WHERE userId = :userId LIMIT 1")
    fun observeEntitlement(userId: String): Flow<SubscriptionEntity?>

    @Query("SELECT * FROM subscription_entitlements WHERE userId = :userId LIMIT 1")
    suspend fun getEntitlement(userId: String): SubscriptionEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertEntitlement(entity: SubscriptionEntity)

    @Query("DELETE FROM subscription_entitlements WHERE userId = :userId")
    suspend fun clearEntitlement(userId: String)
}

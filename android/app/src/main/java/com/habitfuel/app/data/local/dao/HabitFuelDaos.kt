package com.habitfuel.app.data.local.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.habitfuel.app.data.local.entity.*
import kotlinx.coroutines.flow.Flow

@Dao
interface UserDao {
    @Query("SELECT * FROM users LIMIT 1")
    fun observeCurrentUser(): Flow<UserEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertUser(user: UserEntity)

    @Query("DELETE FROM users")
    suspend fun clearUser()
}

@Dao
interface HabitDao {
    @Query("SELECT * FROM habits WHERE isArchived = 0 ORDER BY createdAtEpochMs ASC")
    fun observeActiveHabits(): Flow<List<HabitEntity>>

    @Query("SELECT COUNT(*) FROM habits WHERE isArchived = 0")
    suspend fun countActiveHabits(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertHabit(habit: HabitEntity): Long

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertHabits(habits: List<HabitEntity>)

    @Update
    suspend fun updateHabit(habit: HabitEntity)

    @Delete
    suspend fun deleteHabit(habit: HabitEntity)

    @Query("SELECT * FROM habit_logs WHERE dateIso = :dateIso")
    fun observeLogsForDate(dateIso: String): Flow<List<HabitLogEntity>>

    @Query("SELECT * FROM habit_logs WHERE dateIso BETWEEN :startIso AND :endIso")
    fun observeLogsInRange(startIso: String, endIso: String): Flow<List<HabitLogEntity>>

    @Query("SELECT * FROM habit_logs WHERE habitId = :habitId AND dateIso = :dateIso LIMIT 1")
    suspend fun findLog(habitId: Long, dateIso: String): HabitLogEntity?

    // Unique index on (habitId, dateIso) combined with IGNORE prevents duplicate check-ins
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertLogIgnoreDuplicate(log: HabitLogEntity): Long

    @Query("DELETE FROM habit_logs WHERE habitId = :habitId AND dateIso = :dateIso")
    suspend fun deleteLogForDate(habitId: Long, dateIso: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertHabitLog(log: HabitLogEntity)
}

@Dao
interface NutritionDao {
    @Query("SELECT * FROM meal_entries WHERE dateIso = :dateIso ORDER BY loggedAtEpochMs DESC")
    fun observeMealsForDate(dateIso: String): Flow<List<MealEntryEntity>>

    @Query("SELECT * FROM meal_entries WHERE dateIso BETWEEN :startIso AND :endIso ORDER BY loggedAtEpochMs DESC")
    fun observeMealsInRange(startIso: String, endIso: String): Flow<List<MealEntryEntity>>

    @Query("SELECT * FROM meal_entries ORDER BY loggedAtEpochMs DESC LIMIT 30")
    fun observeRecentMeals(): Flow<List<MealEntryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertMeal(entry: MealEntryEntity): Long

    @Update
    suspend fun updateMeal(entry: MealEntryEntity)

    @Delete
    suspend fun deleteMeal(entry: MealEntryEntity)

    @Query("SELECT * FROM favorite_foods ORDER BY createdAtEpochMs DESC")
    fun observeFavoriteFoods(): Flow<List<FavoriteFoodEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFavoriteFood(food: FavoriteFoodEntity): Long

    @Delete
    suspend fun deleteFavoriteFood(food: FavoriteFoodEntity)

    @Query("SELECT * FROM meal_plan_templates ORDER BY planScope, dayOfWeek, mealType")
    fun observeMealPlans(): Flow<List<MealPlanEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMealPlan(plan: MealPlanEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMealPlans(plans: List<MealPlanEntity>)

    @Delete
    suspend fun deleteMealPlan(plan: MealPlanEntity)
}

@Dao
interface HydrationDao {
    @Query("SELECT * FROM water_logs WHERE dateIso = :dateIso ORDER BY loggedAtEpochMs DESC")
    fun observeWaterLogsForDate(dateIso: String): Flow<List<WaterLogEntity>>

    @Query("SELECT * FROM water_logs WHERE dateIso BETWEEN :startIso AND :endIso ORDER BY dateIso DESC, loggedAtEpochMs DESC")
    fun observeWaterLogsInRange(startIso: String, endIso: String): Flow<List<WaterLogEntity>>

    @Query("SELECT * FROM water_logs WHERE dateIso = :dateIso ORDER BY loggedAtEpochMs DESC LIMIT 1")
    suspend fun findLatestLogForDate(dateIso: String): WaterLogEntity?

    @Query("SELECT COALESCE(SUM(amountMl), 0) FROM water_logs WHERE dateIso = :dateIso")
    fun observeTotalWaterMl(dateIso: String): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertWaterLog(log: WaterLogEntity): Long

    @Delete
    suspend fun deleteWaterLog(log: WaterLogEntity)
}

@Dao
interface WorkoutDao {
    @Query("SELECT * FROM workout_routines ORDER BY id ASC")
    fun observeRoutines(): Flow<List<WorkoutRoutineEntity>>

    @Query("SELECT * FROM workout_exercises WHERE routineId = :routineId ORDER BY id ASC")
    fun observeExercises(routineId: Long): Flow<List<WorkoutExerciseEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertRoutine(routine: WorkoutRoutineEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertExercises(exercises: List<WorkoutExerciseEntity>)

    @Update
    suspend fun updateExercise(exercise: WorkoutExerciseEntity)
}

@Dao
interface AchievementDao {
    @Query("SELECT * FROM achievements ORDER BY isUnlocked DESC, category ASC")
    fun observeAchievements(): Flow<List<AchievementEntity>>

    @Query("SELECT * FROM achievements")
    suspend fun getAllSnapshot(): List<AchievementEntity>

    // Primary key id + IGNORE guarantees an already-awarded badge is never inserted twice
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIfAbsent(item: AchievementEntity): Long

    @Query(
        """
        UPDATE achievements
        SET currentValue = :currentValue,
            isUnlocked = CASE WHEN isUnlocked = 1 THEN 1 ELSE :isUnlocked END,
            unlockedAtEpochMs = CASE
                WHEN isUnlocked = 1 THEN unlockedAtEpochMs
                WHEN :isUnlocked = 1 THEN :unlockedAtEpochMs
                ELSE NULL
            END
        WHERE id = :id
        """
    )
    suspend fun updateProgressPreserveUnlock(
        id: String,
        currentValue: Int,
        isUnlocked: Boolean,
        unlockedAtEpochMs: Long?
    )

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<AchievementEntity>)
}

@Dao
interface ReminderDao {
    @Query("SELECT * FROM reminders ORDER BY hour ASC, minute ASC")
    fun observeReminders(): Flow<List<ReminderEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReminder(reminder: ReminderEntity): Long

    @Delete
    suspend fun deleteReminder(reminder: ReminderEntity)
}

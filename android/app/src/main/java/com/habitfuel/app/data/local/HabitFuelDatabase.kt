package com.habitfuel.app.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import com.habitfuel.app.data.local.dao.*
import com.habitfuel.app.data.local.entity.*

@Database(
    entities = [
        UserEntity::class,
        HabitEntity::class,
        HabitLogEntity::class,
        MealEntryEntity::class,
        FavoriteFoodEntity::class,
        MealPlanEntity::class,
        WaterLogEntity::class,
        WorkoutRoutineEntity::class,
        WorkoutExerciseEntity::class,
        AchievementEntity::class,
        ReminderEntity::class,
        SubscriptionEntity::class
    ],
    version = 4,
    exportSchema = true
)
abstract class HabitFuelDatabase : RoomDatabase() {
    abstract fun userDao(): UserDao
    abstract fun habitDao(): HabitDao
    abstract fun nutritionDao(): NutritionDao
    abstract fun hydrationDao(): HydrationDao
    abstract fun workoutDao(): WorkoutDao
    abstract fun achievementDao(): AchievementDao
    abstract fun reminderDao(): ReminderDao
    abstract fun subscriptionDao(): SubscriptionDao

    companion object {
        const val DATABASE_NAME = "habitfuel_local.db"
    }
}

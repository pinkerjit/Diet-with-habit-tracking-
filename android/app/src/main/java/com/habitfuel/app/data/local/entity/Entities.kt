package com.habitfuel.app.data.local.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "users")
data class UserEntity(
    @PrimaryKey val id: String,
    val displayName: String,
    val email: String,
    val fitnessGoal: String, // "muscle_gain", "fat_loss", "maintenance", "general_fitness", "healthy_eating"
    val age: Int = 27,
    val sex: String = "male",
    val heightCm: Float,
    val weightKg: Float,
    val targetWeightKg: Float,
    val activityLevel: String,
    val dietaryPreference: String = "balanced",
    val allergiesCsv: String = "",
    val dailyCalorieTarget: Int,
    val proteinTargetG: Int,
    val carbsTargetG: Int,
    val fatsTargetG: Int,
    val fiberTargetG: Int = 30,
    val waterTargetMl: Int,
    val createdAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "habits")
data class HabitEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val category: String, // "Fitness", "Nutrition", "Hydration", "Recovery", "Mindset"
    val iconName: String = "check_circle",
    val colorHex: String = "#8B5CF6",
    val scheduleType: String = "daily", // "daily", "weekly", "selected_days"
    val selectedDaysCsv: String = "1,2,3,4,5,6,7", // 1 = Mon .. 7 = Sun
    val targetLabel: String = "1 completion",
    val targetFrequencyPerWeek: Int = 7,
    val reminderTime: String? = null,
    val isArchived: Boolean = false,
    val createdAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "habit_logs",
    foreignKeys = [
        ForeignKey(
            entity = HabitEntity::class,
            parentColumns = ["id"],
            childColumns = ["habitId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["habitId", "dateIso"], unique = true)]
)
data class HabitLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val habitId: Long,
    val dateIso: String, // yyyy-MM-dd
    val isCompleted: Boolean,
    val completedAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "meal_entries",
    indices = [Index(value = ["dateIso"])]
)
data class MealEntryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val dateIso: String,
    val mealType: String, // "Breakfast", "Morning snack", "Lunch", "Evening snack", "Dinner", "Pre-workout", "Post-workout"
    val name: String,
    val servingLabel: String,
    val calories: Int,
    val proteinG: Float,
    val carbsG: Float,
    val fatsG: Float,
    val fiberG: Float = 0f,
    val dataSource: String = "estimated", // "verified" or "estimated"
    val loggedAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "favorite_foods")
data class FavoriteFoodEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val servingLabel: String,
    val defaultMealType: String,
    val calories: Int,
    val proteinG: Float,
    val carbsG: Float,
    val fatsG: Float,
    val fiberG: Float = 0f,
    val dataSource: String = "estimated",
    val createdAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "meal_plan_templates")
data class MealPlanEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val planScope: String = "weekly", // "daily" or "weekly"
    val dayOfWeek: Int, // 0 = Every day, 1 = Monday .. 7 = Sunday
    val mealType: String,
    val title: String,
    val servingLabel: String = "1 serving",
    val calories: Int,
    val proteinG: Float,
    val carbsG: Float,
    val fatsG: Float,
    val fiberG: Float = 0f,
    val dataSource: String = "estimated",
    val prepMinutes: Int
)

@Entity(
    tableName = "water_logs",
    indices = [Index(value = ["dateIso"])]
)
data class WaterLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val dateIso: String,
    val amountMl: Int,
    val containerLabel: String = "Glass",
    val loggedAtEpochMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "workout_routines")
data class WorkoutRoutineEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val focusArea: String,
    val estimatedMinutes: Int,
    val scheduledDay: String
)

@Entity(
    tableName = "workout_exercises",
    foreignKeys = [
        ForeignKey(
            entity = WorkoutRoutineEntity::class,
            parentColumns = ["id"],
            childColumns = ["routineId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["routineId"])]
)
data class WorkoutExerciseEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val routineId: Long,
    val name: String,
    val targetSets: Int,
    val targetReps: String,
    val restSeconds: Int,
    val weightKg: Float,
    val completedSets: Int = 0
)

@Entity(tableName = "achievements")
data class AchievementEntity(
    @PrimaryKey val id: String,
    val title: String,
    val description: String,
    val category: String,
    val targetValue: Int,
    val currentValue: Int,
    val isUnlocked: Boolean,
    val unlockedAtEpochMs: Long? = null
)

@Entity(tableName = "reminders")
data class ReminderEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val label: String,
    val reminderType: String = "custom", // wake_up, habit, breakfast, lunch, dinner, pre_workout, post_workout, water, sleep, custom
    val category: String, // "Hydration", "Habit", "Meal", "Workout"
    val hour: Int,
    val minute: Int,
    val isEnabled: Boolean = true,
    val repeatDaysCsv: String = "1,2,3,4,5,6,7",
    val message: String = "",
    val soundName: String = "default", // default, chime, gentle_bell, energetic_pulse, silent
    val priority: String = "normal", // low, normal, high
    val useExactAlarm: Boolean = false,
    val snoozeMinutes: Int = 10,
    val lastTriggeredDateKey: String? = null
)

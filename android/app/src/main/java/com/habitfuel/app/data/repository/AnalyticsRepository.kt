package com.habitfuel.app.data.repository

import com.habitfuel.app.data.local.dao.AchievementDao
import com.habitfuel.app.data.local.dao.HabitDao
import com.habitfuel.app.data.local.dao.HydrationDao
import com.habitfuel.app.data.local.dao.NutritionDao
import com.habitfuel.app.data.local.entity.AchievementEntity
import com.habitfuel.app.data.local.entity.HabitEntity
import com.habitfuel.app.data.local.entity.HabitLogEntity
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow

enum class AnalyticsRange(val label: String, val days: Int?) {
    WEEK("7 days", 7),
    MONTH("30 days", 30),
    QUARTER("90 days", 90),
    ALL("All time", null)
}

data class HabitStreakSnapshot(
    val habitId: Long,
    val title: String,
    val currentStreak: Int,
    val longestStreak: Int,
    val completedCount: Int,
    val scheduledCount: Int
)

data class PeriodStatistics(
    val totalCompletedHabits: Int,
    val habitCompletionPercent: Int,
    val totalWaterMl: Int,
    val totalCalories: Int,
    val totalProteinG: Float,
    val currentStreak: Int,
    val longestStreak: Int,
    val habitStreaks: List<HabitStreakSnapshot>
)

@Singleton
class AnalyticsRepository @Inject constructor(
    private val habitDao: HabitDao,
    private val nutritionDao: NutritionDao,
    private val hydrationDao: HydrationDao,
    private val achievementDao: AchievementDao
) {
    fun observeAchievements(): Flow<List<AchievementEntity>> =
        achievementDao.observeAchievements()

    fun observeHabitLogsInRange(startIso: String, endIso: String): Flow<List<HabitLogEntity>> =
        habitDao.observeLogsInRange(startIso, endIso)

    fun observeMealsInRange(startIso: String, endIso: String) =
        nutritionDao.observeMealsInRange(startIso, endIso)

    fun observeWaterLogsInRange(startIso: String, endIso: String) =
        hydrationDao.observeWaterLogsInRange(startIso, endIso)

    fun calculateGlobalStreaks(
        completedDates: Set<LocalDate>,
        today: LocalDate = LocalDate.now()
    ): Pair<Int, Int> {
        if (completedDates.isEmpty()) return 0 to 0

        var cursor = if (completedDates.contains(today)) today else today.minusDays(1)
        var current = 0
        while (completedDates.contains(cursor)) {
            current += 1
            cursor = cursor.minusDays(1)
        }

        val sorted = completedDates.sorted()
        var longest = 1
        var run = 1
        for (i in 1 until sorted.size) {
            if (sorted[i - 1].plusDays(1) == sorted[i]) {
                run += 1
                if (run > longest) longest = run
            } else {
                run = 1
            }
        }
        return current to maxOf(longest, current)
    }

    fun calculateHabitStreak(
        habit: HabitEntity,
        completedDatesForHabit: Set<LocalDate>,
        today: LocalDate = LocalDate.now()
    ): Int {
        val scheduledDays = habit.selectedDaysCsv
            .split(",")
            .mapNotNull { it.trim().toIntOrNull() }
            .toSet()

        fun isScheduled(date: LocalDate): Boolean =
            habit.scheduleType != "selected_days" || scheduledDays.contains(date.dayOfWeek.value)

        var cursor = when {
            completedDatesForHabit.contains(today) -> today
            !isScheduled(today.minusDays(1)) || completedDatesForHabit.contains(today.minusDays(1)) -> today.minusDays(1)
            else -> return 0
        }

        var streak = 0
        repeat(365) {
            if (completedDatesForHabit.contains(cursor)) {
                streak += 1
            } else if (isScheduled(cursor)) {
                return streak
            }
            cursor = cursor.minusDays(1)
        }
        return streak
    }

    /**
     * Evaluates and persists all 8 HabitFuel achievements using SQLite duplicate-safe updates.
     * Existing unlockedAtEpochMs timestamps are preserved and never awarded twice.
     */
    suspend fun syncAchievements(
        totalUniqueCheckIns: Int,
        bestStreak: Int,
        hydrationGoalDays: Int,
        uniqueWorkoutDates: Int,
        proteinGoalDays: Int,
        nowEpochMs: Long = System.currentTimeMillis()
    ) {
        val defs = listOf(
            AchievementEntity("ach_first_habit", "First Habit", "Complete your first habit check-in.", "Habits", 1, totalUniqueCheckIns.coerceAtMost(1), totalUniqueCheckIns >= 1),
            AchievementEntity("ach_streak_3", "3-Day Streak", "Maintain a 3-day habit streak.", "Consistency", 3, bestStreak.coerceAtMost(3), bestStreak >= 3),
            AchievementEntity("ach_streak_7", "7-Day Streak", "Maintain a 7-day habit streak.", "Consistency", 7, bestStreak.coerceAtMost(7), bestStreak >= 7),
            AchievementEntity("ach_streak_14", "14-Day Streak", "Maintain a 14-day habit streak.", "Consistency", 14, bestStreak.coerceAtMost(14), bestStreak >= 14),
            AchievementEntity("ach_streak_30", "30-Day Streak", "Maintain a 30-day habit streak.", "Consistency", 30, bestStreak.coerceAtMost(30), bestStreak >= 30),
            AchievementEntity("ach_hydration_champion", "Hydration Champion", "Meet your daily water target on 5 days.", "Hydration", 5, hydrationGoalDays.coerceAtMost(5), hydrationGoalDays >= 5),
            AchievementEntity("ach_gym_consistency", "Gym Consistency", "Complete 3 workout sessions.", "Workouts", 3, uniqueWorkoutDates.coerceAtMost(3), uniqueWorkoutDates >= 3),
            AchievementEntity("ach_nutrition_master", "Nutrition Master", "Hit 85%+ of your protein target on 3 days.", "Nutrition", 3, proteinGoalDays.coerceAtMost(3), proteinGoalDays >= 3)
        )

        defs.forEach { badge ->
            val unlockTime = if (badge.isUnlocked) nowEpochMs else null
            achievementDao.insertIfAbsent(badge.copy(unlockedAtEpochMs = unlockTime))
            achievementDao.updateProgressPreserveUnlock(
                id = badge.id,
                currentValue = badge.currentValue,
                isUnlocked = badge.isUnlocked,
                unlockedAtEpochMs = unlockTime
            )
        }
    }
}

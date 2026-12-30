package com.habitfuel.app.data.repository

import com.habitfuel.app.data.local.dao.*
import com.habitfuel.app.data.local.entity.*
import kotlinx.coroutines.flow.Flow
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class HabitRepository @Inject constructor(
    private val habitDao: HabitDao
) {
    fun observeActiveHabits(): Flow<List<HabitEntity>> = habitDao.observeActiveHabits()

    fun observeLogsForDate(date: LocalDate = LocalDate.now()): Flow<List<HabitLogEntity>> =
        habitDao.observeLogsForDate(date.toString())

    fun observeLogsInRange(start: LocalDate, end: LocalDate): Flow<List<HabitLogEntity>> =
        habitDao.observeLogsInRange(start.toString(), end.toString())

    suspend fun seedDefaultHabitsIfEmpty() {
        if (habitDao.countActiveHabits() > 0) return
        habitDao.insertHabits(
            listOf(
                HabitEntity(title = "Wake up early", category = "Mindset", iconName = "sunrise", colorHex = "#F97316", targetLabel = "By 06:30", reminderTime = "06:30"),
                HabitEntity(title = "Drink water", category = "Hydration", iconName = "droplets", colorHex = "#06B6D4", targetLabel = "2.8 L daily", reminderTime = "07:00"),
                HabitEntity(title = "Exercise", category = "Fitness", iconName = "activity", colorHex = "#10B981", targetLabel = "30 min", reminderTime = "07:30"),
                HabitEntity(title = "Go to gym", category = "Fitness", iconName = "dumbbell", colorHex = "#8B5CF6", scheduleType = "selected_days", selectedDaysCsv = "1,2,4,5", targetFrequencyPerWeek = 4, targetLabel = "45 min session", reminderTime = "17:30"),
                HabitEntity(title = "Eat healthy food", category = "Nutrition", iconName = "utensils", colorHex = "#F97316", targetLabel = "3 balanced meals", reminderTime = "12:30"),
                HabitEntity(title = "Take a walk", category = "Fitness", iconName = "footprints", colorHex = "#3B82F6", targetLabel = "8,000 steps", reminderTime = "13:15"),
                HabitEntity(title = "Read a book", category = "Mindset", iconName = "book", colorHex = "#6366F1", targetLabel = "20 pages", reminderTime = "21:15"),
                HabitEntity(title = "Sleep on time", category = "Recovery", iconName = "moon", colorHex = "#8B5CF6", targetLabel = "By 22:45", reminderTime = "22:30"),
                HabitEntity(title = "Meditation", category = "Mindset", iconName = "brain", colorHex = "#06B6D4", targetLabel = "10 min", reminderTime = "08:00"),
                HabitEntity(title = "Stretching", category = "Recovery", iconName = "sparkles", colorHex = "#10B981", targetLabel = "10 min mobility", reminderTime = "20:30")
            )
        )
    }

    suspend fun addHabit(habit: HabitEntity) {
        habitDao.insertHabit(habit.copy(title = habit.title.trim()))
    }

    suspend fun updateHabit(habit: HabitEntity) {
        habitDao.updateHabit(habit.copy(title = habit.title.trim()))
    }

    suspend fun toggleHabitForDate(habitId: Long, date: LocalDate, completed: Boolean) {
        val dateIso = date.toString()
        if (completed) {
            // Duplicate-safe insert enforced by UNIQUE(habitId, dateIso)
            habitDao.insertLogIgnoreDuplicate(
                HabitLogEntity(habitId = habitId, dateIso = dateIso, isCompleted = true)
            )
        } else {
            habitDao.deleteLogForDate(habitId, dateIso)
        }
    }

    suspend fun deleteHabit(habit: HabitEntity) = habitDao.deleteHabit(habit)
}

@Singleton
class NutritionRepository @Inject constructor(
    private val nutritionDao: NutritionDao
) {
    fun observeMealsForDate(date: LocalDate = LocalDate.now()): Flow<List<MealEntryEntity>> =
        nutritionDao.observeMealsForDate(date.toString())

    fun observeRecentMeals(): Flow<List<MealEntryEntity>> = nutritionDao.observeRecentMeals()

    fun observeFavoriteFoods(): Flow<List<FavoriteFoodEntity>> = nutritionDao.observeFavoriteFoods()

    fun observeMealPlans(): Flow<List<MealPlanEntity>> = nutritionDao.observeMealPlans()

    suspend fun logMeal(entry: MealEntryEntity): Long = nutritionDao.insertMeal(entry)

    suspend fun updateMeal(entry: MealEntryEntity) = nutritionDao.updateMeal(entry)

    suspend fun deleteMeal(entry: MealEntryEntity) = nutritionDao.deleteMeal(entry)

    suspend fun saveFavoriteFood(food: FavoriteFoodEntity): Long =
        nutritionDao.upsertFavoriteFood(food)

    suspend fun deleteFavoriteFood(food: FavoriteFoodEntity) =
        nutritionDao.deleteFavoriteFood(food)

    suspend fun saveMealPlan(plan: MealPlanEntity): Long = nutritionDao.upsertMealPlan(plan)

    suspend fun deleteMealPlan(plan: MealPlanEntity) = nutritionDao.deleteMealPlan(plan)
}

@Singleton
class HydrationRepository @Inject constructor(
    private val hydrationDao: HydrationDao
) {
    fun observeWaterLogsForDate(date: LocalDate = LocalDate.now()): Flow<List<WaterLogEntity>> =
        hydrationDao.observeWaterLogsForDate(date.toString())

    fun observeWaterLogsInRange(start: LocalDate, end: LocalDate): Flow<List<WaterLogEntity>> =
        hydrationDao.observeWaterLogsInRange(start.toString(), end.toString())

    fun observeTotalWaterMl(date: LocalDate = LocalDate.now()): Flow<Int> =
        hydrationDao.observeTotalWaterMl(date.toString())

    suspend fun logWater(amountMl: Int, label: String, date: LocalDate = LocalDate.now()) {
        hydrationDao.insertWaterLog(
            WaterLogEntity(
                dateIso = date.toString(),
                amountMl = amountMl,
                containerLabel = label
            )
        )
    }

    suspend fun undoLastLogForDate(date: LocalDate = LocalDate.now()): WaterLogEntity? {
        val latest = hydrationDao.findLatestLogForDate(date.toString()) ?: return null
        hydrationDao.deleteWaterLog(latest)
        return latest
    }

    suspend fun deleteWaterLog(log: WaterLogEntity) = hydrationDao.deleteWaterLog(log)
}

@Singleton
class WorkoutRepository @Inject constructor(
    private val workoutDao: WorkoutDao
) {
    fun observeRoutines(): Flow<List<WorkoutRoutineEntity>> = workoutDao.observeRoutines()
    fun observeExercises(routineId: Long): Flow<List<WorkoutExerciseEntity>> =
        workoutDao.observeExercises(routineId)

    suspend fun updateExercise(exercise: WorkoutExerciseEntity) = workoutDao.updateExercise(exercise)
}

@Singleton
class ReminderRepository @Inject constructor(
    private val reminderDao: ReminderDao
) {
    fun observeReminders(): Flow<List<ReminderEntity>> = reminderDao.observeReminders()
    suspend fun saveReminder(reminder: ReminderEntity) = reminderDao.upsertReminder(reminder)
    suspend fun deleteReminder(reminder: ReminderEntity) = reminderDao.deleteReminder(reminder)
}

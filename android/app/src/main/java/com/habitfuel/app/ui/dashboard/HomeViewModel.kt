package com.habitfuel.app.ui.dashboard

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.habitfuel.app.data.local.entity.HabitEntity
import com.habitfuel.app.data.local.entity.MealEntryEntity
import com.habitfuel.app.data.local.entity.ReminderEntity
import com.habitfuel.app.data.repository.HabitRepository
import com.habitfuel.app.data.repository.HydrationRepository
import com.habitfuel.app.data.repository.NutritionRepository
import com.habitfuel.app.data.repository.ReminderRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import javax.inject.Inject

data class HomeUiState(
    val isLoading: Boolean = true,
    val displayName: String = "Alex",
    val dateLabel: String = "Tuesday, December 29",
    val habits: List<HabitEntity> = emptyList(),
    val completedHabitIds: Set<Long> = emptySet(),
    val meals: List<MealEntryEntity> = emptyList(),
    val reminders: List<ReminderEntity> = emptyList(),
    val totalCalories: Int = 0,
    val calorieTarget: Int = 2950,
    val totalProteinG: Float = 0f,
    val proteinTargetG: Int = 148,
    val totalWaterMl: Int = 0,
    val waterTargetMl: Int = 2800,
    val workoutTitle: String = "Push Day — Strength & Chest",
    val workoutSetsLogged: Int = 2,
    val workoutSetsTarget: Int = 16,
    val streakDays: Int = 12,
    val weeklyRings: List<Pair<String, Float>> = listOf(
        "W" to 1f, "T" to 0.7f, "F" to 0.7f, "S" to 1f, "S" to 0.7f, "M" to 0.85f, "T" to 0.4f
    ),
    val errorMessage: String? = null
) {
    val habitProgress: Float
        get() = if (habits.isEmpty()) 0f else completedHabitIds.size.toFloat() / habits.size

    val overallCompletionPct: Int
        get() {
            val water = (totalWaterMl.toFloat() / waterTargetMl.coerceAtLeast(1)).coerceIn(0f, 1f)
            val cals = (totalCalories.toFloat() / calorieTarget.coerceAtLeast(1)).coerceIn(0f, 1f)
            val prot = (totalProteinG / proteinTargetG.coerceAtLeast(1)).coerceIn(0f, 1f)
            return (((habitProgress + water + cals + prot) / 4f) * 100f).toInt()
        }

    val motivationalMessage: String
        get() = when {
            overallCompletionPct >= 85 -> "Strong finish ahead. You're locking in every target today."
            overallCompletionPct >= 55 -> "Steady momentum. One hydration refill and meal log keep you on pace."
            else -> "Small consistent check-ins build lasting strength. Start with your next win."
        }
}

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val habitRepository: HabitRepository,
    private val nutritionRepository: NutritionRepository,
    private val hydrationRepository: HydrationRepository,
    private val reminderRepository: ReminderRepository
) : ViewModel() {

    private val today: LocalDate = LocalDate.now()

    val uiState: StateFlow<HomeUiState> = combine(
        habitRepository.observeActiveHabits(),
        habitRepository.observeLogsForDate(today),
        nutritionRepository.observeMealsForDate(today),
        hydrationRepository.observeTotalWaterMl(today),
        reminderRepository.observeReminders()
    ) { habits, logs, meals, waterMl, reminders ->
        HomeUiState(
            isLoading = false,
            habits = habits,
            completedHabitIds = logs.filter { it.isCompleted }.map { it.habitId }.toSet(),
            meals = meals,
            reminders = reminders.filter { it.isEnabled }.take(3),
            totalCalories = meals.sumOf { it.calories },
            totalProteinG = meals.sumOf { it.proteinG.toDouble() }.toFloat(),
            totalWaterMl = waterMl
        )
    }.catch { error ->
        emit(HomeUiState(isLoading = false, errorMessage = error.localizedMessage))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = HomeUiState()
    )

    fun toggleHabit(habitId: Long, completed: Boolean) {
        viewModelScope.launch {
            habitRepository.toggleHabitForDate(habitId, today, completed)
        }
    }

    fun deleteHabit(habit: HabitEntity) {
        viewModelScope.launch {
            habitRepository.deleteHabit(habit)
        }
    }

    fun addWater(amountMl: Int, containerLabel: String = "Glass") {
        viewModelScope.launch {
            hydrationRepository.logWater(amountMl, containerLabel, today)
        }
    }
}

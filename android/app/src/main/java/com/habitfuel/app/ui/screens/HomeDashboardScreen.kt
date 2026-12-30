package com.habitfuel.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.ui.components.*
import com.habitfuel.app.ui.dashboard.HomeUiState
import com.habitfuel.app.ui.theme.HabitFuelTheme

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeDashboardScreen(
    uiState: HomeUiState,
    onToggleHabit: (Long, Boolean) -> Unit,
    onDeleteHabit: (Long) -> Unit,
    onAddWaterQuick: (Int) -> Unit,
    onOpenHabits: () -> Unit,
    onOpenNutrition: () -> Unit,
    onOpenWater: () -> Unit,
    onOpenWorkouts: () -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    var showQuickAddSheet by remember { mutableStateOf(false) }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showQuickAddSheet = true },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = Color.White
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "Quick log")
            }
        }
    ) { padding ->
        if (uiState.isLoading) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                SkeletonLoadingCard(height = 152.dp)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    SkeletonLoadingCard(modifier = Modifier.weight(1f), height = 110.dp)
                    SkeletonLoadingCard(modifier = Modifier.weight(1f), height = 110.dp)
                }
                SkeletonLoadingCard(height = 180.dp)
            }
            return@Scaffold
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Greeting + Daily Completion Hero Ring
            item {
                HabitFuelCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(
                            modifier = Modifier.weight(1f).padding(end = 12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = uiState.dateLabel,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "Hey ${uiState.displayName}",
                                style = MaterialTheme.typography.headlineMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = uiState.motivationalMessage,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        AnimatedCircularProgressRing(
                            progress = uiState.overallCompletionPct / 100f,
                            size = 92.dp,
                            strokeWidth = 9.dp,
                            gradientColors = listOf(
                                MaterialTheme.colorScheme.primary,
                                MaterialTheme.colorScheme.secondary,
                                ext.hydration
                            )
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(
                                    text = "${uiState.overallCompletionPct}%",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Daily",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }

            // Water & Calories Row
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    HabitFuelCard(modifier = Modifier.weight(1f), onClick = onOpenWater) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                Icons.Rounded.WaterDrop,
                                contentDescription = null,
                                tint = ext.hydration,
                                modifier = Modifier.size(18.dp)
                            )
                            Text("Water", style = MaterialTheme.typography.labelMedium)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = "${uiState.totalWaterMl} ml",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "of ${uiState.waterTargetMl} ml",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(10.dp))
                        GradientProgressBar(
                            progress = uiState.totalWaterMl.toFloat() / uiState.waterTargetMl.coerceAtLeast(1),
                            colors = listOf(ext.hydration, MaterialTheme.colorScheme.secondary)
                        )
                    }

                    HabitFuelCard(modifier = Modifier.weight(1f), onClick = onOpenNutrition) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                Icons.Rounded.LocalFireDepartment,
                                contentDescription = null,
                                tint = ext.nutrition,
                                modifier = Modifier.size(18.dp)
                            )
                            Text("Calories", style = MaterialTheme.typography.labelMedium)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = "${uiState.totalCalories}",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "of ${uiState.calorieTarget} kcal",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(10.dp))
                        GradientProgressBar(
                            progress = uiState.totalCalories.toFloat() / uiState.calorieTarget.coerceAtLeast(1),
                            colors = listOf(ext.nutrition, Color(0xFFFBBF24))
                        )
                    }
                }
            }

            // Protein Progress Card
            item {
                HabitFuelCard(onClick = onOpenNutrition) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Protein Progress", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "${uiState.totalProteinG.toInt()} / ${uiState.proteinTargetG} g",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    GradientProgressBar(
                        progress = uiState.totalProteinG / uiState.proteinTargetG.coerceAtLeast(1),
                        colors = listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary)
                    )
                }
            }

            // Weekly Streak Rings
            item {
                HabitFuelCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Weekly Streak", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "${uiState.streakDays} days",
                            style = MaterialTheme.typography.labelMedium,
                            color = ext.success
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                    WeeklyStreakRingsRow(days = uiState.weeklyRings)
                }
            }

            // Workout Summary
            item {
                HabitFuelCard(onClick = onOpenWorkouts) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                "Workout Summary",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.secondary
                            )
                            Text(
                                uiState.workoutTitle,
                                style = MaterialTheme.typography.titleMedium,
                                modifier = Modifier.padding(top = 2.dp)
                            )
                            Text(
                                "${uiState.workoutSetsLogged}/${uiState.workoutSetsTarget} sets completed",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        AnimatedCircularProgressRing(
                            progress = uiState.workoutSetsLogged.toFloat() / uiState.workoutSetsTarget.coerceAtLeast(1),
                            size = 54.dp,
                            strokeWidth = 6.dp,
                            gradientColors = listOf(MaterialTheme.colorScheme.secondary, ext.success)
                        ) {
                            Icon(Icons.Rounded.FitnessCenter, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }

            // Today's Habits Section
            item {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Today's Habits", style = MaterialTheme.typography.titleLarge)
                    TextButton(onClick = onOpenHabits) { Text("View all") }
                }
            }

            if (uiState.habits.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Rounded.CheckCircleOutline,
                        title = "No habits yet",
                        description = "Add your first daily habit to start building momentum.",
                        actionLabel = "Create habit",
                        onAction = onOpenHabits
                    )
                }
            } else {
                items(uiState.habits, key = { it.id }) { habit ->
                    val done = habit.id in uiState.completedHabitIds
                    SwipeableHabitRow(
                        title = habit.title,
                        subtitle = "${habit.category} · ${habit.reminderTime ?: "Anytime"}",
                        isCompleted = done,
                        onToggle = { onToggleHabit(habit.id, !done) },
                        onDelete = { onDeleteHabit(habit.id) }
                    )
                }
            }

            // Upcoming Reminders
            item {
                HabitFuelCard {
                    Text("Upcoming Reminders", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(10.dp))
                    if (uiState.reminders.isEmpty()) {
                        Text(
                            "No active reminders scheduled.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        uiState.reminders.forEach { reminder ->
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(reminder.label, style = MaterialTheme.typography.bodyMedium)
                                Text(
                                    text = "%02d:%02d".format(reminder.hour, reminder.minute),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(72.dp)) }
        }
    }

    if (showQuickAddSheet) {
        ModalBottomSheet(onDismissRequest = { showQuickAddSheet = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("Quick Log", style = MaterialTheme.typography.titleLarge)
                ListItem(
                    headlineContent = { Text("Add 250 ml Water") },
                    leadingContent = { Icon(Icons.Rounded.WaterDrop, contentDescription = null, tint = ext.hydration) },
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = {
                        onAddWaterQuick(250)
                        showQuickAddSheet = false
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("+250 ml Water") }
                OutlinedButton(
                    onClick = {
                        showQuickAddSheet = false
                        onOpenNutrition()
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Log Meal") }
                OutlinedButton(
                    onClick = {
                        showQuickAddSheet = false
                        onOpenHabits()
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Add Habit") }
                Spacer(Modifier.height(20.dp))
            }
        }
    }
}

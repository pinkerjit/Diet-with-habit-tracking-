package com.habitfuel.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.data.local.entity.HabitEntity
import com.habitfuel.app.ui.components.AnimatedCircularProgressRing
import com.habitfuel.app.ui.components.HabitFuelCard
import com.habitfuel.app.ui.theme.HabitFuelTheme
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun HabitsModuleScreen(
    habits: List<HabitEntity>,
    completedHabitIdsByDate: Map<String, Set<Long>>,
    currentStreakDays: Int,
    bestStreakDays: Int,
    onToggleCheckIn: (habitId: Long, date: LocalDate, completed: Boolean) -> Unit,
    onSaveHabit: (HabitEntity) -> Unit,
    onDeleteHabit: (HabitEntity) -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    val today = remember { LocalDate.now() }
    var weekOffset by remember { mutableIntStateOf(0) }
    var selectedDate by remember { mutableStateOf(today) }
    var statusFilter by remember { mutableStateOf("scheduled") } // scheduled, completed, missed, all
    var editingHabit by remember { mutableStateOf<HabitEntity?>(null) }
    var showCreateSheet by remember { mutableStateOf(false) }

    val weekStart = remember(weekOffset) {
        today.with(DayOfWeek.MONDAY).plusWeeks(weekOffset.toLong())
    }
    val weekDays = remember(weekStart) { (0L..6L).map { weekStart.plusDays(it) } }
    val selectedDateIso = selectedDate.toString()
    val completedSet = completedHabitIdsByDate[selectedDateIso].orEmpty()

    val scheduledForSelected = remember(habits, selectedDate) {
        habits.filter { isScheduledOn(it, selectedDate) }
    }
    val visibleHabits = when (statusFilter) {
        "completed" -> scheduledForSelected.filter { it.id in completedSet }
        "missed" -> scheduledForSelected.filter { it.id !in completedSet && selectedDate <= today }
        "all" -> habits
        else -> scheduledForSelected
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        floatingActionButton = {
            FloatingActionButton(
                onClick = {
                    editingHabit = null
                    showCreateSheet = true
                },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = Color.White
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "Create habit")
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                HabitFuelCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("Weekly Streak Rings", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "${weekStart.format(DateTimeFormatter.ofPattern("MMM d"))} – ${weekDays.last().format(DateTimeFormatter.ofPattern("MMM d"))}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Row {
                            IconButton(onClick = { weekOffset -= 1 }) {
                                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Previous week")
                            }
                            IconButton(onClick = { if (weekOffset < 0) weekOffset += 1 }) {
                                Icon(Icons.Rounded.ChevronRight, contentDescription = "Next week")
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        weekDays.forEach { day ->
                            val scheduled = habits.filter { isScheduledOn(it, day) }
                            val done = completedHabitIdsByDate[day.toString()].orEmpty()
                            val pct = if (scheduled.isEmpty()) 0f else done.count { id -> scheduled.any { it.id == id } }.toFloat() / scheduled.size
                            val isSelected = day == selectedDate
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable { selectedDate = day }
                                    .padding(4.dp)
                            ) {
                                AnimatedCircularProgressRing(
                                    progress = pct,
                                    size = 38.dp,
                                    strokeWidth = 4.dp,
                                    gradientColors = when {
                                        pct >= 1f -> listOf(ext.success, MaterialTheme.colorScheme.secondary)
                                        day < today && pct < 1f -> listOf(ext.nutrition, Color(0xFFEF4444))
                                        else -> listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary)
                                    }
                                ) {
                                    Text(
                                        day.dayOfWeek.name.take(1),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                    )
                                }
                                Text(
                                    day.dayOfMonth.toString(),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Current: $currentStreakDays days", style = MaterialTheme.typography.labelMedium, color = ext.success)
                        Text("Best: $bestStreakDays days", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("scheduled" to "Scheduled", "completed" to "Completed", "missed" to "Missed", "all" to "All")
                        .forEach { (key, label) ->
                            FilterChip(
                                selected = statusFilter == key,
                                onClick = { statusFilter = key },
                                label = { Text(label) }
                            )
                        }
                }
            }

            items(visibleHabits, key = { it.id }) { habit ->
                val done = habit.id in completedSet
                val isMissed = !done && selectedDate < today && isScheduledOn(habit, selectedDate)
                val accent = parseColorOrDefault(habit.colorHex, MaterialTheme.colorScheme.primary)

                HabitFuelCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(accent.copy(alpha = 0.18f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Flag, contentDescription = null, tint = accent)
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(habit.title, style = MaterialTheme.typography.titleMedium)
                            Text(
                                "${habit.targetLabel} · ${habit.scheduleType.replace("_", " ")} · ${if (done) "Completed" else if (isMissed) "Missed" else "Pending"}",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (isMissed) ext.nutrition else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }

                        IconButton(onClick = {
                            editingHabit = habit
                            showCreateSheet = true
                        }) {
                            Icon(Icons.Rounded.Edit, contentDescription = "Edit ${habit.title}")
                        }

                        // One-tap check-in button
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(if (done) ext.success else Color.Transparent)
                                .border(2.dp, if (done) ext.success else accent, CircleShape)
                                .clickable { onToggleCheckIn(habit.id, selectedDate, !done) },
                            contentAlignment = Alignment.Center
                        ) {
                            if (done) {
                                Icon(Icons.Rounded.Check, contentDescription = "Checked in", tint = Color(0xFF042F2E))
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreateSheet) {
        AlertDialog(
            onDismissRequest = { showCreateSheet = false },
            confirmButton = {
                TextButton(onClick = {
                    val base = editingHabit ?: HabitEntity(title = "New Habit", category = "Fitness")
                    onSaveHabit(base)
                    showCreateSheet = false
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showCreateSheet = false }) { Text("Cancel") }
            },
            title = { Text(if (editingHabit == null) "Create Habit" else "Edit Habit") },
            text = { Text("Configure icon, color, schedule (daily/weekly/selected days), and target.") }
        )
    }
}

private fun isScheduledOn(habit: HabitEntity, date: LocalDate): Boolean {
    return when (habit.scheduleType) {
        "selected_days" -> {
            val dayNum = date.dayOfWeek.value // 1 = Mon .. 7 = Sun
            habit.selectedDaysCsv.split(",").mapNotNull { it.trim().toIntOrNull() }.contains(dayNum)
        }
        else -> true
    }
}

private fun parseColorOrDefault(hex: String, fallback: Color): Color = try {
    Color(android.graphics.Color.parseColor(hex))
} catch (_: IllegalArgumentException) {
    fallback
}

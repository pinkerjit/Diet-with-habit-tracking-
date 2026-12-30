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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.ui.components.*
import com.habitfuel.app.ui.theme.HabitFuelTheme

@Composable
fun HabitsScreen(
    habits: List<Triple<Long, String, Boolean>>,
    onToggle: (Long, Boolean) -> Unit,
    onDelete: (Long) -> Unit,
    onAddClick: () -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    val doneCount = habits.count { it.third }
    val progress = if (habits.isEmpty()) 0f else doneCount.toFloat() / habits.size

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Habits", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                FilledTonalButton(onClick = onAddClick) { Text("Add") }
            }
        }
        item {
            HabitFuelCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Daily Progress", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("$doneCount of ${habits.size} completed", style = MaterialTheme.typography.titleLarge)
                    }
                    AnimatedCircularProgressRing(
                        progress = progress,
                        size = 64.dp,
                        strokeWidth = 7.dp,
                        gradientColors = listOf(ext.success, MaterialTheme.colorScheme.secondary)
                    ) {
                        Text("${(progress * 100).toInt()}%", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
        if (habits.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Rounded.TaskAlt,
                    title = "Build your routine",
                    description = "Tap Add to track workouts, mobility, nutrition, or sleep habits.",
                    actionLabel = "Add first habit",
                    onAction = onAddClick
                )
            }
        } else {
            items(habits, key = { it.first }) { (id, title, done) ->
                SwipeableHabitRow(
                    title = title,
                    subtitle = "Daily habit · Swipe right to toggle",
                    isCompleted = done,
                    onToggle = { onToggle(id, !done) },
                    onDelete = { onDelete(id) }
                )
            }
        }
    }
}

@Composable
fun NutritionScreen(
    calories: Int,
    calorieTarget: Int,
    proteinG: Int,
    proteinTargetG: Int,
    onLogMeal: () -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Nutrition", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                Button(onClick = onLogMeal) { Text("Log meal") }
            }
        }
        item {
            HabitFuelCard {
                Text("Calories Consumed", style = MaterialTheme.typography.labelMedium, color = ext.nutrition)
                Spacer(Modifier.height(6.dp))
                Text("$calories / $calorieTarget kcal", style = MaterialTheme.typography.headlineMedium)
                Spacer(Modifier.height(10.dp))
                GradientProgressBar(
                    progress = calories.toFloat() / calorieTarget.coerceAtLeast(1),
                    colors = listOf(ext.nutrition, MaterialTheme.colorScheme.primary)
                )
                Spacer(Modifier.height(14.dp))
                Text("Protein: $proteinG / $proteinTargetG g", style = MaterialTheme.typography.labelMedium)
                Spacer(Modifier.height(6.dp))
                GradientProgressBar(
                    progress = proteinG.toFloat() / proteinTargetG.coerceAtLeast(1),
                    colors = listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary)
                )
            }
        }
    }
}

@Composable
fun WaterScreen(
    totalMl: Int,
    targetMl: Int,
    onAddMl: (Int) -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    val pct = (totalMl.toFloat() / targetMl.coerceAtLeast(1)).coerceIn(0f, 1f)
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        Text("Water", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.Start))
        AnimatedCircularProgressRing(
            progress = pct,
            size = 180.dp,
            strokeWidth = 14.dp,
            gradientColors = listOf(ext.hydration, MaterialTheme.colorScheme.secondary)
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("${(pct * 100).toInt()}%", style = MaterialTheme.typography.displaySmall)
                Text("$totalMl / $targetMl ml", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            listOf(150, 250, 500).forEach { amount ->
                FilledTonalButton(
                    onClick = { onAddMl(amount) },
                    modifier = Modifier.weight(1f)
                ) { Text("+$amount") }
            }
        }
    }
}

@Composable
fun ProfileScreen(
    displayName: String,
    isDarkMode: Boolean,
    onToggleTheme: (Boolean) -> Unit
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Profile", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        HabitFuelCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Icon(Icons.Rounded.AccountCircle, contentDescription = null, modifier = Modifier.size(48.dp), tint = MaterialTheme.colorScheme.primary)
                Column {
                    Text(displayName, style = MaterialTheme.typography.titleLarge)
                    Text("Offline Room + DataStore synced", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        HabitFuelCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("Dark Mode", style = MaterialTheme.typography.titleMedium)
                    Text("Default deep charcoal & electric purple theme", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Switch(checked = isDarkMode, onCheckedChange = onToggleTheme)
            }
        }
    }
}

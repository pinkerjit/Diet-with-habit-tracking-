package com.habitfuel.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.data.local.entity.AchievementEntity
import com.habitfuel.app.data.repository.AnalyticsRange
import com.habitfuel.app.data.repository.PeriodStatistics
import com.habitfuel.app.ui.components.AnimatedCircularProgressRing
import com.habitfuel.app.ui.components.GradientProgressBar
import com.habitfuel.app.ui.components.HabitFuelCard
import com.habitfuel.app.ui.theme.HabitFuelTheme

@Composable
fun AnalyticsAchievementsScreen(
    stats: PeriodStatistics,
    achievements: List<AchievementEntity>,
    selectedRange: AnalyticsRange,
    onSelectRange: (AnalyticsRange) -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    val unlockedCount = achievements.count { it.isUnlocked }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text(
                text = "Analytics & Achievements",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold
            )
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AnalyticsRange.entries.forEach { range ->
                    FilterChip(
                        selected = selectedRange == range,
                        onClick = { onSelectRange(range) },
                        label = { Text(range.label) }
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                HabitFuelCard(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Rounded.LocalFireDepartment, contentDescription = null, tint = ext.nutrition)
                        Text("Current streak", style = MaterialTheme.typography.labelMedium)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text("${stats.currentStreak} days", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Text("Best: ${stats.longestStreak} days", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                HabitFuelCard(modifier = Modifier.weight(1f)) {
                    AnimatedCircularProgressRing(
                        progress = stats.habitCompletionPercent / 100f,
                        size = 54.dp,
                        strokeWidth = 6.dp,
                        gradientColors = listOf(MaterialTheme.colorScheme.primary, ext.success)
                    ) {
                        Text("${stats.habitCompletionPercent}%", style = MaterialTheme.typography.labelSmall)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text("${stats.totalCompletedHabits} completed", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Period Summary", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(10.dp))
                Text("Water: ${stats.totalWaterMl} ml", style = MaterialTheme.typography.bodyMedium, color = ext.hydration)
                Text("Calories: ${stats.totalCalories} kcal", style = MaterialTheme.typography.bodyMedium, color = ext.nutrition)
                Text("Protein: ${stats.totalProteinG.toInt()} g", style = MaterialTheme.typography.bodyMedium)
            }
        }

        item {
            Text(
                text = "Achievements ($unlockedCount/${achievements.size})",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
        }

        items(achievements, key = { it.id }) { badge ->
            val progress = badge.currentValue.toFloat() / badge.targetValue.coerceAtLeast(1)
            HabitFuelCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(badge.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(badge.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Icon(
                        imageVector = Icons.Rounded.EmojiEvents,
                        contentDescription = null,
                        tint = if (badge.isUnlocked) ext.success else MaterialTheme.colorScheme.outline
                    )
                }
                Spacer(Modifier.height(8.dp))
                GradientProgressBar(
                    progress = progress,
                    colors = if (badge.isUnlocked) {
                        listOf(ext.success, ext.hydration)
                    } else {
                        listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary)
                    }
                )
            }
        }
    }
}

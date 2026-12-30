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
import com.habitfuel.app.data.local.entity.WaterLogEntity
import com.habitfuel.app.ui.components.AnimatedCircularProgressRing
import com.habitfuel.app.ui.components.HabitFuelCard
import com.habitfuel.app.ui.theme.HabitFuelTheme

private val DefaultWaterQuickAmounts = listOf(100, 150, 250, 350, 500)

@Composable
fun HydrationModuleScreen(
    totalMl: Int,
    targetMl: Int,
    todayLogs: List<WaterLogEntity>,
    onAddWater: (amountMl: Int, label: String) -> Unit,
    onUndoLast: () -> Unit,
    onDeleteLog: (WaterLogEntity) -> Unit,
    onUpdateTargetMl: (Int) -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    val remainingMl = (targetMl - totalMl).coerceAtLeast(0)
    val progress = (totalMl.toFloat() / targetMl.coerceAtLeast(1)).coerceIn(0f, 1f)
    var customInput by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            HabitFuelCard {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    AnimatedCircularProgressRing(
                        progress = progress,
                        size = 168.dp,
                        strokeWidth = 14.dp,
                        gradientColors = listOf(ext.hydration, MaterialTheme.colorScheme.secondary)
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("${(progress * 100).toInt()}%", style = MaterialTheme.typography.headlineLarge)
                            Text(
                                "${String.format("%.2f", totalMl / 1000f)} L",
                                style = MaterialTheme.typography.labelLarge,
                                color = ext.hydration
                            )
                        }
                    }
                    Text(
                        "$totalMl ml / $targetMl ml · ${todayLogs.size} check-ins",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        if (remainingMl == 0) "Daily target reached" else "$remainingMl ml (${String.format("%.2f", remainingMl / 1000f)} L) remaining",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedButton(
                        onClick = onUndoLast,
                        enabled = todayLogs.isNotEmpty()
                    ) {
                        Icon(Icons.Rounded.Undo, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("Undo last entry")
                    }
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Quick Add (ml)", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DefaultWaterQuickAmounts.forEach { ml ->
                        FilledTonalButton(
                            onClick = { onAddWater(ml, "Quick add") },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("+$ml", style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = customInput,
                        onValueChange = { customInput = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Custom (ml)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    Button(onClick = {
                        val parsed = customInput.toIntOrNull()
                        if (parsed != null && parsed in 25..5000) {
                            onAddWater(parsed, "Custom drink")
                            customInput = ""
                        }
                    }) { Text("Add") }
                }
            }
        }

        item {
            HabitFuelCard {
                Text(
                    "Personal Daily Target: $targetMl ml (${String.format("%.2f", targetMl / 1000f)} L)",
                    style = MaterialTheme.typography.titleSmall
                )
                Slider(
                    value = targetMl.toFloat(),
                    onValueChange = { onUpdateTargetMl((it / 100).toInt() * 100) },
                    valueRange = 1000f..5000f
                )
                Text(
                    "Fluid needs vary by climate, body size, activity, and diet. Adjust this target to match what feels right for you.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        item {
            Text("Today's Water History", style = MaterialTheme.typography.titleMedium)
        }

        items(todayLogs, key = { it.id }) { log ->
            HabitFuelCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(log.containerLabel, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                        Text("${log.amountMl} ml (${String.format("%.2f", log.amountMl / 1000f)} L)", style = MaterialTheme.typography.bodySmall)
                    }
                    IconButton(onClick = { onDeleteLog(log) }) {
                        Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete entry")
                    }
                }
            }
        }
    }
}

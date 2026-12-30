package com.habitfuel.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.habitfuel.app.data.local.entity.UserEntity
import com.habitfuel.app.data.preferences.UserPreferences
import com.habitfuel.app.ui.components.HabitFuelCard

@Composable
fun ProfileSettingsModuleScreen(
    user: UserEntity,
    prefs: UserPreferences,
    onSelectTheme: (String) -> Unit,
    onSelectWaterUnit: (String) -> Unit,
    onSelectWeightUnit: (String) -> Unit,
    onSelectWeekStart: (String) -> Unit,
    onToggleNotifications: (Boolean) -> Unit,
    onUpdatePrivacy: (localOnly: Boolean, shareAnalytics: Boolean, hideBiometrics: Boolean, appLock: Boolean) -> Unit,
    onToggleDashboardCard: (String) -> Unit,
    onExportBackup: () -> Unit,
    onImportBackup: () -> Unit,
    onConfirmResetAllData: () -> Unit
) {
    var showResetDialog by remember { mutableStateOf(false) }

    val visibleCards = remember(prefs.visibleDashboardCardsCsv) {
        prefs.visibleDashboardCardsCsv.split(",").filter { it.isNotBlank() }.toSet()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text(
                text = "Profile & Settings",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold
            )
        }

        item {
            HabitFuelCard {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.AccountCircle,
                        contentDescription = null,
                        modifier = Modifier.size(48.dp),
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Column {
                        Text(user.displayName, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        Text(
                            text = "${user.age} yrs · ${user.heightCm.toInt()} cm · ${user.weightKg} kg · ${user.fitnessGoal}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "Diet: ${user.dietaryPreference} · Activity: ${user.activityLevel}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Appearance", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("dark" to "Dark", "light" to "Light", "system" to "System").forEach { (id, label) ->
                        FilterChip(
                            selected = prefs.themeMode == id,
                            onClick = { onSelectTheme(id) },
                            label = { Text(label) }
                        )
                    }
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Units & Calendar", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("ml" to "ml", "l" to "L", "fl_oz" to "fl oz").forEach { (id, label) ->
                        FilterChip(selected = prefs.waterUnit == id, onClick = { onSelectWaterUnit(id) }, label = { Text(label) })
                    }
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("kg" to "kg", "lb" to "lb").forEach { (id, label) ->
                        FilterChip(selected = prefs.weightUnit == id, onClick = { onSelectWeightUnit(id) }, label = { Text(label) })
                    }
                    listOf("monday" to "Mon start", "sunday" to "Sun start").forEach { (id, label) ->
                        FilterChip(selected = prefs.weekStartDay == id, onClick = { onSelectWeekStart(id) }, label = { Text(label) })
                    }
                }
            }
        }

        item {
            HabitFuelCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Notifications", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text("Quiet hours ${prefs.quietHoursStart}–${prefs.quietHoursEnd}", style = MaterialTheme.typography.bodySmall)
                    }
                    Switch(checked = prefs.notificationsEnabled, onCheckedChange = onToggleNotifications)
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Privacy", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Local-only storage", style = MaterialTheme.typography.bodyMedium)
                    Switch(
                        checked = prefs.privacyLocalOnly,
                        onCheckedChange = {
                            onUpdatePrivacy(it, prefs.privacyShareAnalytics, prefs.privacyHideBiometrics, prefs.privacyAppLockEnabled)
                        }
                    )
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("App lock on resume", style = MaterialTheme.typography.bodyMedium)
                    Switch(
                        checked = prefs.privacyAppLockEnabled,
                        onCheckedChange = {
                            onUpdatePrivacy(prefs.privacyLocalOnly, prefs.privacyShareAnalytics, prefs.privacyHideBiometrics, it)
                        }
                    )
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Dashboard Cards", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                listOf("water" to "Water", "calories" to "Calories", "protein" to "Protein", "workout" to "Workout", "streaks" to "Streaks", "reminders" to "Reminders").forEach { (key, label) ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(label, style = MaterialTheme.typography.bodyMedium)
                        Switch(checked = visibleCards.contains(key), onCheckedChange = { onToggleDashboardCard(key) })
                    }
                }
            }
        }

        item {
            HabitFuelCard {
                Text("Backup & Data", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilledTonalButton(onClick = onExportBackup, modifier = Modifier.weight(1f)) { Text("Export") }
                    OutlinedButton(onClick = onImportBackup, modifier = Modifier.weight(1f)) { Text("Import") }
                }
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = { showResetDialog = true },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Reset all application data")
                }
            }
        }
    }

    if (showResetDialog) {
        AlertDialog(
            onDismissRequest = { showResetDialog = false },
            title = { Text("Reset all HabitFuel data?") },
            text = { Text("This deletes local Room records and DataStore preferences on this device. Export a backup first if you want to keep your history.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showResetDialog = false
                        onConfirmResetAllData()
                    }
                ) { Text("Reset data", color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = {
                TextButton(onClick = { showResetDialog = false }) { Text("Cancel") }
            }
        )
    }
}

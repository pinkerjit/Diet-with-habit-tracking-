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
import com.habitfuel.app.data.local.entity.FavoriteFoodEntity
import com.habitfuel.app.data.local.entity.MealEntryEntity
import com.habitfuel.app.data.local.entity.MealPlanEntity
import com.habitfuel.app.ui.components.HabitFuelCard
import com.habitfuel.app.ui.theme.HabitFuelTheme

val DailyMealCategories = listOf("Breakfast", "Morning snack", "Lunch", "Evening snack", "Dinner")
val GymMealCategories = listOf("Pre-workout", "Post-workout")

@Composable
fun NutritionModuleScreen(
    calorieTarget: Int,
    proteinTargetG: Int,
    carbsTargetG: Int,
    fatsTargetG: Int,
    fiberTargetG: Int,
    mealsToday: List<MealEntryEntity>,
    favoriteFoods: List<FavoriteFoodEntity>,
    mealPlans: List<MealPlanEntity>,
    allergies: List<String>,
    onAddMeal: (MealEntryEntity) -> Unit,
    onDeleteMeal: (MealEntryEntity) -> Unit,
    onSaveFavorite: (FavoriteFoodEntity) -> Unit,
    onDeletePlan: (MealPlanEntity) -> Unit
) {
    val ext = HabitFuelTheme.extendedColors
    var selectedTab by remember { mutableIntStateOf(0) }
    val tabs = listOf("Overview", "Food Tracker", "Gym Fuel", "Meal Plan")

    val totalCalories = mealsToday.sumOf { it.calories }
    val remaining = (calorieTarget - totalCalories).coerceAtLeast(0)
    val totalProtein = mealsToday.sumOf { it.proteinG.toDouble() }.toFloat()
    val totalCarbs = mealsToday.sumOf { it.carbsG.toDouble() }.toFloat()
    val totalFats = mealsToday.sumOf { it.fatsG.toDouble() }.toFloat()
    val totalFiber = mealsToday.sumOf { it.fiberG.toDouble() }.toFloat()

    Column(modifier = Modifier.fillMaxSize()) {
        TabRow(selectedTabIndex = selectedTab) {
            tabs.forEachIndexed { idx, title ->
                Tab(
                    selected = selectedTab == idx,
                    onClick = { selectedTab = idx },
                    text = { Text(title, maxLines = 1) }
                )
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (selectedTab == 0) {
                item {
                    HabitFuelCard {
                        Text("Daily Nutrition Overview", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "$totalCalories / $calorieTarget kcal · $remaining kcal remaining",
                            style = MaterialTheme.typography.bodyMedium,
                            color = ext.nutrition,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(Modifier.height(10.dp))
                        MacroBarRow("Protein", totalProtein, proteinTargetG.toFloat(), MaterialTheme.colorScheme.primary)
                        MacroBarRow("Carbohydrates", totalCarbs, carbsTargetG.toFloat(), MaterialTheme.colorScheme.secondary)
                        MacroBarRow("Fats", totalFats, fatsTargetG.toFloat(), ext.nutrition)
                        MacroBarRow("Fiber", totalFiber, fiberTargetG.toFloat(), ext.success)
                    }
                }
                item {
                    HabitFuelCard {
                        Text(
                            "Wellness Disclaimer",
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "Targets are general wellness estimates, not medical advice. Verified food labels and manual user estimates are tagged separately.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            } else if (selectedTab == 1) {
                items(mealsToday, key = { it.id }) { meal ->
                    HabitFuelCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(meal.name, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    "${meal.mealType} · ${meal.servingLabel} · ${meal.dataSource.replaceFirstChar { it.uppercase() }}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    "${meal.calories} kcal · ${meal.proteinG.toInt()}P / ${meal.carbsG.toInt()}C / ${meal.fatsG.toInt()}F / ${meal.fiberG.toInt()}Fib",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                            Row {
                                IconButton(onClick = {
                                    onSaveFavorite(
                                        FavoriteFoodEntity(
                                            name = meal.name,
                                            servingLabel = meal.servingLabel,
                                            defaultMealType = meal.mealType,
                                            calories = meal.calories,
                                            proteinG = meal.proteinG,
                                            carbsG = meal.carbsG,
                                            fatsG = meal.fatsG,
                                            fiberG = meal.fiberG,
                                            dataSource = meal.dataSource
                                        )
                                    )
                                }) {
                                    Icon(Icons.Rounded.StarBorder, contentDescription = "Save favorite")
                                }
                                IconButton(onClick = { onDeleteMeal(meal) }) {
                                    Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete meal")
                                }
                            }
                        }
                    }
                }
                if (favoriteFoods.isNotEmpty()) {
                    item {
                        Text("Saved Favorites", style = MaterialTheme.typography.titleMedium)
                    }
                    items(favoriteFoods, key = { it.id }) { fav ->
                        HabitFuelCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(fav.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
                                    Text("${fav.calories} kcal · ${fav.proteinG.toInt()}g P · ${fav.servingLabel}", style = MaterialTheme.typography.bodySmall)
                                }
                                TextButton(onClick = {
                                    onAddMeal(
                                        MealEntryEntity(
                                            dateIso = java.time.LocalDate.now().toString(),
                                            mealType = fav.defaultMealType,
                                            name = fav.name,
                                            servingLabel = fav.servingLabel,
                                            calories = fav.calories,
                                            proteinG = fav.proteinG,
                                            carbsG = fav.carbsG,
                                            fatsG = fav.fatsG,
                                            fiberG = fav.fiberG,
                                            dataSource = fav.dataSource
                                        )
                                    )
                                }) { Text("Reuse") }
                            }
                        }
                    }
                }
            } else if (selectedTab == 2) {
                GymMealCategories.forEach { slot ->
                    item {
                        Text(slot, style = MaterialTheme.typography.titleMedium)
                    }
                    val slotMeals = mealsToday.filter { it.mealType == slot }
                    if (slotMeals.isEmpty()) {
                        item {
                            HabitFuelCard {
                                Text(
                                    "No $slot meal logged yet.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    } else {
                        items(slotMeals, key = { it.id }) { meal ->
                            HabitFuelCard {
                                Text(meal.name, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    "${meal.calories} kcal · ${meal.proteinG.toInt()}g P · ${meal.carbsG.toInt()}g C · ${meal.fatsG.toInt()}g F",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }
                    }
                }
            } else {
                items(mealPlans, key = { it.id }) { plan ->
                    val allergyHit = allergies.filter { plan.title.contains(it, ignoreCase = true) }
                    HabitFuelCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    "${plan.planScope.replaceFirstChar { it.uppercase() }} · ${plan.mealType}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(plan.title, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    "${plan.calories} kcal · ${plan.proteinG.toInt()}P / ${plan.carbsG.toInt()}C / ${plan.fatsG.toInt()}F",
                                    style = MaterialTheme.typography.bodySmall
                                )
                                if (allergyHit.isNotEmpty()) {
                                    Text(
                                        "Allergy alert: ${allergyHit.joinToString(", ")}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                            IconButton(onClick = { onDeletePlan(plan) }) {
                                Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete plan")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MacroBarRow(label: String, current: Float, target: Float, color: androidx.compose.ui.graphics.Color) {
    val pct = (current / target.coerceAtLeast(1f)).coerceIn(0f, 1f)
    Column(modifier = Modifier.padding(vertical = 4.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, style = MaterialTheme.typography.bodySmall)
            Text("${current.toInt()} / ${target.toInt()} g", style = MaterialTheme.typography.bodySmall)
        }
        Spacer(Modifier.height(4.dp))
        LinearProgressIndicator(
            progress = { pct },
            modifier = Modifier.fillMaxWidth().height(8.dp),
            color = color
        )
    }
}

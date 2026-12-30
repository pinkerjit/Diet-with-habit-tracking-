package com.habitfuel.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.*
import com.habitfuel.app.ui.dashboard.HomeViewModel
import com.habitfuel.app.ui.screens.*

sealed class HabitFuelRoute(val route: String, val label: String, val icon: ImageVector) {
    data object Home : HabitFuelRoute("home", "Home", Icons.Rounded.Home)
    data object Habits : HabitFuelRoute("habits", "Habits", Icons.Rounded.CheckCircle)
    data object Nutrition : HabitFuelRoute("nutrition", "Nutrition", Icons.Rounded.Restaurant)
    data object Water : HabitFuelRoute("water", "Water", Icons.Rounded.WaterDrop)
    data object Profile : HabitFuelRoute("profile", "Profile", Icons.Rounded.Person)
    data object Workouts : HabitFuelRoute("workouts", "Workouts", Icons.Rounded.FitnessCenter)
    data object Premium : HabitFuelRoute("premium", "Premium", Icons.Rounded.WorkspacePremium)
    data object Admin : HabitFuelRoute("admin", "Admin", Icons.Rounded.AdminPanelSettings)
}

private val bottomNavItems = listOf(
    HabitFuelRoute.Home,
    HabitFuelRoute.Habits,
    HabitFuelRoute.Nutrition,
    HabitFuelRoute.Water,
    HabitFuelRoute.Profile
)

@Composable
fun HabitFuelNavHost(
    isDarkMode: Boolean,
    onToggleTheme: (Boolean) -> Unit
) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDest = backStackEntry?.destination
    val homeViewModel: HomeViewModel = hiltViewModel()
    val uiState by homeViewModel.uiState.collectAsState()

    val navigateToTab: (HabitFuelRoute) -> Unit = { route ->
        navController.navigate(route.route) {
            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                bottomNavItems.forEach { item ->
                    val selected = currentDest?.hierarchy?.any { it.route == item.route } == true
                    NavigationBarItem(
                        selected = selected,
                        onClick = { navigateToTab(item) },
                        icon = { Icon(item.icon, contentDescription = item.label) },
                        label = { Text(item.label) }
                    )
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = HabitFuelRoute.Home.route,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable(HabitFuelRoute.Home.route) {
                HomeDashboardScreen(
                    uiState = uiState,
                    onToggleHabit = { id, done -> homeViewModel.toggleHabit(id, done) },
                    onDeleteHabit = { id -> uiState.habits.find { it.id == id }?.let { homeViewModel.deleteHabit(it) } },
                    onAddWaterQuick = { ml -> homeViewModel.addWater(ml) },
                    onOpenHabits = { navigateToTab(HabitFuelRoute.Habits) },
                    onOpenNutrition = { navigateToTab(HabitFuelRoute.Nutrition) },
                    onOpenWater = { navigateToTab(HabitFuelRoute.Water) },
                    onOpenWorkouts = { navController.navigate(HabitFuelRoute.Workouts.route) }
                )
            }
            composable(HabitFuelRoute.Habits.route) {
                HabitsScreen(
                    habits = uiState.habits.map { Triple(it.id, it.title, it.id in uiState.completedHabitIds) },
                    onToggle = { id, done -> homeViewModel.toggleHabit(id, done) },
                    onDelete = { id -> uiState.habits.find { it.id == id }?.let { homeViewModel.deleteHabit(it) } },
                    onAddClick = { navigateToTab(HabitFuelRoute.Home) }
                )
            }
            composable(HabitFuelRoute.Nutrition.route) {
                NutritionScreen(
                    calories = uiState.totalCalories,
                    calorieTarget = uiState.calorieTarget,
                    proteinG = uiState.totalProteinG.toInt(),
                    proteinTargetG = uiState.proteinTargetG,
                    onLogMeal = { navigateToTab(HabitFuelRoute.Home) }
                )
            }
            composable(HabitFuelRoute.Water.route) {
                WaterScreen(
                    totalMl = uiState.totalWaterMl,
                    targetMl = uiState.waterTargetMl,
                    onAddMl = { ml -> homeViewModel.addWater(ml) }
                )
            }
            composable(HabitFuelRoute.Profile.route) {
                ProfileScreen(
                    displayName = uiState.displayName,
                    isDarkMode = isDarkMode,
                    onToggleTheme = onToggleTheme
                )
            }
            composable(HabitFuelRoute.Workouts.route) {
                // Workout routine detail route linked from Home summary
            }
            composable(HabitFuelRoute.Premium.route) {
                val subVm: com.habitfuel.app.ui.billing.SubscriptionViewModel = hiltViewModel()
                val subState by subVm.uiState.collectAsState()
                PremiumPaywallScreen(
                    uiState = subState,
                    onSelectPlan = subVm::selectPlan,
                    onSubscribe = subVm::subscribeSelected,
                    onRestorePurchases = subVm::restorePurchases,
                    onOpenTerms = { /* Open Terms URL */ },
                    onOpenPrivacy = { /* Open Privacy Policy URL */ },
                    onClose = { navController.popBackStack() }
                )
            }
            composable(HabitFuelRoute.Admin.route) {
                // Populate verified admin flag and metrics exclusively from trusted backend API
                AdminSubscriptionDashboardScreen(
                    isVerifiedAdmin = false,
                    metrics = com.habitfuel.app.billing.AdminSubscriptionMetrics(
                        totalUsers = 0,
                        freeUsers = 0,
                        premiumSubscribers = 0,
                        activeSubscriptions = 0,
                        expiredSubscriptions = 0,
                        mrrUsd = 0.0,
                        yearlyRevenueUsd = 0.0,
                        conversionRatePct = 0.0
                    )
                )
            }
        }
    }
}

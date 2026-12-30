export interface AndroidBlueprintFile {
  path: string;
  title: string;
  layer: 'Theme' | 'Components' | 'Screens' | 'Navigation' | 'ViewModel' | 'Room DB' | 'Hilt DI' | 'WorkManager';
  language: string;
  summary: string;
  code: string;
}

export const ANDROID_BLUEPRINT_STEPS = [
  {
    step: '1. Centralized Theme',
    description:
      'Theme.kt configures the dark-default deep navy surface, electric purple primary, bright blue secondary, green success, orange nutrition, and cyan hydration tokens.',
  },
  {
    step: '2. Reusable Compose Kit',
    description:
      'HabitFuelComponents.kt provides AnimatedCircularProgressRing, GradientProgressBar, SwipeableHabitRow, SkeletonLoadingCard, EmptyStateCard, and WeeklyStreakRingsRow.',
  },
  {
    step: '3. Full Home Dashboard',
    description:
      'HomeDashboardScreen.kt renders greeting, date, completion ring, water/calories/protein cards, weekly rings, workout summary, reminders, and FAB quick-log sheet.',
  },
  {
    step: '4. 5-Tab Bottom Bar',
    description:
      'HabitFuelNavGraph.kt wires real Navigation Compose state across Home, Habits, Nutrition, Water, and Profile backed by HomeViewModel Flows.',
  },
  {
    step: '5. Offline Room + WorkManager',
    description:
      'Room persists every habit, meal, water record, and reminder offline; Hilt injects DAOs and WorkManager schedules runtime-permission-safe alerts.',
  },
];

export const ANDROID_BLUEPRINTS: AndroidBlueprintFile[] = [
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/theme/Theme.kt',
    title: 'Theme.kt',
    layer: 'Theme',
    language: 'kotlin',
    summary: 'Dark-default Material 3 color schemes plus extended tokens for nutrition orange, hydration cyan, success green, and shimmer skeletons.',
    code: `private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF8B5CF6),           // Electric purple
    secondary = Color(0xFF3B82F6),         // Bright blue
    tertiary = Color(0xFF06B6D4),          // Cyan hydration
    background = Color(0xFF0B1020),        // Deep charcoal / dark navy
    surface = Color(0xFF111829),
    surfaceVariant = Color(0xFF1A2238),
    outline = Color(0xFF26304A)
)

@Immutable
data class HabitFuelExtendedColors(
    val nutrition: Color = Color(0xFFF97316),
    val hydration: Color = Color(0xFF06B6D4),
    val success: Color = Color(0xFF10B981),
    val cardElevated: Color = Color(0xFF161C2E),
    val cardBorder: Color = Color(0xFF26304A)
)

@Composable
fun HabitFuelTheme(darkTheme: Boolean = true, content: @Composable () -> Unit) { ... }`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/components/HabitFuelComponents.kt',
    title: 'HabitFuelComponents.kt',
    layer: 'Components',
    language: 'kotlin',
    summary: 'Animated circular progress rings, gradient bars, SwipeToDismissBox habit rows with spring checkmarks, shimmer skeletons, and empty states.',
    code: `@Composable
fun AnimatedCircularProgressRing(
    progress: Float,
    size: Dp = 88.dp,
    strokeWidth: Dp = 9.dp,
    gradientColors: List<Color>,
    centerContent: @Composable BoxScope.() -> Unit = {}
) {
    val animatedProgress by animateFloatAsState(
        targetValue = progress.coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = 650, easing = FastOutSlowInEasing)
    )
    Box(modifier = Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawArc(brush = Brush.sweepGradient(gradientColors), startAngle = -90f,
                    sweepAngle = 360f * animatedProgress, useCenter = false,
                    style = Stroke(width = strokeWidth.toPx(), cap = StrokeCap.Round))
        }
        centerContent()
    }
}`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/screens/HomeDashboardScreen.kt',
    title: 'HomeDashboardScreen.kt',
    layer: 'Screens',
    language: 'kotlin',
    summary: 'Complete scrollable Home dashboard with greeting, daily ring, water/calories/protein/workout cards, weekly rings, reminders, skeleton loading, and FAB quick-log sheet.',
    code: `Scaffold(
    containerColor = MaterialTheme.colorScheme.background,
    floatingActionButton = {
        FloatingActionButton(
            onClick = { showQuickAddSheet = true },
            containerColor = MaterialTheme.colorScheme.primary
        ) {
            Icon(Icons.Rounded.Add, contentDescription = "Quick log")
        }
    }
) { padding ->
    if (uiState.isLoading) {
        SkeletonLoadingCard(height = 152.dp)
    } else {
        LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { /* Greeting + Daily Completion Hero Ring */ }
            item { /* Water (Cyan) & Calories (Orange) Row */ }
            item { /* Protein Progress Gradient Card */ }
            item { /* Weekly Streak Rings */ }
            item { /* Workout Summary Card */ }
            items(uiState.habits, key = { it.id }) { habit ->
                SwipeableHabitRow(...)
            }
            item { /* Upcoming Reminders Card */ }
        }
    }
}`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/screens/TabScreens.kt',
    title: 'TabScreens.kt',
    layer: 'Screens',
    language: 'kotlin',
    summary: 'Interactive Compose screens for Habits, Nutrition, Water, and Profile tabs.',
    code: `@Composable
fun WaterScreen(totalMl: Int, targetMl: Int, onAddMl: (Int) -> Unit) {
    val pct = (totalMl.toFloat() / targetMl.coerceAtLeast(1)).coerceIn(0f, 1f)
    AnimatedCircularProgressRing(
        progress = pct,
        size = 180.dp,
        strokeWidth = 14.dp,
        gradientColors = listOf(ext.hydration, MaterialTheme.colorScheme.secondary)
    ) { ... }
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        listOf(150, 250, 500).forEach { ml ->
            FilledTonalButton(onClick = { onAddMl(ml) }) { Text("+$ml") }
        }
    }
}`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/navigation/HabitFuelNavGraph.kt',
    title: 'HabitFuelNavGraph.kt',
    layer: 'Navigation',
    language: 'kotlin',
    summary: '5-tab bottom NavigationBar (Home, Habits, Nutrition, Water, Profile) connected to Hilt HomeViewModel.',
    code: `private val bottomNavItems = listOf(
    HabitFuelRoute.Home,
    HabitFuelRoute.Habits,
    HabitFuelRoute.Nutrition,
    HabitFuelRoute.Water,
    HabitFuelRoute.Profile
)`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/ui/dashboard/HomeViewModel.kt',
    title: 'HomeViewModel.kt',
    layer: 'ViewModel',
    language: 'kotlin',
    summary: 'Combines Room Flows into HomeUiState with overallCompletionPct, motivationalMessage, and upcoming reminders.',
    code: `val uiState: StateFlow<HomeUiState> = combine(
    habitRepository.observeActiveHabits(),
    habitRepository.observeLogsForDate(today),
    nutritionRepository.observeMealsForDate(today),
    hydrationRepository.observeTotalWaterMl(today),
    reminderRepository.observeReminders()
) { habits, logs, meals, waterMl, reminders -> ... }`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/data/local/HabitFuelDatabase.kt',
    title: 'HabitFuelDatabase.kt',
    layer: 'Room DB',
    language: 'kotlin',
    summary: 'Room database containing 10 entities and 7 DAOs for complete offline persistence.',
    code: `abstract class HabitFuelDatabase : RoomDatabase() {
    abstract fun userDao(): UserDao
    abstract fun habitDao(): HabitDao
    abstract fun nutritionDao(): NutritionDao
    abstract fun hydrationDao(): HydrationDao
    abstract fun workoutDao(): WorkoutDao
    abstract fun achievementDao(): AchievementDao
    abstract fun reminderDao(): ReminderDao
}`,
  },
  {
    path: 'android/app/src/main/java/com/habitfuel/app/worker/ReminderWorker.kt',
    title: 'ReminderWorker.kt',
    layer: 'WorkManager',
    language: 'kotlin',
    summary: 'HiltWorker periodic reminder scheduler with runtime POST_NOTIFICATIONS check.',
    code: `@HiltWorker
class ReminderWorker @AssistedInject constructor(
    @Assisted private val appContext: Context,
    @Assisted workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) { ... }`,
  },
];

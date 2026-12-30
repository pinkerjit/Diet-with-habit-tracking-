# HabitFuel — Native Android Studio Project Structure

Open the `android/` directory in **Android Studio Ladybug (2024.2+)** with JDK 17.

## Layer Overview (MVVM + Clean Separation)
1. **Gradle & Dependencies**: `gradle/libs.versions.toml`, `build.gradle.kts`, `app/build.gradle.kts`
2. **Local Persistence (Room)**: `data/local/entity/Entities.kt`, `data/local/dao/HabitFuelDaos.kt`, `data/local/HabitFuelDatabase.kt`
3. **Preferences (DataStore)**: `data/preferences/UserPreferencesManager.kt`
4. **Repositories**: `data/repository/HabitFuelRepositories.kt`
5. **Dependency Injection (Hilt)**: `di/AppModule.kt`
6. **Background Scheduling (WorkManager)**: `worker/ReminderWorker.kt`
7. **Theme & Navigation (Compose Material 3)**: `ui/theme/Theme.kt`, `ui/navigation/HabitFuelNavGraph.kt`
8. **ViewModel Example**: `ui/dashboard/HomeViewModel.kt`
9. **Entry Points**: `HabitFuelApplication.kt`, `MainActivity.kt`

## Quick Steps to Run
1. Open Android Studio -> **Open** -> select `android/`.
2. Wait for Gradle Sync to download Compose, Room, Hilt, DataStore, and WorkManager.
3. Build & run on an API 26+ emulator or physical Android device (API 33+ prompts for `POST_NOTIFICATIONS` permission).

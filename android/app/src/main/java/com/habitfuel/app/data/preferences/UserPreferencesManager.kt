package com.habitfuel.app.data.preferences

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.IOException
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "habitfuel_prefs")

data class UserPreferences(
    val onboardingCompleted: Boolean = false,
    val themeMode: String = "dark", // "dark", "light", "system"
    val useMetricUnits: Boolean = true,
    val waterUnit: String = "ml", // "ml", "l", "fl_oz"
    val weightUnit: String = "kg", // "kg", "lb"
    val weekStartDay: String = "monday", // "monday", "sunday"
    val notificationsEnabled: Boolean = true,
    val quietHoursEnabled: Boolean = true,
    val quietHoursStart: String = "22:30",
    val quietHoursEnd: String = "06:30",
    val defaultSnoozeMinutes: Int = 10,
    val privacyLocalOnly: Boolean = true,
    val privacyShareAnalytics: Boolean = false,
    val privacyHideBiometrics: Boolean = false,
    val privacyAppLockEnabled: Boolean = false,
    val visibleDashboardCardsCsv: String = "water,calories,protein,workout,streaks,reminders",
    val customHabitCategoriesCsv: String = "",
    val dailyHabitGoalTarget: Int = 8,
    val weeklyStreakTarget: Int = 5,
    val avatarUri: String? = null
)

@Singleton
class UserPreferencesManager @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private object Keys {
        val ONBOARDING_DONE = booleanPreferencesKey("onboarding_done")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val USE_METRIC = booleanPreferencesKey("use_metric_units")
        val WATER_UNIT = stringPreferencesKey("water_unit")
        val WEIGHT_UNIT = stringPreferencesKey("weight_unit")
        val WEEK_START_DAY = stringPreferencesKey("week_start_day")
        val NOTIFICATIONS_ENABLED = booleanPreferencesKey("notifications_enabled")
        val QUIET_HOURS_ENABLED = booleanPreferencesKey("quiet_hours_enabled")
        val QUIET_HOURS_START = stringPreferencesKey("quiet_hours_start")
        val QUIET_HOURS_END = stringPreferencesKey("quiet_hours_end")
        val DEFAULT_SNOOZE_MIN = intPreferencesKey("default_snooze_minutes")
        val PRIVACY_LOCAL_ONLY = booleanPreferencesKey("privacy_local_only")
        val PRIVACY_SHARE_ANALYTICS = booleanPreferencesKey("privacy_share_analytics")
        val PRIVACY_HIDE_BIOMETRICS = booleanPreferencesKey("privacy_hide_biometrics")
        val PRIVACY_APP_LOCK = booleanPreferencesKey("privacy_app_lock")
        val VISIBLE_CARDS = stringPreferencesKey("visible_dashboard_cards_csv")
        val CUSTOM_CATEGORIES = stringPreferencesKey("custom_habit_categories_csv")
        val DAILY_HABIT_GOAL = intPreferencesKey("daily_habit_goal_target")
        val WEEKLY_STREAK_TARGET = intPreferencesKey("weekly_streak_target")
        val AVATAR_URI = stringPreferencesKey("avatar_uri")
    }

    val preferencesFlow: Flow<UserPreferences> = context.dataStore.data
        .catch { e ->
            if (e is IOException) emit(emptyPreferences()) else throw e
        }
        .map { prefs ->
            UserPreferences(
                onboardingCompleted = prefs[Keys.ONBOARDING_DONE] ?: false,
                themeMode = prefs[Keys.THEME_MODE] ?: "dark",
                useMetricUnits = prefs[Keys.USE_METRIC] ?: true,
                waterUnit = prefs[Keys.WATER_UNIT] ?: "ml",
                weightUnit = prefs[Keys.WEIGHT_UNIT] ?: "kg",
                weekStartDay = prefs[Keys.WEEK_START_DAY] ?: "monday",
                notificationsEnabled = prefs[Keys.NOTIFICATIONS_ENABLED] ?: true,
                quietHoursEnabled = prefs[Keys.QUIET_HOURS_ENABLED] ?: true,
                quietHoursStart = prefs[Keys.QUIET_HOURS_START] ?: "22:30",
                quietHoursEnd = prefs[Keys.QUIET_HOURS_END] ?: "06:30",
                defaultSnoozeMinutes = prefs[Keys.DEFAULT_SNOOZE_MIN] ?: 10,
                privacyLocalOnly = prefs[Keys.PRIVACY_LOCAL_ONLY] ?: true,
                privacyShareAnalytics = prefs[Keys.PRIVACY_SHARE_ANALYTICS] ?: false,
                privacyHideBiometrics = prefs[Keys.PRIVACY_HIDE_BIOMETRICS] ?: false,
                privacyAppLockEnabled = prefs[Keys.PRIVACY_APP_LOCK] ?: false,
                visibleDashboardCardsCsv = prefs[Keys.VISIBLE_CARDS] ?: "water,calories,protein,workout,streaks,reminders",
                customHabitCategoriesCsv = prefs[Keys.CUSTOM_CATEGORIES] ?: "",
                dailyHabitGoalTarget = prefs[Keys.DAILY_HABIT_GOAL] ?: 8,
                weeklyStreakTarget = prefs[Keys.WEEKLY_STREAK_TARGET] ?: 5,
                avatarUri = prefs[Keys.AVATAR_URI]
            )
        }

    suspend fun setOnboardingCompleted(done: Boolean) {
        context.dataStore.edit { it[Keys.ONBOARDING_DONE] = done }
    }

    suspend fun setThemeMode(mode: String) {
        context.dataStore.edit { it[Keys.THEME_MODE] = mode }
    }

    suspend fun setUseMetricUnits(metric: Boolean) {
        context.dataStore.edit {
            it[Keys.USE_METRIC] = metric
            it[Keys.WATER_UNIT] = if (metric) "ml" else "fl_oz"
            it[Keys.WEIGHT_UNIT] = if (metric) "kg" else "lb"
        }
    }

    suspend fun setWaterUnit(unit: String) {
        context.dataStore.edit { it[Keys.WATER_UNIT] = unit }
    }

    suspend fun setWeightUnit(unit: String) {
        context.dataStore.edit { it[Keys.WEIGHT_UNIT] = unit }
    }

    suspend fun setWeekStartDay(day: String) {
        context.dataStore.edit { it[Keys.WEEK_START_DAY] = day }
    }

    suspend fun setNotificationsEnabled(enabled: Boolean) {
        context.dataStore.edit { it[Keys.NOTIFICATIONS_ENABLED] = enabled }
    }

    suspend fun setQuietHours(enabled: Boolean, start: String, end: String) {
        context.dataStore.edit {
            it[Keys.QUIET_HOURS_ENABLED] = enabled
            it[Keys.QUIET_HOURS_START] = start
            it[Keys.QUIET_HOURS_END] = end
        }
    }

    suspend fun setPrivacyOptions(
        localOnly: Boolean,
        shareAnalytics: Boolean,
        hideBiometrics: Boolean,
        appLockEnabled: Boolean
    ) {
        context.dataStore.edit {
            it[Keys.PRIVACY_LOCAL_ONLY] = localOnly
            it[Keys.PRIVACY_SHARE_ANALYTICS] = shareAnalytics
            it[Keys.PRIVACY_HIDE_BIOMETRICS] = hideBiometrics
            it[Keys.PRIVACY_APP_LOCK] = appLockEnabled
        }
    }

    suspend fun setVisibleDashboardCards(keys: Set<String>) {
        context.dataStore.edit { it[Keys.VISIBLE_CARDS] = keys.joinToString(",") }
    }

    suspend fun setCustomHabitCategories(categories: List<String>) {
        context.dataStore.edit { it[Keys.CUSTOM_CATEGORIES] = categories.joinToString(",") }
    }

    suspend fun setDailyHabitGoalTarget(target: Int) {
        context.dataStore.edit { it[Keys.DAILY_HABIT_GOAL] = target.coerceIn(1, 25) }
    }

    suspend fun setAvatarUri(uri: String?) {
        context.dataStore.edit {
            if (uri == null) it.remove(Keys.AVATAR_URI) else it[Keys.AVATAR_URI] = uri
        }
    }

    suspend fun resetAllPreferences() {
        context.dataStore.edit { it.clear() }
    }
}

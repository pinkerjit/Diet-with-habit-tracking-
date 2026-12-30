package com.habitfuel.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.core.content.ContextCompat
import com.habitfuel.app.data.preferences.UserPreferences
import com.habitfuel.app.data.preferences.UserPreferencesManager
import com.habitfuel.app.ui.navigation.HabitFuelNavHost
import com.habitfuel.app.ui.theme.HabitFuelTheme
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var preferencesManager: UserPreferencesManager

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Reflected inside Profile/Reminders screen */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        requestNotificationPermissionIfNeeded()

        setContent {
            val prefs by preferencesManager.preferencesFlow.collectAsState(
                initial = UserPreferences()
            )
            val scope = rememberCoroutineScope()
            val isDark = prefs.themeMode != "light"

            HabitFuelTheme(darkTheme = isDark) {
                HabitFuelNavHost(
                    isDarkMode = isDark,
                    onToggleTheme = { dark ->
                        scope.launch {
                            preferencesManager.setThemeMode(if (dark) "dark" else "light")
                        }
                    }
                )
            }
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val permission = Manifest.permission.POST_NOTIFICATIONS
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
                notificationPermissionLauncher.launch(permission)
            }
        }
    }
}

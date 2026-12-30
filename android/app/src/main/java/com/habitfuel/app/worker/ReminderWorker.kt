package com.habitfuel.app.worker

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.hilt.work.HiltWorker
import androidx.work.*
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.time.LocalDate
import java.util.concurrent.TimeUnit

@HiltWorker
class ReminderWorker @AssistedInject constructor(
    @Assisted private val appContext: Context,
    @Assisted workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val reminderId = inputData.getLong(KEY_REMINDER_ID, 0L)
        val title = inputData.getString(KEY_TITLE) ?: "HabitFuel Reminder"
        val message = inputData.getString(KEY_MESSAGE) ?: "Time to log your daily routine."
        val channelId = inputData.getString(KEY_CHANNEL_ID) ?: CHANNEL_GENERAL
        val priorityName = inputData.getString(KEY_PRIORITY) ?: "normal"
        val snoozeMin = inputData.getInt(KEY_SNOOZE_MINUTES, 10)
        val notificationId = inputData.getInt(KEY_NOTIFICATION_ID, 1001)
        val dedupKey = "${LocalDate.now()}_${inputData.getString(KEY_TIME_LABEL) ?: "any"}"

        if (isDuplicateToday(appContext, reminderId, dedupKey)) {
            return Result.success()
        }

        postNotification(
            context = appContext,
            reminderId = reminderId,
            notificationId = notificationId,
            title = title,
            message = message,
            channelId = channelId,
            priorityName = priorityName,
            snoozeMinutes = snoozeMin
        )
        markTriggered(appContext, reminderId, dedupKey)
        return Result.success()
    }

    companion object {
        const val CHANNEL_HYDRATION = "habitfuel_hydration"
        const val CHANNEL_HABITS = "habitfuel_habits"
        const val CHANNEL_MEALS = "habitfuel_meals"
        const val CHANNEL_WORKOUTS = "habitfuel_workouts"
        const val CHANNEL_SLEEP_WAKE = "habitfuel_sleep_wake"
        const val CHANNEL_GENERAL = "habitfuel_general"

        const val KEY_REMINDER_ID = "key_reminder_id"
        const val KEY_TITLE = "key_title"
        const val KEY_MESSAGE = "key_message"
        const val KEY_CHANNEL_ID = "key_channel_id"
        const val KEY_PRIORITY = "key_priority"
        const val KEY_SNOOZE_MINUTES = "key_snooze_minutes"
        const val KEY_NOTIFICATION_ID = "key_notification_id"
        const val KEY_TIME_LABEL = "key_time_label"

        private const val PREFS_DEDUP = "habitfuel_reminder_dedup"

        fun ensureNotificationChannels(context: Context) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channels = listOf(
                NotificationChannel(CHANNEL_HYDRATION, "Hydration Reminders", NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(CHANNEL_HABITS, "Daily Habit Check-ins", NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(CHANNEL_MEALS, "Meal & Nutrition Reminders", NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(CHANNEL_WORKOUTS, "Pre & Post-Workout", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(CHANNEL_SLEEP_WAKE, "Wake-up & Sleep", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(CHANNEL_GENERAL, "Custom Reminders", NotificationManager.IMPORTANCE_DEFAULT)
            )
            manager.createNotificationChannels(channels)
        }

        fun channelForType(reminderType: String): String = when (reminderType) {
            "water" -> CHANNEL_HYDRATION
            "breakfast", "lunch", "dinner" -> CHANNEL_MEALS
            "pre_workout", "post_workout" -> CHANNEL_WORKOUTS
            "wake_up", "sleep" -> CHANNEL_SLEEP_WAKE
            "habit" -> CHANNEL_HABITS
            else -> CHANNEL_GENERAL
        }

        fun postNotification(
            context: Context,
            reminderId: Long,
            notificationId: Int,
            title: String,
            message: String,
            channelId: String,
            priorityName: String,
            snoozeMinutes: Int
        ) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }

            ensureNotificationChannels(context)

            val snoozeIntent = Intent(context, ReminderActionReceiver::class.java).apply {
                action = ReminderActionReceiver.ACTION_SNOOZE
                putExtra(KEY_REMINDER_ID, reminderId)
                putExtra(KEY_NOTIFICATION_ID, notificationId)
                putExtra(KEY_TITLE, title)
                putExtra(KEY_MESSAGE, message)
                putExtra(KEY_CHANNEL_ID, channelId)
                putExtra(KEY_PRIORITY, priorityName)
                putExtra(KEY_SNOOZE_MINUTES, snoozeMinutes)
            }
            val snoozePending = PendingIntent.getBroadcast(
                context,
                notificationId * 10 + 1,
                snoozeIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val dismissIntent = Intent(context, ReminderActionReceiver::class.java).apply {
                action = ReminderActionReceiver.ACTION_DISMISS
                putExtra(KEY_NOTIFICATION_ID, notificationId)
            }
            val dismissPending = PendingIntent.getBroadcast(
                context,
                notificationId * 10 + 2,
                dismissIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val compatPriority = when (priorityName) {
                "high" -> NotificationCompat.PRIORITY_HIGH
                "low" -> NotificationCompat.PRIORITY_LOW
                else -> NotificationCompat.PRIORITY_DEFAULT
            }

            val notification = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(title)
                .setContentText(message)
                .setPriority(compatPriority)
                .setAutoCancel(true)
                .addAction(0, "Snooze ${snoozeMinutes}m", snoozePending)
                .addAction(0, "Dismiss", dismissPending)
                .build()

            NotificationManagerCompat.from(context).notify(notificationId, notification)
        }

        private fun isDuplicateToday(context: Context, reminderId: Long, key: String): Boolean {
            if (reminderId == 0L) return false
            val prefs = context.getSharedPreferences(PREFS_DEDUP, Context.MODE_PRIVATE)
            return prefs.getString("last_$reminderId", null) == key
        }

        private fun markTriggered(context: Context, reminderId: Long, key: String) {
            if (reminderId == 0L) return
            context.getSharedPreferences(PREFS_DEDUP, Context.MODE_PRIVATE)
                .edit()
                .putString("last_$reminderId", key)
                .apply()
        }

        fun scheduleHydrationReminder(context: Context, intervalHours: Long = 2) {
            val request = PeriodicWorkRequestBuilder<ReminderWorker>(intervalHours, TimeUnit.HOURS)
                .setInputData(
                    workDataOf(
                        KEY_TITLE to "Hydration Check",
                        KEY_MESSAGE to "Drink 250 ml of water to stay on track.",
                        KEY_CHANNEL_ID to CHANNEL_HYDRATION,
                        KEY_NOTIFICATION_ID to 2001
                    )
                )
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "habitfuel_hydration_periodic",
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        }
    }
}

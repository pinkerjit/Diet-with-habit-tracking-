package com.habitfuel.app.worker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import java.util.concurrent.TimeUnit

/**
 * Reschedules reminders after device reboot, manual clock adjustment, or timezone change.
 */
class ReminderBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> {
                ReminderWorker.ensureNotificationChannels(context)
                // Re-enqueues periodic hydration fallback; Room-backed entries are restored
                // by an entry-point worker fetching ReminderDao.observeReminders().
                ReminderWorker.scheduleHydrationReminder(context)
            }
        }
    }
}

/**
 * Handles Snooze and Dismiss actions triggered directly from notification shade buttons.
 */
class ReminderActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val notificationId = intent.getIntExtra(ReminderWorker.KEY_NOTIFICATION_ID, 0)
        NotificationManagerCompat.from(context).cancel(notificationId)

        if (intent.action == ACTION_SNOOZE) {
            val snoozeMin = intent.getIntExtra(ReminderWorker.KEY_SNOOZE_MINUTES, 10).coerceIn(1, 60)
            val data = workDataOf(
                ReminderWorker.KEY_REMINDER_ID to intent.getLongExtra(ReminderWorker.KEY_REMINDER_ID, 0L),
                ReminderWorker.KEY_NOTIFICATION_ID to notificationId,
                ReminderWorker.KEY_TITLE to (intent.getStringExtra(ReminderWorker.KEY_TITLE) ?: "HabitFuel Reminder"),
                ReminderWorker.KEY_MESSAGE to (intent.getStringExtra(ReminderWorker.KEY_MESSAGE) ?: "Snoozed reminder"),
                ReminderWorker.KEY_CHANNEL_ID to (intent.getStringExtra(ReminderWorker.KEY_CHANNEL_ID) ?: ReminderWorker.CHANNEL_GENERAL),
                ReminderWorker.KEY_PRIORITY to (intent.getStringExtra(ReminderWorker.KEY_PRIORITY) ?: "normal"),
                ReminderWorker.KEY_SNOOZE_MINUTES to snoozeMin
            )
            val oneTime = OneTimeWorkRequestBuilder<ReminderWorker>()
                .setInitialDelay(snoozeMin.toLong(), TimeUnit.MINUTES)
                .setInputData(data)
                .build()
            WorkManager.getInstance(context).enqueue(oneTime)
        }
    }

    companion object {
        const val ACTION_SNOOZE = "com.habitfuel.app.ACTION_SNOOZE_REMINDER"
        const val ACTION_DISMISS = "com.habitfuel.app.ACTION_DISMISS_REMINDER"
    }
}

/**
 * Receives AlarmManager exact-timing broadcasts when the user opts into precise alerts.
 */
class ExactReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        ReminderWorker.postNotification(
            context = context,
            reminderId = intent.getLongExtra(ReminderWorker.KEY_REMINDER_ID, 0L),
            notificationId = intent.getIntExtra(ReminderWorker.KEY_NOTIFICATION_ID, 3001),
            title = intent.getStringExtra(ReminderWorker.KEY_TITLE) ?: "HabitFuel Reminder",
            message = intent.getStringExtra(ReminderWorker.KEY_MESSAGE) ?: "Time for your check-in.",
            channelId = intent.getStringExtra(ReminderWorker.KEY_CHANNEL_ID) ?: ReminderWorker.CHANNEL_GENERAL,
            priorityName = intent.getStringExtra(ReminderWorker.KEY_PRIORITY) ?: "normal",
            snoozeMinutes = intent.getIntExtra(ReminderWorker.KEY_SNOOZE_MINUTES, 10)
        )
    }
}

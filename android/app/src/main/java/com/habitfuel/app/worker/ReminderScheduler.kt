package com.habitfuel.app.worker

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.work.*
import com.habitfuel.app.data.local.entity.ReminderEntity
import java.time.Duration
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit

/**
 * Schedules reminders using WorkManager by default for flexible recurring timing,
 * and AlarmManager only when the user opts into exact timing AND the app holds
 * exact-alarm permission on Android 12+ (API 31+).
 */
object ReminderScheduler {

    fun scheduleReminder(context: Context, reminder: ReminderEntity) {
        cancelReminder(context, reminder.id)
        if (!reminder.isEnabled) return

        val delayMs = computeNextDelayMs(reminder.hour, reminder.minute)
        val channelId = ReminderWorker.channelForType(reminder.reminderType)
        val notifId = (reminder.id.toInt() and 0x7FFF) + 3000
        val message = reminder.message.ifBlank { "Time for your HabitFuel reminder." }

        if (reminder.useExactAlarm && canUseExactAlarm(context)) {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, ExactReminderReceiver::class.java).apply {
                putExtra(ReminderWorker.KEY_REMINDER_ID, reminder.id)
                putExtra(ReminderWorker.KEY_NOTIFICATION_ID, notifId)
                putExtra(ReminderWorker.KEY_TITLE, reminder.label)
                putExtra(ReminderWorker.KEY_MESSAGE, message)
                putExtra(ReminderWorker.KEY_CHANNEL_ID, channelId)
                putExtra(ReminderWorker.KEY_PRIORITY, reminder.priority)
                putExtra(ReminderWorker.KEY_SNOOZE_MINUTES, reminder.snoozeMinutes)
            }
            val pending = PendingIntent.getBroadcast(
                context,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis() + delayMs,
                pending
            )
            return
        }

        // Default flexible recurring scheduling via WorkManager
        val data = workDataOf(
            ReminderWorker.KEY_REMINDER_ID to reminder.id,
            ReminderWorker.KEY_NOTIFICATION_ID to notifId,
            ReminderWorker.KEY_TITLE to reminder.label,
            ReminderWorker.KEY_MESSAGE to message,
            ReminderWorker.KEY_CHANNEL_ID to channelId,
            ReminderWorker.KEY_PRIORITY to reminder.priority,
            ReminderWorker.KEY_SNOOZE_MINUTES to reminder.snoozeMinutes,
            ReminderWorker.KEY_TIME_LABEL to "%02d:%02d".format(reminder.hour, reminder.minute)
        )
        val workRequest = PeriodicWorkRequestBuilder<ReminderWorker>(24, TimeUnit.HOURS)
            .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
            .setInputData(data)
            .build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            uniqueWorkName(reminder.id),
            ExistingPeriodicWorkPolicy.UPDATE,
            workRequest
        )
    }

    fun cancelReminder(context: Context, reminderId: Long) {
        WorkManager.getInstance(context).cancelUniqueWork(uniqueWorkName(reminderId))
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val notifId = (reminderId.toInt() and 0x7FFF) + 3000
        val intent = Intent(context, ExactReminderReceiver::class.java)
        val pending = PendingIntent.getBroadcast(
            context,
            notifId,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pending != null) {
            alarmManager.cancel(pending)
        }
    }

    fun canUseExactAlarm(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return alarmManager.canScheduleExactAlarms()
    }

    private fun uniqueWorkName(reminderId: Long) = "habitfuel_reminder_$reminderId"

    private fun computeNextDelayMs(hour: Int, minute: Int): Long {
        val now = ZonedDateTime.now()
        var target = now.withHour(hour.coerceIn(0, 23))
            .withMinute(minute.coerceIn(0, 59))
            .withSecond(0)
            .withNano(0)
        if (!target.isAfter(now)) {
            target = target.plusDays(1)
        }
        return Duration.between(now, target).toMillis().coerceAtLeast(15_000L)
    }
}

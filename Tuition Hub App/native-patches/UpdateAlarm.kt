package com.tuitionhub.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.Calendar

// Wakes the app once an hour (8 am - 10 pm) so it can run the "anything new?" check while closed.
// The JavaScript side decides whether a check is actually due (noon / 9 pm slots), so most wake-ups end instantly.
object UpdateAlarm {
  fun scheduleNext(context: Context) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val cal = Calendar.getInstance().apply {
      add(Calendar.HOUR_OF_DAY, 1)
      set(Calendar.MINUTE, 2); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    if (cal.get(Calendar.HOUR_OF_DAY) < 8) { cal.set(Calendar.HOUR_OF_DAY, 8) }
    if (cal.get(Calendar.HOUR_OF_DAY) > 22) { cal.add(Calendar.DAY_OF_MONTH, 1); cal.set(Calendar.HOUR_OF_DAY, 8) }
    val pi = PendingIntent.getBroadcast(
      context, 4711, Intent(context, UpdateAlarmReceiver::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pi)
  }
}

class UpdateAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    UpdateAlarm.scheduleNext(context) // always line up the next wake-up first
    if (intent?.action == Intent.ACTION_BOOT_COMPLETED || intent?.action == Intent.ACTION_MY_PACKAGE_REPLACED) return
    try {
      com.facebook.react.HeadlessJsTaskService.acquireWakeLockNow(context)
      context.startService(Intent(context, UpdateHeadlessService::class.java))
    } catch (e: Exception) { /* not allowed right now: the next hour tries again */ }
  }
}

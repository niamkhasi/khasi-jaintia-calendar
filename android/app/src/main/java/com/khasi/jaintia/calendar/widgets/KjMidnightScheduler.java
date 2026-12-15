package com.khasi.jaintia.calendar.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.util.Calendar;
import java.util.concurrent.TimeUnit;

public final class KjMidnightScheduler {

    public static final String ACTION_MIDNIGHT_WIDGET_UPDATE =
            "com.khasi.jaintia.calendar.ACTION_MIDNIGHT_WIDGET_UPDATE";
    private static final String UNIQUE_WORK_NAME = "kj_midnight_widget_sync";
    private static final int ALARM_REQUEST_CODE = 20261217;

    private KjMidnightScheduler() {}

    public static long getNextMidnightMillis() {
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_YEAR, 1);
        next.set(Calendar.HOUR_OF_DAY, 0);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 5);
        next.set(Calendar.MILLISECOND, 0);
        return next.getTimeInMillis();
    }

    public static void ensureScheduled(Context context) {
        scheduleMidnightAlarm(context);
        scheduleDailyWorkManager(context);
    }

    public static void scheduleMidnightAlarm(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent intent = new Intent(context, KjMidnightAlarmReceiver.class);
        intent.setAction(ACTION_MIDNIGHT_WIDGET_UPDATE);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
                context,
                ALARM_REQUEST_CODE,
                intent,
                flags
        );

        long triggerAtMillis = getNextMidnightMillis();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pendingIntent);
                } else {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pendingIntent);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pendingIntent);
            } else {
                alarmManager.set(AlarmManager.RTC, triggerAtMillis, pendingIntent);
            }
        } catch (SecurityException ignored) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pendingIntent);
            } else {
                alarmManager.set(AlarmManager.RTC, triggerAtMillis, pendingIntent);
            }
        }
    }

    public static void scheduleDailyWorkManager(Context context) {
        try {
            long now = System.currentTimeMillis();
            long initialDelayMs = Math.max(60000L, getNextMidnightMillis() - now);

            PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                    KjMidnightWidgetWorker.class,
                    24,
                    TimeUnit.HOURS
            )
                    .setInitialDelay(initialDelayMs, TimeUnit.MILLISECONDS)
                    .build();

            WorkManager.getInstance(context.getApplicationContext()).enqueueUniquePeriodicWork(
                    UNIQUE_WORK_NAME,
                    ExistingPeriodicWorkPolicy.UPDATE,
                    request
            );
        } catch (Exception ignored) {
            // AlarmManager backup remains scheduled
        }
    }
}

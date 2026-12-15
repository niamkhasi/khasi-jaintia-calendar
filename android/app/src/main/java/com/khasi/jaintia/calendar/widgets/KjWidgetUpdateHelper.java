package com.khasi.jaintia.calendar.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;

import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.khasi.jaintia.calendar.R;

public final class KjWidgetUpdateHelper {

    private KjWidgetUpdateHelper() {}

    private static PendingIntent createOpenAppPendingIntent(Context context) {
        Intent launchIntent = new Intent(context, LauncherActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, 0, launchIntent, flags);
    }

    public static void updateMedium3x2(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        KjCalendarData.TodaySnapshot snap = KjCalendarData.getTodaySnapshot(context);
        PendingIntent openAppIntent = createOpenAppPendingIntent(context);

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_medium_3x2);
            views.setTextViewText(R.id.widget_date_top, snap.englishFullDate);
            views.setTextViewText(R.id.widget_day_middle, snap.dayName);
            views.setTextViewText(R.id.widget_iew_bottom, snap.iewText);
            views.setOnClickPendingIntent(R.id.widget_root, openAppIntent);
            manager.updateAppWidget(widgetId, views);
        }
    }

    public static void updateRow2x1(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        KjCalendarData.TodaySnapshot snap = KjCalendarData.getTodaySnapshot(context);
        PendingIntent openAppIntent = createOpenAppPendingIntent(context);

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_row_2x1);
            views.setTextViewText(R.id.widget_date_left, snap.shortDualDate);
            views.setTextViewText(R.id.widget_iew_right, snap.iewText);
            views.setOnClickPendingIntent(R.id.widget_root, openAppIntent);
            manager.updateAppWidget(widgetId, views);
        }
    }

    public static void updateCompact2x1(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        KjCalendarData.TodaySnapshot snap = KjCalendarData.getTodaySnapshot(context);
        PendingIntent openAppIntent = createOpenAppPendingIntent(context);

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_compact_2x1);
            views.setTextViewText(R.id.widget_date_top, snap.khasiFullDate);
            views.setTextViewText(R.id.widget_iew_bottom, snap.iewText);
            views.setOnClickPendingIntent(R.id.widget_root, openAppIntent);
            manager.updateAppWidget(widgetId, views);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;

        int[] ids1 = manager.getAppWidgetIds(new ComponentName(context, KjWidgetMedium3x2Provider.class));
        updateMedium3x2(context, manager, ids1);

        int[] ids2 = manager.getAppWidgetIds(new ComponentName(context, KjWidgetRow2x1Provider.class));
        updateRow2x1(context, manager, ids2);

        int[] ids3 = manager.getAppWidgetIds(new ComponentName(context, KjWidgetCompact2x1Provider.class));
        updateCompact2x1(context, manager, ids3);
    }
}

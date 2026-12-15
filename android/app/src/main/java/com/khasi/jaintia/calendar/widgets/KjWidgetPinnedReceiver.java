package com.khasi.jaintia.calendar.widgets;

import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class KjWidgetPinnedReceiver extends BroadcastReceiver {

    public static final String EXTRA_WIDGET_KIND = "extra_widget_kind";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        int appWidgetId = intent.getIntExtra(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
        );
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager != null && appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
            String kind = intent.getStringExtra(EXTRA_WIDGET_KIND);
            int[] ids = new int[]{appWidgetId};
            if ("widget2".equals(kind)) {
                KjWidgetUpdateHelper.updateRow2x1(context, manager, ids);
            } else if ("widget3".equals(kind)) {
                KjWidgetUpdateHelper.updateCompact2x1(context, manager, ids);
            } else {
                KjWidgetUpdateHelper.updateMedium3x2(context, manager, ids);
            }
        } else {
            KjWidgetUpdateHelper.updateAllWidgets(context);
        }
        KjMidnightScheduler.ensureScheduled(context);
    }
}

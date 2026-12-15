package com.khasi.jaintia.calendar.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

public class KjWidgetCompact2x1Provider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        super.onUpdate(context, appWidgetManager, appWidgetIds);
        KjWidgetUpdateHelper.updateCompact2x1(context, appWidgetManager, appWidgetIds);
        KjMidnightScheduler.ensureScheduled(context);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        KjMidnightScheduler.ensureScheduled(context);
    }
}

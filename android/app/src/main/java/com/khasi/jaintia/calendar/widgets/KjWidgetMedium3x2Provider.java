package com.khasi.jaintia.calendar.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

public class KjWidgetMedium3x2Provider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        super.onUpdate(context, appWidgetManager, appWidgetIds);
        KjWidgetUpdateHelper.updateMedium3x2(context, appWidgetManager, appWidgetIds);
        KjMidnightScheduler.ensureScheduled(context);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        KjMidnightScheduler.ensureScheduled(context);
    }
}

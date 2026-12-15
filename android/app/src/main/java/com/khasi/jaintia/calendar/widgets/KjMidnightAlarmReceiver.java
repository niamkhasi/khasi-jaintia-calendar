package com.khasi.jaintia.calendar.widgets;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class KjMidnightAlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        KjWidgetUpdateHelper.updateAllWidgets(context);
        KjMidnightScheduler.ensureScheduled(context);
    }
}

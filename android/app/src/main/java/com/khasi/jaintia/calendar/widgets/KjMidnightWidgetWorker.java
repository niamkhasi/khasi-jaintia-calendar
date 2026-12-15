package com.khasi.jaintia.calendar.widgets;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

public class KjMidnightWidgetWorker extends Worker {

    public KjMidnightWidgetWorker(@NonNull Context context, @NonNull WorkerParameters workerParams) {
        super(context, workerParams);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context appContext = getApplicationContext();
        KjWidgetUpdateHelper.updateAllWidgets(appContext);
        KjMidnightScheduler.scheduleMidnightAlarm(appContext);
        return Result.success();
    }
}

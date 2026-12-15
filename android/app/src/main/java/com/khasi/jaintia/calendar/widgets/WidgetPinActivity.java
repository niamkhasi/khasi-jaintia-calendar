package com.khasi.jaintia.calendar.widgets;

import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;

public class WidgetPinActivity extends Activity {

    private static final String BELOW_12_MESSAGE =
            "Long press Home Screen > Widgets > KJ Calendar > Drag";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        String widgetKind = "widget1";
        Intent intent = getIntent();
        if (intent != null && intent.getData() != null) {
            Uri data = intent.getData();
            String param = data.getQueryParameter("widget");
            if (param != null && !param.trim().isEmpty()) {
                widgetKind = param.trim().toLowerCase();
            }
        } else if (intent != null && intent.hasExtra("widget")) {
            String extra = intent.getStringExtra("widget");
            if (extra != null && !extra.trim().isEmpty()) {
                widgetKind = extra.trim().toLowerCase();
            }
        }

        // Required check: show manual instruction if Android version is below 12 (API 31)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            Toast.makeText(this, BELOW_12_MESSAGE, Toast.LENGTH_LONG).show();
            finish();
            return;
        }

        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(this);
        if (appWidgetManager == null || !appWidgetManager.isRequestPinAppWidgetSupported()) {
            Toast.makeText(this, BELOW_12_MESSAGE, Toast.LENGTH_LONG).show();
            finish();
            return;
        }

        ComponentName provider;
        if ("widget2".equals(widgetKind)) {
            provider = new ComponentName(this, KjWidgetRow2x1Provider.class);
        } else if ("widget3".equals(widgetKind)) {
            provider = new ComponentName(this, KjWidgetCompact2x1Provider.class);
        } else {
            provider = new ComponentName(this, KjWidgetMedium3x2Provider.class);
        }

        Intent pinnedCallbackIntent = new Intent(this, KjWidgetPinnedReceiver.class);
        pinnedCallbackIntent.putExtra(KjWidgetPinnedReceiver.EXTRA_WIDGET_KIND, widgetKind);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            flags |= PendingIntent.FLAG_MUTABLE;
        }
        PendingIntent successCallback = PendingIntent.getBroadcast(
                this,
                widgetKind.hashCode(),
                pinnedCallbackIntent,
                flags
        );

        boolean requested = appWidgetManager.requestPinAppWidget(provider, null, successCallback);
        if (!requested) {
            Toast.makeText(this, BELOW_12_MESSAGE, Toast.LENGTH_LONG).show();
        }
        finish();
    }
}

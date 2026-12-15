package com.khasi.jaintia.calendar.widgets;

import android.content.Context;

import com.khasi.jaintia.calendar.R;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.TimeZone;

public final class KjCalendarData {

    private static final int BASE_YEAR = 2026;
    private static final int BASE_MONTH = Calendar.OCTOBER; // 9 (0-indexed)
    private static final int BASE_DAY = 24;
    private static final int BASE_INDEX = 0;

    private static final String[] ENG_MONTHS = {
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    };

    private static final String[] ENG_MONTHS_SHORT = {
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    };

    private static final String[] KHASI_MONTHS = {
        "Kyllalyngkot", "Rymphang", "Lber", "Iaiong", "Jymmang", "Jylliew",
        "Naitung", "Nailar", "Nailur", "Risaw", "Naiwieng", "Nohprah"
    };

    private static final String[] KHASI_MONTHS_SHORT = {
        "Kyl", "Rym", "Lbe", "Iai", "Jym", "Jyl",
        "Ntu", "Nla", "Nlu", "Ris", "Nwi", "Noh"
    };

    private static final String[] WEEKDAYS = {
        "",
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday"
    };

    private static final String[][] FALLBACK_CYCLE = {
        {"Ïewduh", "Hat"},
        {"Lyngka", "Khyllaw"},
        {"Nongkrem", "Pynsiñ"},
        {"Mawlong", "Mulong"},
        {"Rynghep", "Musiang"},
        {"Shyllong", "Muchai"},
        {"Pomtiah", "Pyngkat"},
        {"Umni", "Thymbleiñ"}
    };

    public static final class TodaySnapshot {
        public final String englishFullDate; // e.g. "17 December 2026"
        public final String dayName;         // e.g. "Thursday"
        public final String shortDualDate;   // e.g. "17 Dec / Noh 2026"
        public final String khasiFullDate;   // e.g. "17 Nohprah 2026"
        public final String iewText;         // e.g. "Pomtiah / Pyngkat"

        public TodaySnapshot(
                String englishFullDate,
                String dayName,
                String shortDualDate,
                String khasiFullDate,
                String iewText
        ) {
            this.englishFullDate = englishFullDate;
            this.dayName = dayName;
            this.shortDualDate = shortDualDate;
            this.khasiFullDate = khasiFullDate;
            this.iewText = iewText;
        }
    }

    private KjCalendarData() {}

    public static int getCycleIndex(int year, int monthZeroBased, int day) {
        TimeZone utc = TimeZone.getTimeZone("UTC");

        Calendar base = Calendar.getInstance(utc);
        base.clear();
        base.set(BASE_YEAR, BASE_MONTH, BASE_DAY, 0, 0, 0);

        Calendar target = Calendar.getInstance(utc);
        target.clear();
        target.set(year, monthZeroBased, day, 0, 0, 0);

        long diffMs = target.getTimeInMillis() - base.getTimeInMillis();
        long diffDays = Math.round(diffMs / 86400000.0d);
        int idx = (int) ((BASE_INDEX + diffDays) % 8);
        if (idx < 0) {
            idx += 8;
        }
        return idx;
    }

    public static String lookupIewText(Context context, int cycleIndex) {
        int safeIdx = ((cycleIndex % 8) + 8) % 8;
        try (InputStream is = context.getResources().openRawResource(R.raw.sngi_iew_cycle);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[512];
            int n;
            while ((n = is.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            String rawJson = out.toString(StandardCharsets.UTF_8.name());
            JSONArray array = new JSONArray(rawJson);
            for (int i = 0; i < array.length(); i++) {
                JSONObject item = array.getJSONObject(i);
                if (item.optInt("index", i) == safeIdx) {
                    String khasi = item.optString("khasi", FALLBACK_CYCLE[safeIdx][0]);
                    String pnar = item.optString("pnar", FALLBACK_CYCLE[safeIdx][1]);
                    return khasi + " / " + pnar;
                }
            }
        } catch (Exception ignored) {
            // Fall through to bundled array
        }
        return FALLBACK_CYCLE[safeIdx][0] + " / " + FALLBACK_CYCLE[safeIdx][1];
    }

    public static TodaySnapshot getTodaySnapshot(Context context) {
        Calendar now = Calendar.getInstance();
        int year = now.get(Calendar.YEAR);
        int month = now.get(Calendar.MONTH); // 0-indexed
        int day = now.get(Calendar.DAY_OF_MONTH);
        int dayOfWeek = now.get(Calendar.DAY_OF_WEEK);

        int safeMonth = Math.max(0, Math.min(11, month));
        String dayName = (dayOfWeek >= 1 && dayOfWeek < WEEKDAYS.length) ? WEEKDAYS[dayOfWeek] : "Monday";
        String englishFullDate = day + " " + ENG_MONTHS[safeMonth] + " " + year;
        String shortDualDate = day + " " + ENG_MONTHS_SHORT[safeMonth] + " / " + KHASI_MONTHS_SHORT[safeMonth] + " " + year;
        String khasiFullDate = day + " " + KHASI_MONTHS[safeMonth] + " " + year;

        int cycleIdx = getCycleIndex(year, safeMonth, day);
        String iewText = lookupIewText(context, cycleIdx);

        return new TodaySnapshot(
                englishFullDate,
                dayName,
                shortDualDate,
                khasiFullDate,
                iewText
        );
    }
}

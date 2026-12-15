import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarClock, ChevronRight, MapPin, Sparkles, X } from 'lucide-react';
import {
  ENG_MONTHS,
  KHASI_MONTHS,
  getCycleForDate,
  getHolidaysForYear,
} from '../data/khasiCalendarData';
import { Holiday } from '../types/calendar';

interface UpcomingFestivalsModalProps {
  onClose: () => void;
  onSelectDate: (year: number, month: number, day: number) => void;
  customHolidays: Holiday[];
  deletedHolidayKeys: string[];
  asPage?: boolean;
}

interface UpcomingFestivalEntry {
  holiday: Holiday;
  year: number;
  diffDays: number;
  countdownLabel: string;
  iewLabel: string;
}

function getCategoryStyle(type: Holiday['type']) {
  switch (type) {
    case 'cultural':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'religious':
      return 'bg-purple-100 text-purple-900 border-purple-300';
    case 'state':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'national':
      return 'bg-blue-100 text-blue-900 border-blue-300';
    case 'international':
      return 'bg-sky-100 text-sky-900 border-sky-300';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

function formatCategoryLabel(type: Holiday['type']): string {
  if (type === 'user_paid') return 'Community';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export const UpcomingFestivalsModal: React.FC<UpcomingFestivalsModalProps> = ({
  onClose,
  onSelectDate,
  customHolidays,
  deletedHolidayKeys,
  asPage = false,
}) => {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  // Auto-advance at midnight so once a festival date ends, the next festival becomes #1 automatically
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2
    );
    const ms = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = setTimeout(() => setNowDate(new Date()), ms);
    return () => clearTimeout(timer);
  }, [nowDate]);

  const upcomingList = useMemo<UpcomingFestivalEntry[]>(() => {
    const todayYear = nowDate.getFullYear();
    const todayMonth = nowDate.getMonth();
    const todayDay = nowDate.getDate();
    const todayUtc = Date.UTC(todayYear, todayMonth, todayDay);

    const publicCustom = customHolidays.filter((h) => !h.isPrivateDeviceOnly);
    const thisYearList = getHolidaysForYear(todayYear, publicCustom, deletedHolidayKeys);
    const nextYearList = getHolidaysForYear(todayYear + 1, publicCustom, deletedHolidayKeys);

    const combined = [
      ...thisYearList.map((holiday) => ({ holiday, year: todayYear })),
      ...nextYearList.map((holiday) => ({ holiday, year: todayYear + 1 })),
    ];

    const seen = new Set<string>();
    const entries: UpcomingFestivalEntry[] = [];

    for (const item of combined) {
      if (item.holiday.isPrivateDeviceOnly) continue;
      if (item.holiday.type !== 'cultural' && item.holiday.type !== 'user_paid') continue;
      const targetUtc = Date.UTC(item.year, item.holiday.month, item.holiday.day);
      const diffDays = Math.round((targetUtc - todayUtc) / 86400000);
      if (diffDays < 0) continue;

      const dedupeKey = `${item.year}-${item.holiday.month}-${item.holiday.day}-${item.holiday.name.trim().toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const cycle = getCycleForDate(item.year, item.holiday.month, item.holiday.day);
      const countdownLabel =
        diffDays === 0
          ? 'Today!'
          : diffDays === 1
          ? 'Tomorrow'
          : `In ${diffDays} days`;

      entries.push({
        holiday: item.holiday,
        year: item.year,
        diffDays,
        countdownLabel,
        iewLabel: `${cycle.khasi} / ${cycle.pnar}`,
      });
    }

    entries.sort((a, b) => a.diffDays - b.diffDays);
    return entries;
  }, [nowDate, customHolidays, deletedHolidayKeys]);

  const firstFestival = upcomingList[0] || null;
  const followingFestivals = upcomingList.slice(1, 8);

  const content = (
    <div className="space-y-4">
      {!firstFestival ? (
        <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <Sparkles className="w-8 h-8 text-amber-500 mx-auto mb-2" />
          <div className="text-sm font-black text-slate-800">No upcoming festivals found</div>
        </div>
      ) : (
        <>
          {/* Featured First Upcoming Festival Card */}
          <div className="rounded-2xl bg-white border-2 border-[#0e2a3a] shadow-md overflow-hidden">
            <div className="bg-linear-to-r from-[#0e2a3a] to-[#164159] px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#f1c40f]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#f1c40f]" />
                <span className="text-[11px] font-black uppercase tracking-wider text-[#f1c40f]">
                  {firstFestival.diffDays === 0 ? 'Happening Today' : 'Next Upcoming Festival'}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#f1c40f] text-slate-950 text-[11px] font-black">
                {firstFestival.countdownLabel}
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-[#0e2a3a] leading-snug">
                    {firstFestival.holiday.name}
                  </h3>
                  {firstFestival.holiday.khasiName &&
                    firstFestival.holiday.khasiName !== firstFestival.holiday.name && (
                      <div className="text-xs font-bold text-amber-700 mt-0.5">
                        {firstFestival.holiday.khasiName}
                      </div>
                    )}
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${getCategoryStyle(
                    firstFestival.holiday.type
                  )}`}
                >
                  {formatCategoryLabel(firstFestival.holiday.type)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[#0e2a3a]">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {firstFestival.holiday.day} {ENG_MONTHS[firstFestival.holiday.month]}{' '}
                    {firstFestival.year} ({KHASI_MONTHS[firstFestival.holiday.month]})
                  </span>
                </span>
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-1 text-amber-900 bg-amber-100 border border-[#f1c40f] px-2 py-0.5 rounded-full text-[11px]">
                  <MapPin className="w-3 h-3" />
                  <span>{firstFestival.iewLabel}</span>
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {firstFestival.holiday.description}
              </p>

              {(firstFestival.holiday.wishKhasi || firstFestival.holiday.wishEnglish) && (
                <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-1">
                  {firstFestival.holiday.wishKhasi && (
                    <div className="text-xs font-bold text-amber-900 italic">
                      “{firstFestival.holiday.wishKhasi}”
                    </div>
                  )}
                  {firstFestival.holiday.wishEnglish && (
                    <div className="text-xs text-slate-700">
                      {firstFestival.holiday.wishEnglish}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onSelectDate(
                      firstFestival.year,
                      firstFestival.holiday.month,
                      firstFestival.holiday.day
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0e2a3a] hover:bg-slate-800 text-[#f1c40f] text-xs font-black transition cursor-pointer shadow-xs"
                >
                  <span>View on Calendar</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Following Upcoming Festivals Queue */}
          {followingFestivals.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                  Coming Next ({followingFestivals.length})
                </h4>
                <span className="text-[11px] text-slate-400 font-semibold">
                  Auto-updates every year
                </span>
              </div>

              {followingFestivals.map((entry) => (
                <div
                  key={`${entry.year}-${entry.holiday.id}`}
                  className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-2xs space-y-2 hover:border-[#0e2a3a]/40 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#0e2a3a] leading-snug">
                        {entry.holiday.name}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                        {entry.holiday.day} {ENG_MONTHS[entry.holiday.month]} {entry.year} •{' '}
                        {KHASI_MONTHS[entry.holiday.month]} • {entry.iewLabel}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-[#f1c40f] text-[#0e2a3a] text-[10px] font-black shrink-0">
                      {entry.countdownLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {entry.holiday.description}
                  </p>

                  <div className="flex items-center justify-between pt-0.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryStyle(
                        entry.holiday.type
                      )}`}
                    >
                      {formatCategoryLabel(entry.holiday.type)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectDate(entry.year, entry.holiday.month, entry.holiday.day)
                      }
                      className="text-xs font-extrabold text-[#0e2a3a] hover:text-amber-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Jump to date</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  if (asPage) {
    return (
      <div className="bg-white rounded-3xl border-2 border-[#0e2a3a] shadow-lg overflow-hidden">
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center gap-2.5 border-b-2 border-[#f1c40f]">
          <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black tracking-tight">Upcoming Festivals</h2>
            <p className="text-[11px] text-amber-200 font-semibold">
              Based on Cultural &amp; Festivals from the calendar • Auto-rotates every year
            </p>
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-slate-50">{content}</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upcoming-festivals-title"
        className="relative w-full max-w-lg rounded-3xl bg-white border-2 border-[#0e2a3a] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
      >
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#f1c40f] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 id="upcoming-festivals-title" className="text-base font-black tracking-tight">
                Upcoming Festivals
              </h2>
              <p className="text-[11px] text-amber-200 font-semibold">
                Based on Cultural &amp; Festivals • Auto-rotates every year
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close Upcoming Festivals"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto bg-slate-50">{content}</div>
      </div>
    </div>
  );
};

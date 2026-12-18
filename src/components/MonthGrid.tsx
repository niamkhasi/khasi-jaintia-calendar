import React from 'react';
import { getCycleForDate, getCycleIndex, getHolidaysForDate, ENG_MONTHS } from '../data/khasiCalendarData';
import { NameMode, Holiday, DayNote } from '../types/calendar';

interface MonthGridProps {
  year: number;
  month: number;
  nameMode: NameMode;
  highlightMarketIdx: number | null;
  todayPulsing: boolean;
  customHolidays: Holiday[];
  deletedHolidayKeys?: string[];
  getNotesForDate: (dateKey: string) => DayNote[];
  onCurrentDayClick: (y: number, m: number, d: number) => void;
  onTrailingDayClick: (y: number, m: number, d: number, dir: number) => void;
  isRealToday: (y: number, m: number, d: number) => boolean;
  darkMode?: boolean;
  themeGradient?: string | null;
  themeAccentHex?: string;
  selectedDate?: { year: number; month: number; day: number } | null;
}

export const MonthGrid: React.FC<MonthGridProps> = ({
  year,
  month,
  nameMode,
  highlightMarketIdx,
  todayPulsing,
  customHolidays,
  deletedHolidayKeys = [],
  getNotesForDate,
  onCurrentDayClick,
  onTrailingDayClick,
  isRealToday,
  darkMode = false,
  themeGradient = null,
  themeAccentHex = '#0e2a3a',
  selectedDate = null,
}) => {
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const totalDaysInCurrentMonth = lastDayOfMonth.getDate();
  const prevMonthLastDate = new Date(year, month, 0).getDate();
  const startDayOffset = (firstDayOfMonth.getDay() + 6) % 7;

  return (
    <div
      className={`grid grid-cols-7 border-l border-t rounded-b-xl overflow-hidden shadow-xs w-full ${
        darkMode
          ? 'border-slate-700/80 bg-slate-900'
          : 'border-slate-200 bg-white'
      }`}
    >
      {/* Previous Month Lead Days */}
      {Array.from({ length: startDayOffset }).map((_, i) => {
        const prevMonthDay = prevMonthLastDate - (startDayOffset - 1 - i);
        const prevDateMonth = month === 0 ? 11 : month - 1;
        const prevDateYear = month === 0 ? year - 1 : year;
        const cycle = getCycleForDate(prevDateYear, prevDateMonth, prevMonthDay);

        return (
          <div
            key={`prev-${i}`}
            onClick={(e) => {
              e.stopPropagation();
              onTrailingDayClick(prevDateYear, prevDateMonth, prevMonthDay, -1);
            }}
            title={`Click date to switch smoothly to ${ENG_MONTHS[prevDateMonth]}`}
            className={`border-r border-b p-1.5 md:p-2 text-center min-h-[76px] md:min-h-[88px] cursor-pointer active:scale-95 transition-all flex flex-col justify-between group ${
              darkMode
                ? 'border-slate-800 opacity-50 hover:opacity-90 bg-slate-950/70 hover:bg-slate-800/80'
                : 'border-slate-200 opacity-40 hover:opacity-85 bg-slate-50/70 hover:bg-slate-100 active:bg-amber-100/60'
            }`}
          >
            <div
              className={`w-7 h-7 md:w-8 md:h-8 rounded-full border flex items-center justify-center mx-auto text-xs font-semibold tabular-nums group-hover:scale-110 transition ${
                darkMode
                  ? 'border-slate-600 text-slate-300 group-hover:border-slate-400'
                  : 'border-slate-300 text-slate-600 group-hover:border-slate-500'
              }`}
            >
              {prevMonthDay}
            </div>

            <div
              className={`text-[10px] md:text-[11px] font-semibold leading-tight mt-1 ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {nameMode === 'Dual' ? (
                <>
                  <div className={`font-bold truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {cycle.khasi}
                  </div>
                  <span className={`font-normal block text-[9px] md:text-[10px] truncate ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                    {cycle.pnar}
                  </span>
                </>
              ) : nameMode === 'Khasi' ? (
                <span className={`font-bold truncate block ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {cycle.khasi}
                </span>
              ) : (
                <span className={`font-bold truncate block ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {cycle.pnar}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Current Month Days */}
      {Array.from({ length: totalDaysInCurrentMonth }).map((_, i) => {
        const day = i + 1;
        const cycle = getCycleForDate(year, month, day);
        const cycleIdx = getCycleIndex(year, month, day);
        const isTodayDay = isRealToday(year, month, day);
        const isSelectedDay =
          selectedDate !== null &&
          selectedDate.year === year &&
          selectedDate.month === month &&
          selectedDate.day === day;
        const holidays = getHolidaysForDate(year, month, day, customHolidays, deletedHolidayKeys);
        const hasHoliday = holidays.length > 0;
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayNotesList = getNotesForDate(dateKey);
        const dayHasNotes = dayNotesList.length > 0;
        const birthdayNote = dayNotesList.find(n => n.category === 'birthday');
        const anniversaryNote = dayNotesList.find(n => n.category === 'anniversary');
        const isHighlighted = highlightMarketIdx !== null && highlightMarketIdx === cycleIdx;

        // Check if day is Sunday
        const dayOfWeek = (startDayOffset + i) % 7;
        const isSunday = dayOfWeek === 6;

        const useGradientOnCircle = Boolean(themeGradient) && (isTodayDay || isSelectedDay);

        return (
          <div
            key={`cur-${day}`}
            id={isTodayDay ? 'today-calendar-cell' : undefined}
            onClick={(e) => {
              e.stopPropagation();
              onCurrentDayClick(year, month, day);
            }}
            className={`border-r border-b p-1.5 md:p-2 text-center min-h-[76px] md:min-h-[88px] cursor-pointer transition-all duration-200 flex flex-col justify-between relative group ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            } ${
              isTodayDay
                ? `${darkMode ? 'bg-slate-800/95' : 'bg-amber-50/95'} z-10 ${
                    todayPulsing ? 'scale-105 shadow-xl animate-bounce z-20' : 'shadow-xs'
                  }`
                : isSelectedDay && themeGradient
                ? `${darkMode ? 'bg-slate-800/80' : 'bg-slate-100/85'} z-10 shadow-xs`
                : isHighlighted
                ? `${
                    darkMode
                      ? 'bg-amber-950/60 ring-2 ring-inset ring-amber-400'
                      : 'bg-amber-50/90 ring-2 ring-inset ring-[#f1c40f]'
                  } z-10`
                : isSunday
                ? darkMode
                  ? 'bg-rose-950/25 hover:bg-slate-800/75'
                  : 'bg-rose-50/20 hover:bg-slate-50'
                : darkMode
                ? 'bg-slate-900 hover:bg-slate-800/80'
                : 'hover:bg-slate-50'
            }`}
          >
            {/* Full 4-sided rectangle mark for Today - ensures all 4 borders (top, bottom, left, right) are completely visible */}
            {isTodayDay && (
              <div
                className={`absolute inset-0 pointer-events-none z-20 ${
                  todayPulsing ? 'border-4 border-[#f1c40f] shadow-lg' : 'border-2'
                }`}
                style={
                  !todayPulsing
                    ? {
                        borderColor: themeGradient
                          ? themeAccentHex
                          : darkMode
                          ? '#f1c40f'
                          : '#0e2a3a',
                      }
                    : undefined
                }
                aria-hidden="true"
              />
            )}

            {/* Top indicator icons */}
            <div className="flex items-center justify-between w-full px-0.5 relative z-10">
              {isTodayDay ? (
                <span className="text-[8px] md:text-[9px] font-black uppercase text-[#0e2a3a] bg-[#f1c40f] px-1.5 py-0.2 rounded-full shadow-xs">
                  TODAY
                </span>
              ) : birthdayNote ? (
                <span className="text-[11px] leading-none" title={`Birthday: ${birthdayNote.text} (Private on this phone)`}>🎂</span>
              ) : anniversaryNote ? (
                <span className="text-[11px] leading-none" title={`Anniversary: ${anniversaryNote.text} (Private on this phone)`}>🎉</span>
              ) : dayHasNotes ? (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Private mark on this phone" />
              ) : (
                <span className="w-1.5 h-1.5" />
              )}

              {hasHoliday && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title={`Holiday: ${holidays[0].name}`} />
              )}
            </div>

            {/* Day circle */}
            <div
              className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center mx-auto text-xs md:text-sm font-bold tabular-nums transition ${
                useGradientOnCircle
                  ? 'text-white border-2 border-white/85 shadow-md'
                  : isTodayDay
                  ? 'bg-[#0e2a3a] text-[#f1c40f] border-2 border-[#f1c40f] shadow-md'
                  : isSelectedDay
                  ? darkMode
                    ? 'bg-slate-700 text-[#f1c40f] border-2 border-[#f1c40f] shadow-sm'
                    : 'bg-[#0e2a3a] text-white border-2 border-[#f1c40f] shadow-sm'
                  : isSunday
                  ? darkMode
                    ? 'border border-rose-500/70 text-rose-300 bg-rose-950/50'
                    : 'border border-rose-400 text-rose-700 bg-rose-50/50'
                  : darkMode
                  ? 'border border-teal-500/70 text-slate-100 group-hover:scale-105'
                  : 'border border-[#0fb9a0] text-slate-800 group-hover:scale-105'
              }`}
              style={
                useGradientOnCircle && themeGradient
                  ? {
                      background: themeGradient,
                      textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
                    }
                  : undefined
              }
            >
              {day}
            </div>

            {/* Market Day Name Display */}
            <div className="text-[10px] md:text-[11px] mt-1 font-bold leading-tight">
              {nameMode === 'Dual' ? (
                <>
                  <div
                    className={`truncate ${
                      darkMode
                        ? isTodayDay
                          ? 'text-amber-300 font-black'
                          : isHighlighted
                          ? 'text-amber-200 font-black'
                          : 'text-slate-100'
                        : isTodayDay
                        ? 'text-[#0e2a3a] font-black'
                        : isHighlighted
                        ? 'text-amber-950 font-black'
                        : 'text-[#0e2a3a]'
                    }`}
                  >
                    {cycle.khasi}
                  </div>
                  <span
                    className={`font-normal block text-[9px] md:text-[10px] truncate ${
                      darkMode
                        ? isTodayDay
                          ? 'text-teal-300 font-bold'
                          : 'text-slate-400'
                        : isTodayDay
                        ? 'text-teal-900 font-bold'
                        : 'text-slate-500'
                    }`}
                  >
                    {cycle.pnar}
                  </span>
                </>
              ) : nameMode === 'Khasi' ? (
                <div
                  className={`truncate ${
                    darkMode
                      ? isTodayDay
                        ? 'text-amber-300 font-black'
                        : isHighlighted
                        ? 'text-amber-200 font-black'
                        : 'text-slate-100'
                      : isTodayDay
                      ? 'text-[#0e2a3a] font-black'
                      : isHighlighted
                      ? 'text-amber-950 font-black'
                      : 'text-[#0e2a3a]'
                  }`}
                >
                  {cycle.khasi}
                </div>
              ) : (
                <div
                  className={`truncate ${
                    darkMode
                      ? isTodayDay
                        ? 'text-teal-300 font-black'
                        : isHighlighted
                        ? 'text-amber-200 font-black'
                        : 'text-teal-300'
                      : isTodayDay
                      ? 'text-teal-900 font-black'
                      : isHighlighted
                      ? 'text-amber-950 font-black'
                      : 'text-teal-900'
                  }`}
                >
                  {cycle.pnar}
                </div>
              )}
            </div>

            {/* Holiday & Private Holiday title tags */}
            {hasHoliday && (
              <div className="mt-0.5 space-y-0.5">
                {holidays.slice(0, 2).map((hol) => (
                  <div
                    key={hol.id}
                    className={`text-[8px] md:text-[9px] font-bold truncate px-1 rounded flex items-center justify-center ${
                      darkMode
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                        : 'bg-amber-100/90 text-amber-800'
                    }`}
                    title={`Holiday: ${hol.name}`}
                  >
                    <span className="truncate">{hol.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Next Month Trailing Days */}
      {(() => {
        const currentTotalCells = startDayOffset + totalDaysInCurrentMonth;
        const remainingCells = (7 - (currentTotalCells % 7)) % 7;
        const nextMonth = month === 11 ? 0 : month + 1;
        const nextYear = month === 11 ? year + 1 : year;

        return Array.from({ length: remainingCells }).map((_, i) => {
          const nextDay = i + 1;
          const cycle = getCycleForDate(nextYear, nextMonth, nextDay);

          return (
            <div
              key={`next-${i}`}
              onClick={(e) => {
                e.stopPropagation();
                onTrailingDayClick(nextYear, nextMonth, nextDay, 1);
              }}
              title={`Click date to switch smoothly to ${ENG_MONTHS[nextMonth]}`}
              className={`border-r border-b p-1.5 md:p-2 text-center min-h-[76px] md:min-h-[88px] cursor-pointer active:scale-95 transition-all flex flex-col justify-between group ${
                darkMode
                  ? 'border-slate-800 opacity-50 hover:opacity-90 bg-slate-950/70 hover:bg-slate-800/80'
                  : 'border-slate-200 opacity-40 hover:opacity-85 bg-slate-50/70 hover:bg-slate-100 active:bg-amber-100/60'
              }`}
            >
              <div
                className={`w-7 h-7 md:w-8 md:h-8 rounded-full border flex items-center justify-center mx-auto text-xs font-semibold tabular-nums group-hover:scale-110 transition ${
                  darkMode
                    ? 'border-slate-600 text-slate-300 group-hover:border-slate-400'
                    : 'border-slate-300 text-slate-600 group-hover:border-slate-500'
                }`}
              >
                {nextDay}
              </div>

              <div
                className={`text-[10px] md:text-[11px] font-semibold leading-tight mt-1 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {nameMode === 'Dual' ? (
                  <>
                    <div className={`font-bold truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                      {cycle.khasi}
                    </div>
                    <span className={`font-normal block text-[9px] md:text-[10px] truncate ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                      {cycle.pnar}
                    </span>
                  </>
                ) : nameMode === 'Khasi' ? (
                  <span className={`font-bold truncate block ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {cycle.khasi}
                  </span>
                ) : (
                  <span className={`font-bold truncate block ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {cycle.pnar}
                  </span>
                )}
              </div>
            </div>
          );
        });
      })()}
    </div>
  );
};

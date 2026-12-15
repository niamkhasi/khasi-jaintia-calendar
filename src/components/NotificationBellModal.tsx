import React from 'react';
import { Bell, CalendarClock, CalendarDays, Megaphone, Sparkles, X } from 'lucide-react';
import { BellNotificationItem, BellNotificationSource } from '../services/notificationService';

interface NotificationBellModalProps {
  onClose: () => void;
  notifications: BellNotificationItem[];
}

function getSourceStyle(source: BellNotificationSource) {
  switch (source) {
    case 'festival':
      return {
        badge: 'bg-amber-100 text-amber-900 border-amber-300',
        border: 'border-amber-200 bg-amber-50/40',
        icon: <Sparkles className="w-4 h-4 text-amber-600" />,
      };
    case 'holiday':
      return {
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        border: 'border-emerald-200 bg-emerald-50/40',
        icon: <CalendarDays className="w-4 h-4 text-emerald-600" />,
      };
    case 'upcoming':
      return {
        badge: 'bg-sky-100 text-sky-900 border-sky-300',
        border: 'border-sky-200 bg-sky-50/40',
        icon: <CalendarClock className="w-4 h-4 text-sky-600" />,
      };
    case 'custom':
    default:
      return {
        badge: 'bg-[#0e2a3a] text-[#f1c40f] border-[#0e2a3a]',
        border: 'border-slate-200 bg-white',
        icon: <Megaphone className="w-4 h-4 text-[#0e2a3a]" />,
      };
  }
}

export const NotificationBellModal: React.FC<NotificationBellModalProps> = ({
  onClose,
  notifications,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bell-notifications-title"
        className="relative w-full max-w-md rounded-3xl bg-white border-2 border-[#0e2a3a] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#f1c40f]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 id="bell-notifications-title" className="text-base font-black tracking-tight">
                Notifications
              </h2>
              <p className="text-[11px] text-amber-200 font-semibold">
                Calendar festivals, holidays & announcements
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close Notifications"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feed */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 bg-slate-50">
          {notifications.length === 0 ? (
            <div className="py-12 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                <Bell className="w-6 h-6" />
              </div>
              <div className="text-sm font-black text-slate-800">No notifications yet</div>
              <p className="text-xs text-slate-500 mt-1">
                Announcements, festival alerts, and holiday updates will appear here.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const style = getSourceStyle(item.source);
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 shadow-2xs transition ${style.border}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${style.badge}`}
                    >
                      {style.icon}
                      <span>{item.badgeLabel}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {item.dateLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap break-words">
                    {item.message}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { Bell, Send, Trash2, X, Sparkles, CalendarDays, CalendarClock, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  AdminNotificationItem,
  AutoNotificationSettings,
  BellNotificationItem,
  computeAutoNotifications,
  deleteCustomNotification,
  saveAutoNotificationSettings,
  sendCustomNotification,
} from '../services/notificationService';
import { Holiday } from '../types/calendar';

interface AdminNotificationModalProps {
  onClose: () => void;
  customNotifications: AdminNotificationItem[];
  autoSettings: AutoNotificationSettings;
  customHolidays: Holiday[];
  deletedHolidayKeys: string[];
}

export const AdminNotificationModal: React.FC<AdminNotificationModalProps> = ({
  onClose,
  customNotifications,
  autoSettings,
  customHolidays,
  deletedHolidayKeys,
}) => {
  const [activeTab, setActiveTab] = useState<'custom' | 'auto'>('custom');
  const [titleInput, setTitleInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [localAuto, setLocalAuto] = useState<AutoNotificationSettings>(autoSettings);
  const isSubmittingRef = useRef(false);

  const handleSendCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || sending) return;

    const trimmed = messageInput.trim();
    if (!trimmed) {
      setFeedback({ type: 'error', text: 'Please type a notification message to send.' });
      return;
    }

    isSubmittingRef.current = true;
    setSending(true);
    setFeedback(null);
    try {
      await sendCustomNotification(trimmed, titleInput.trim() || undefined);
      setTitleInput('');
      setMessageInput('');
      setFeedback({ type: 'success', text: 'Notification sent! All users can now view it in the Bell icon.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send notification. Please check your connection.',
      });
    } finally {
      isSubmittingRef.current = false;
      setSending(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      await deleteCustomNotification(id);
      setFeedback({ type: 'success', text: 'Notification removed.' });
    } catch {
      setFeedback({ type: 'error', text: 'Failed to remove notification.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleAuto = async (key: keyof AutoNotificationSettings) => {
    const next: AutoNotificationSettings = {
      ...localAuto,
      [key]: !localAuto[key],
    };
    setLocalAuto(next);
    setSavingAuto(true);
    setFeedback(null);
    try {
      await saveAutoNotificationSettings(next);
      setFeedback({
        type: 'success',
        text: 'Auto notification setting saved! Live updates apply to all users in the Bell icon.',
      });
    } catch {
      setLocalAuto(localAuto);
      setFeedback({ type: 'error', text: 'Could not save auto notification setting.' });
    } finally {
      setSavingAuto(false);
    }
  };

  const previewAutoItems: BellNotificationItem[] = computeAutoNotifications(
    localAuto,
    customHolidays,
    deletedHolidayKeys
  );

  const autoRows: Array<{
    key: keyof AutoNotificationSettings;
    label: string;
    description: string;
    icon: React.ReactNode;
    activeColor: string;
    previewCount: number;
  }> = [
    {
      key: 'festivalEnabled',
      label: '1. Festival Notification',
      description: 'Automatically sends today’s cultural festivals from the calendar festivals list to the Bell icon.',
      icon: <Sparkles className="w-4 h-4 text-amber-600" />,
      activeColor: 'bg-amber-500',
      previewCount: computeAutoNotifications(
        { festivalEnabled: true, holidaysEnabled: false, upcomingFestivalEnabled: false },
        customHolidays,
        deletedHolidayKeys
      ).length,
    },
    {
      key: 'holidaysEnabled',
      label: '2. Holidays Notification',
      description: 'Automatically sends today’s Meghalaya & custom holidays from the calendar holidays list to the Bell icon.',
      icon: <CalendarDays className="w-4 h-4 text-emerald-600" />,
      activeColor: 'bg-emerald-600',
      previewCount: computeAutoNotifications(
        { festivalEnabled: false, holidaysEnabled: true, upcomingFestivalEnabled: false },
        customHolidays,
        deletedHolidayKeys
      ).length,
    },
    {
      key: 'upcomingFestival',
      label: '3. Upcoming Festival',
      description: 'Automatically notifies upcoming festivals & holidays in the next 7 days from the calendar list.',
      icon: <CalendarClock className="w-4 h-4 text-sky-600" />,
      activeColor: 'bg-sky-600',
      previewCount: computeAutoNotifications(
        { festivalEnabled: false, holidaysEnabled: false, upcomingFestivalEnabled: true },
        customHolidays,
        deletedHolidayKeys
      ).length,
    } as never,
  ];

  // Ensure exact property key name matches AutoNotificationSettings
  autoRows[2].key = 'upcomingFestivalEnabled';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-notification-modal-title"
        className="relative w-full max-w-lg rounded-3xl bg-white border-2 border-[#0e2a3a] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#f1c40f]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 id="admin-notification-modal-title" className="text-base font-black tracking-tight">
                Admin Notification Center
              </h2>
              <p className="text-[11px] text-amber-200 font-semibold">
                All sent & auto notifications go straight to the user Bell icon
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close Notification Center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two Main Options: Custom | Auto */}
        <div className="grid grid-cols-2 gap-2 p-3 bg-slate-100 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setActiveTab('custom');
              setFeedback(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'custom'
                ? 'bg-[#0e2a3a] text-[#f1c40f] shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Custom</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('auto');
              setFeedback(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'auto'
                ? 'bg-[#0e2a3a] text-[#f1c40f] shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {activeTab === 'custom' ? (
            <div className="space-y-4">
              <form onSubmit={handleSendCustom} className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Title (optional)
                  </label>
                  <input
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Festival Update or Special Notice"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e2a3a]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Type Notification Message
                  </label>
                  <textarea
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    maxLength={500}
                    rows={4}
                    placeholder="Write your announcement or festival message for all users..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e2a3a] resize-none"
                  />
                  <div className="text-[11px] text-slate-500 text-right mt-1">
                    {messageInput.length}/500
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={sending || !messageInput.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-linear-to-r from-[#0e2a3a] to-[#164159] hover:from-[#164159] hover:to-[#0e2a3a] disabled:opacity-50 text-[#f1c40f] font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>

              {/* Previously Sent Custom Notifications */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
                  Sent Notifications ({customNotifications.length})
                </h3>
                {customNotifications.length === 0 ? (
                  <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4 text-center">
                    No custom notifications sent yet.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {customNotifications.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          {item.title && (
                            <div className="text-xs font-black text-[#0e2a3a] truncate">
                              {item.title}
                            </div>
                          )}
                          <p className="text-xs text-slate-700 mt-0.5 whitespace-pre-wrap break-words">
                            {item.message}
                          </p>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Just now'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(item.id)}
                          disabled={deletingId === item.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                          title="Delete notification"
                          aria-label="Delete notification"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Turn ON any option below to automatically generate notifications inside the user Bell icon directly from the calendar&apos;s holidays and festivals list.
              </div>

              {autoRows.map((row) => {
                const isOn = localAuto[row.key];
                return (
                  <div
                    key={row.key}
                    className={`rounded-2xl border p-4 transition ${
                      isOn
                        ? 'border-[#0e2a3a] bg-slate-50 shadow-xs'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                          {row.icon}
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900">
                            {row.label}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {row.description}
                          </p>
                          <div className="mt-1.5 text-[11px] font-bold text-slate-500">
                            Calendar matches right now: {row.previewCount}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOn}
                        disabled={savingAuto}
                        onClick={() => handleToggleAuto(row.key)}
                        className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer ${
                          isOn ? row.activeColor : 'bg-slate-300'
                        }`}
                        title={`Toggle ${row.label}`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            isOn ? 'translate-x-7' : 'translate-x-0'
                          }`}
                        />
                        <span
                          className={`sr-only`}
                        >
                          {isOn ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-end">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isOn
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isOn ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {previewAutoItems.length > 0 && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 font-semibold">
                  Active auto notifications currently visible in Bell icon: {previewAutoItems.length}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

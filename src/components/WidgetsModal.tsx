import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, LayoutGrid, Lock, Plus, Smartphone, X } from 'lucide-react';
import {
  BELOW_ANDROID_12_INSTRUCTION,
  REMOVE_WIDGET_INSTRUCTION,
  WIDGET_CARD_LIST,
  WidgetKind,
  WidgetLivePreviewData,
  detectAndroidEnvironment,
  getWidgetLiveData,
  requestPinAndroidWidget,
} from '../services/widgetService';

interface WidgetsModalProps {
  onClose: () => void;
  isPageMode?: boolean;
  isAdmin?: boolean;
}

const WidgetLiveCardPreview: React.FC<{
  widgetId: WidgetKind;
  data: WidgetLivePreviewData;
}> = ({ widgetId, data }) => {
  if (widgetId === 'widget1') {
    // WIDGET 1 - MEDIUM (3x2): Date on top, Day in middle (center, big), Iew at bottom
    return (
      <div className="w-full rounded-2xl bg-white border-2 border-slate-200 shadow-sm p-3.5 flex flex-col items-center justify-between min-h-[126px] text-center">
        <div className="w-full flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
          <span className="w-2 h-2 rounded-full bg-[#f1c40f] shrink-0" />
          <span className="text-[11px] font-bold text-[#0e2a3a] tracking-wide truncate">
            {data.englishFullDate}
          </span>
          <span className="w-2 h-2 rounded-full bg-[#0e2a3a] shrink-0" />
        </div>

        <div className="py-1.5">
          <div className="text-xl sm:text-2xl font-black text-[#0e2a3a] tracking-tight leading-none font-display">
            {data.dayName}
          </div>
        </div>

        <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-amber-100 border border-[#f1c40f] text-[#0e2a3a] text-[11px] font-extrabold tracking-wide max-w-full truncate">
          {data.iewText}
        </div>
      </div>
    );
  }

  if (widgetId === 'widget2') {
    // WIDGET 2 - MEDIUM (2x1): Single row, Date left ("17 Dec / Noh 2026"), Iew right ("Pomtiah / Pyngkat")
    return (
      <div className="w-full rounded-2xl bg-white border-2 border-slate-200 shadow-sm px-3.5 py-3 flex items-center justify-between gap-2 min-h-[64px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-7 rounded-full bg-[#f1c40f] shrink-0" />
          <span className="text-xs font-extrabold text-[#0e2a3a] truncate">
            {data.shortDualDate}
          </span>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-[#f1c40f] text-[#0e2a3a] text-[11px] font-extrabold shrink-0">
          {data.iewText}
        </span>
      </div>
    );
  }

  // WIDGET 3 - MEDIUM (2x1): Compact, Date top ("17 Nohprah 2026"), Iew bottom ("Pomtiah / Pyngkat")
  return (
    <div className="w-full rounded-2xl bg-white border-2 border-slate-200 shadow-sm px-3.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[68px] text-center">
      <div className="text-xs font-extrabold text-[#0e2a3a] tracking-wide truncate max-w-full">
        {data.khasiFullDate}
      </div>
      <div className="px-3 py-0.5 rounded-full bg-amber-100 border border-[#f1c40f] text-[#0e2a3a] text-[11px] font-extrabold truncate max-w-full">
        {data.iewText}
      </div>
    </div>
  );
};

export const WidgetsContent: React.FC = () => {
  const [selectedWidget, setSelectedWidget] = useState<WidgetKind>('widget1');
  const [liveDate, setLiveDate] = useState<Date>(() => new Date());
  const [belowAndroid12, setBelowAndroid12] = useState<boolean>(false);
  const [pinFeedback, setPinFeedback] = useState<{
    type: 'info' | 'warning';
    text: string;
  } | null>(null);
  const [isPinning, setIsPinning] = useState<boolean>(false);

  // Auto-refresh live preview at midnight if kept open & detect Android < 12 or fallback param
  useEffect(() => {
    let active = true;

    detectAndroidEnvironment().then((env) => {
      if (!active) return;
      if (env.isAndroid && env.majorVersion !== null && env.majorVersion < 12) {
        setBelowAndroid12(true);
      }
    });

    const params = new URLSearchParams(window.location.search);
    const fallbackWidget = params.get('widget_pin_fallback');
    if (fallbackWidget) {
      setPinFeedback({
        type: 'info',
        text: `To pin from browser or older Android: ${BELOW_ANDROID_12_INSTRUCTION}`,
      });
    }

    // Schedule midnight tick so preview updates automatically at 00:00
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2
    );
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = setTimeout(() => {
      if (active) setLiveDate(new Date());
    }, msUntilMidnight);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [liveDate]);

  const liveData = getWidgetLiveData(liveDate);

  const handleAddWidgetClick = async () => {
    setIsPinning(true);
    setPinFeedback(null);
    try {
      const result = await requestPinAndroidWidget(selectedWidget);
      if (result.status === 'below_android_12') {
        setBelowAndroid12(true);
        setPinFeedback({ type: 'warning', text: result.message });
      } else {
        setPinFeedback({ type: 'info', text: result.message });
      }
    } finally {
      setIsPinning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#0e2a3a]">
          Tap a widget card to select, then press Add Widget
        </span>
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px] shrink-0">
          Live Preview
        </span>
      </div>

      {/* 3 Widget Cards with Live Preview */}
      <div className="space-y-3">
        {WIDGET_CARD_LIST.map((card) => {
          const isSelected = selectedWidget === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setSelectedWidget(card.id);
                setPinFeedback(null);
              }}
              className={`w-full text-left rounded-2xl border-2 p-3.5 transition cursor-pointer ${
                isSelected
                  ? 'border-[#0e2a3a] bg-amber-50/70 ring-2 ring-[#f1c40f] shadow-md'
                  : 'border-slate-200 bg-white hover:border-slate-300 shadow-2xs'
              }`}
              aria-pressed={isSelected}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#0e2a3a] uppercase tracking-wide">
                    {card.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                    {card.sizeLabel}
                  </span>
                </div>
                {isSelected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0e2a3a] text-[#f1c40f] text-[10px] font-black">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Selected</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-400">
                    Tap to select
                  </span>
                )}
              </div>

              <WidgetLiveCardPreview widgetId={card.id} data={liveData} />

              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>{card.layoutHint}</span>
                <span className="text-[10px] text-slate-400">Auto-updates 00:00</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Android < 12 Instruction Banner */}
      {belowAndroid12 && (
        <div className="rounded-2xl bg-amber-50 border-2 border-[#f1c40f] p-3.5 text-xs text-slate-900 flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-[#0e2a3a] shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-[#0e2a3a]">Android below version 12 detected</div>
            <p className="font-semibold text-slate-700 mt-0.5">
              {BELOW_ANDROID_12_INSTRUCTION}
            </p>
          </div>
        </div>
      )}

      {/* Pin Feedback */}
      {pinFeedback && !belowAndroid12 && (
        <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-950 font-semibold flex items-start gap-2">
          <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <span>{pinFeedback.text}</span>
        </div>
      )}

      {/* Primary Add Widget Action */}
      <button
        type="button"
        onClick={handleAddWidgetClick}
        disabled={isPinning}
        className="w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 disabled:opacity-60 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
      >
        <Plus className="w-4 h-4 stroke-[3]" />
        <span>{isPinning ? 'Opening System Dialog...' : 'Add Widget'}</span>
      </button>

      {/* Easy Remove Note */}
      <p className="text-center text-[11px] font-semibold text-slate-500 pt-0.5">
        {REMOVE_WIDGET_INSTRUCTION}
      </p>
    </div>
  );
};

const LockedComingSoonView: React.FC = () => (
  <div className="py-10 px-5 text-center bg-white rounded-2xl border-2 border-dashed border-slate-300 space-y-3 shadow-2xs">
    <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border-2 border-[#f1c40f] text-[#0e2a3a] flex items-center justify-center shadow-sm">
      <Lock className="w-8 h-8 text-[#0e2a3a]" />
    </div>
    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0e2a3a] text-[#f1c40f] text-[11px] font-black uppercase tracking-wider">
      <Lock className="w-3 h-3" />
      <span>Coming Soon</span>
    </div>
    <h3 className="text-lg font-black text-[#0e2a3a]">Widgets — Coming Soon</h3>
    <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
      KJ Calendar Home Screen Widgets are currently locked and will be unlocked for all users in an upcoming update.
    </p>
  </div>
);

export const WidgetsModal: React.FC<WidgetsModalProps> = ({
  onClose,
  isPageMode = false,
  isAdmin = false,
}) => {
  const titleText = isAdmin ? 'Add Widget' : 'Widgets';
  const subtitleText = isAdmin
    ? 'Home Screen Widgets • Auto-updates daily at midnight'
    : 'Coming Soon';

  if (isPageMode) {
    return (
      <div className="bg-white rounded-3xl border-2 border-[#0e2a3a] shadow-lg overflow-hidden">
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center gap-2.5 border-b-2 border-[#f1c40f]">
          <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
            {isAdmin ? <LayoutGrid className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="text-base font-black tracking-tight">{titleText}</h2>
            <p className="text-[11px] text-amber-200 font-semibold">{subtitleText}</p>
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-slate-50">
          {isAdmin ? <WidgetsContent /> : <LockedComingSoonView />}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="widgets-modal-title"
        className="relative w-full max-w-lg rounded-3xl bg-white border-2 border-[#0e2a3a] shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-[#0e2a3a] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#f1c40f] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shadow-sm">
              {isAdmin ? <LayoutGrid className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="widgets-modal-title" className="text-base font-black tracking-tight">
                {titleText}
              </h2>
              <p className="text-[11px] text-amber-200 font-semibold">{subtitleText}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close Widgets"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto bg-slate-50">
          {isAdmin ? <WidgetsContent /> : <LockedComingSoonView />}
        </div>
      </div>
    </div>
  );
};

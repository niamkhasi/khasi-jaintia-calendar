import React, { useState, useEffect } from 'react';
import { X, Sparkles, Clock, Loader2, CheckCircle2, Cloud } from 'lucide-react';
import {
  SHOW_FIREWORKS,
  MIN_FIREWORKS_DURATION_SEC,
  MAX_FIREWORKS_DURATION_SEC,
  clampFireworksDuration,
  FireworksSettings,
} from '../services/fireworksService';

interface FireworksSettingsModalProps {
  onClose: () => void;
  initialSettings: FireworksSettings;
  onSave: (next: FireworksSettings) => Promise<void>;
}

export const FireworksSettingsModal: React.FC<FireworksSettingsModalProps> = ({
  onClose,
  initialSettings,
  onSave,
}) => {
  const [draftEnabled, setDraftEnabled] = useState<boolean>(initialSettings.enabled);
  const [draftDuration, setDraftDuration] = useState<number>(() =>
    clampFireworksDuration(initialSettings.durationSeconds)
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftEnabled(initialSettings.enabled);
    setDraftDuration(clampFireworksDuration(initialSettings.durationSeconds));
  }, [initialSettings]);

  const handleSave = async () => {
    if (isSaving) return;
    const clamped = clampFireworksDuration(draftDuration);
    setDraftDuration(clamped);
    setIsSaving(true);
    setErrorMsg(null);
    setSavedSuccess(false);

    try {
      await onSave({
        enabled: draftEnabled,
        durationSeconds: clamped,
      });
      setSavedSuccess(true);
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save fireworks settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200 my-auto flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fireworks-settings-title"
      >
        {/* Header */}
        <div className="bg-[#0e2a3a] text-white p-4 sm:p-5 flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/25 border border-purple-400/40 flex items-center justify-center text-[#f1c40f]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 id="fireworks-settings-title" className="text-base sm:text-lg font-black font-display tracking-tight">
                Festival Fireworks
              </h3>
              <p className="text-[11px] text-slate-300">
                Admin Only • Live Cloud Sync (Website &amp; App)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 bg-slate-50 space-y-4 text-xs text-slate-800">
          {!SHOW_FIREWORKS && (
            <div className="p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-semibold text-[11px]">
              Master code switch <code className="font-mono font-bold">SHOW_FIREWORKS</code> is currently <code className="font-mono font-bold">false</code>.
            </div>
          )}

          {/* ON / OFF Control */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between gap-3">
            <div>
              <div className="font-extrabold text-sm text-slate-900">
                Fireworks Status
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Turn ON during festivals (Christmas / New Year) and OFF after.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={Boolean(SHOW_FIREWORKS && draftEnabled)}
              disabled={!SHOW_FIREWORKS || isSaving}
              onClick={() => setDraftEnabled((prev) => !prev)}
              className={`shrink-0 px-4 py-2 rounded-xl font-black text-xs transition shadow-xs cursor-pointer disabled:opacity-60 ${
                SHOW_FIREWORKS && draftEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-300 hover:bg-slate-400 text-slate-800'
              }`}
            >
              {SHOW_FIREWORKS && draftEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Timer Selector (12 to 60 seconds) */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="fireworks-modal-duration-range"
                className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"
              >
                <Clock className="w-4 h-4 text-purple-600" />
                <span>Stay Timer ({MIN_FIREWORKS_DURATION_SEC}s – {MAX_FIREWORKS_DURATION_SEC}s)</span>
              </label>
              <span className="text-xs font-black text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded-md tabular-nums">
                {draftDuration} sec
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="fireworks-modal-duration-range"
                type="range"
                min={MIN_FIREWORKS_DURATION_SEC}
                max={MAX_FIREWORKS_DURATION_SEC}
                step={1}
                value={draftDuration}
                disabled={!SHOW_FIREWORKS || isSaving}
                onChange={(e) => setDraftDuration(clampFireworksDuration(e.target.value))}
                className="flex-1 accent-purple-600 cursor-pointer"
              />
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="number"
                  min={MIN_FIREWORKS_DURATION_SEC}
                  max={MAX_FIREWORKS_DURATION_SEC}
                  value={draftDuration}
                  disabled={!SHOW_FIREWORKS || isSaving}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (!Number.isNaN(raw)) {
                      setDraftDuration(
                        Math.max(
                          MIN_FIREWORKS_DURATION_SEC,
                          Math.min(MAX_FIREWORKS_DURATION_SEC, Math.round(raw))
                        )
                      );
                    }
                  }}
                  onBlur={() => setDraftDuration((d) => clampFireworksDuration(d))}
                  className="w-16 px-2 py-1.5 text-xs font-extrabold text-center rounded-lg border border-purple-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500 tabular-nums"
                  aria-label="Fireworks stay timer in seconds (12 to 60)"
                />
                <span className="text-[11px] font-bold text-slate-500">s</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-bold text-slate-500 mr-1">Quick set:</span>
              {[12, 20, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!SHOW_FIREWORKS || isSaving}
                  onClick={() => setDraftDuration(sec)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 tabular-nums ${
                    draftDuration === sec
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] flex items-center gap-2">
            <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Saving updates both Chrome browser &amp; installed app users live. Regular users cannot see this menu.
            </span>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
              {errorMsg}
            </div>
          )}

          {savedSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Saved! Fireworks {draftEnabled ? `ON (${draftDuration}s)` : 'OFF'}.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#f1c40f]" />
                <span>Save</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

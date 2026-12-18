import React, { useState } from 'react';
import { X, Settings, Moon, Sun, Palette, Check, ChevronRight, Sparkles } from 'lucide-react';
import { THEME_PRESETS, ThemeId, getThemePreset } from '../services/themeService';

interface SettingsModalProps {
  onClose: () => void;
  darkMode: boolean;
  onSetDarkMode: (enabled: boolean) => void;
  activeThemeId: ThemeId;
  onSetThemeId: (themeId: ThemeId) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  darkMode,
  onSetDarkMode,
  activeThemeId,
  onSetThemeId,
}) => {
  const [showDarkModePopup, setShowDarkModePopup] = useState<boolean>(false);
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId>(activeThemeId);
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);

  const activePreset = getThemePreset(activeThemeId);
  const isCustomActive = activeThemeId !== 'default';

  const handleApplyTheme = (id: ThemeId) => {
    setSelectedThemeId(id);
    onSetThemeId(id);
    const chosen = getThemePreset(id);
    setThemeFeedback(`Theme set to "${chosen.name}"`);
    setTimeout(() => {
      setThemeFeedback(null);
    }, 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div
        className={`relative z-10 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200 ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top Header */}
        <div
          className="text-white p-4 sm:p-5 shrink-0 relative border-b border-white/15"
          style={
            isCustomActive
              ? { background: activePreset.gradient, textShadow: '0 1px 2px rgba(0,0,0,0.22)' }
              : { backgroundColor: '#0e2a3a' }
          }
        >
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/85 hover:text-white hover:bg-white/15 transition cursor-pointer absolute top-3.5 right-3.5"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 pr-9">
            <div className="w-11 h-11 rounded-2xl bg-[#f1c40f] text-slate-950 flex items-center justify-center shrink-0 shadow-md">
              <Settings className="w-6 h-6 stroke-[2.3]" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-lg sm:text-xl font-black font-display tracking-tight text-white"
              >
                Settings
              </h2>
              <p className="text-xs text-white/90 font-medium mt-0.5">
                Saved on this device only
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          className={`p-4 sm:p-5 overflow-y-auto space-y-5 ${
            darkMode ? 'bg-slate-900 text-slate-100' : 'bg-slate-50/70 text-slate-900'
          }`}
        >
          {/* Option 1: Dark Mode (Click opens On / Off Popup) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h3
                className={`text-xs font-extrabold uppercase tracking-wider ${
                  darkMode ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                Display Mode
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setShowDarkModePopup(true)}
              className={`w-full flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition cursor-pointer text-left shadow-xs ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 hover:border-slate-500 text-white'
                  : 'bg-white border-slate-200 hover:border-slate-400 text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    darkMode
                      ? 'bg-indigo-500/20 text-amber-300 border border-indigo-400/30'
                      : 'bg-slate-100 text-slate-800 border border-slate-200'
                  }`}
                >
                  {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 text-amber-500" />}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm sm:text-base">Dark Mode</div>
                  <div className={`text-xs ${darkMode ? 'text-slate-300' : 'text-slate-500'}`}>
                    Tap to turn Dark Mode On or Off
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wide ${
                    darkMode
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {darkMode ? 'On' : 'Off'}
                </span>
                <ChevronRight className={`w-4 h-4 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`} />
              </div>
            </button>
          </section>

          {/* Option 2: Theme Colour (Normal/Default on top + 8 Gradient Themes with Set button) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5">
                <Palette className={`w-4 h-4 ${darkMode ? 'text-amber-300' : 'text-slate-700'}`} />
                <h3
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    darkMode ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  Theme Colour
                </h3>
              </div>
              {themeFeedback && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs">
                  {themeFeedback}
                </span>
              )}
            </div>

            <p className={`text-xs px-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              Choose a colour style below and press <strong>Set</strong> to apply it to the calendar.
            </p>

            <div className="space-y-2.5">
              {THEME_PRESETS.map((preset, index) => {
                const isSelected = selectedThemeId === preset.id;
                const isActive = activeThemeId === preset.id;

                return (
                  <div
                    key={preset.id}
                    onClick={() => setSelectedThemeId(preset.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedThemeId(preset.id);
                      }
                    }}
                    className={`rounded-2xl border p-3 transition cursor-pointer ${
                      isSelected
                        ? darkMode
                          ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/35 shadow-md'
                          : 'bg-white border-slate-900 ring-2 ring-slate-900/15 shadow-md'
                        : darkMode
                        ? 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
                        : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Gradient Swatch + Mini Week Bar Preview */}
                        <div className="w-14 h-11 rounded-xl overflow-hidden border border-black/15 shrink-0 shadow-xs flex flex-col">
                          <div
                            className="flex-1 flex items-center justify-center text-[10px] font-black text-white tracking-wide"
                            style={{
                              background: preset.gradient,
                              textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                            }}
                          >
                            {preset.isDefault ? 'KJ' : index}
                          </div>
                          <div
                            className="h-3 w-full"
                            style={{ background: preset.weekGradientLight }}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`font-extrabold text-sm ${
                                darkMode ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              {preset.isDefault ? preset.name : `${index}. ${preset.name}`}
                            </span>
                            {isActive && (
                              <span
                                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black text-white shadow-2xs"
                                style={{
                                  background: preset.gradient,
                                  textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                                }}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                                Active
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-xs truncate ${
                              darkMode ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {preset.subtitle}
                          </div>
                        </div>
                      </div>

                      {/* Show Set button when chosen (and compact indicator if active) */}
                      {isSelected ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyTheme(preset.id);
                          }}
                          className="px-3.5 py-2 rounded-xl text-xs font-black text-white shadow-sm hover:opacity-95 transition shrink-0 cursor-pointer flex items-center gap-1"
                          style={{
                            background: preset.gradient,
                            textShadow: '0 1px 2px rgba(0,0,0,0.28)',
                          }}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Set</span>
                        </button>
                      ) : (
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg shrink-0 ${
                            darkMode
                              ? 'text-slate-300 bg-slate-700/70'
                              : 'text-slate-600 bg-slate-100'
                          }`}
                        >
                          {isActive ? 'Using' : 'Choose'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div
          className={`p-3.5 sm:p-4 border-t shrink-0 flex justify-end ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
            style={
              isCustomActive
                ? { background: activePreset.gradient, textShadow: '0 1px 2px rgba(0,0,0,0.22)' }
                : { backgroundColor: '#0e2a3a' }
            }
          >
            Done
          </button>
        </div>
      </div>

      {/* Dark Mode On / Off Popup */}
      {showDarkModePopup && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dark-mode-popup-title"
        >
          <div className="fixed inset-0" onClick={() => setShowDarkModePopup(false)} />

          <div
            className={`relative z-10 w-full max-w-xs sm:max-w-sm rounded-3xl p-5 shadow-2xl border animate-in zoom-in-95 duration-150 ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowDarkModePopup(false)}
              className={`p-1.5 rounded-xl transition cursor-pointer absolute top-3.5 right-3.5 ${
                darkMode
                  ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              aria-label="Close Dark Mode Popup"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2 pt-1">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white shadow-md"
                style={
                  isCustomActive
                    ? { background: activePreset.gradient, textShadow: '0 1px 2px rgba(0,0,0,0.22)' }
                    : { backgroundColor: '#0e2a3a' }
                }
              >
                {darkMode ? <Moon className="w-6 h-6 text-[#f1c40f]" /> : <Sun className="w-6 h-6 text-[#f1c40f]" />}
              </div>
              <h3 id="dark-mode-popup-title" className="text-lg font-black font-display">
                Dark Mode
              </h3>
              <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                Dark Mode is currently <strong>{darkMode ? 'ON' : 'OFF'}</strong> on this device. Your gradient theme still works in both modes.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => {
                  onSetDarkMode(false);
                  setShowDarkModePopup(false);
                }}
                className={`py-3 px-3 rounded-2xl font-extrabold text-sm border transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                  !darkMode
                    ? 'bg-amber-50 border-amber-500 text-slate-950 ring-2 ring-amber-400/50 shadow-sm'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Sun className="w-5 h-5 text-amber-500" />
                <span>Off</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSetDarkMode(true);
                  setShowDarkModePopup(false);
                }}
                className={`py-3 px-3 rounded-2xl font-extrabold text-sm border transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                  darkMode
                    ? 'text-white border-amber-400 ring-2 ring-amber-400/50 shadow-sm'
                    : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
                }`}
                style={
                  darkMode
                    ? isCustomActive
                      ? { background: activePreset.gradient, textShadow: '0 1px 2px rgba(0,0,0,0.22)' }
                      : { backgroundColor: '#0e2a3a' }
                    : undefined
                }
              >
                <Moon className={`w-5 h-5 ${darkMode ? 'text-[#f1c40f]' : 'text-indigo-600'}`} />
                <span>On</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

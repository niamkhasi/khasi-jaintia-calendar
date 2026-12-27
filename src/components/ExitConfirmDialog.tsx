import React from 'react';

interface ExitConfirmDialogProps {
  darkMode: boolean;
  hasCustomTheme: boolean;
  gradient: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ExitConfirmDialog: React.FC<ExitConfirmDialogProps> = ({
  darkMode,
  hasCustomTheme,
  gradient,
  onConfirm,
  onCancel,
}) => {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-title"
    >
      <div className="fixed inset-0" onClick={onCancel} />
      <div
        className={`relative z-10 w-full max-w-xs rounded-3xl p-5 shadow-2xl border animate-in zoom-in-95 duration-150 text-center space-y-4 ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <h2
          id="exit-confirm-title"
          className="text-lg font-black font-display tracking-tight"
        >
          Exit app?
        </h2>
        <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
          Do you want to leave Khasi Jaintia Calendar?
        </p>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm text-white shadow-sm hover:opacity-95 transition cursor-pointer"
            style={
              hasCustomTheme
                ? { background: gradient, textShadow: '0 1px 2px rgba(0, 0, 0, 0.25)' }
                : { backgroundColor: '#dc2626' }
            }
          >
            Yes, Exit
          </button>
          <button
            type="button"
            onClick={onCancel}
            className={`py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm border transition cursor-pointer ${
              darkMode
                ? 'bg-slate-800 border-slate-600 text-white hover:bg-slate-700'
                : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
            }`}
          >
            No, Stay
          </button>
        </div>
      </div>
    </div>
  );
};

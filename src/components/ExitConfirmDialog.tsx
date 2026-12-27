import React from 'react';

interface ExitConfirmDialogProps {
  darkMode: boolean;
  onStay: () => void;
}

export const ExitConfirmDialog: React.FC<ExitConfirmDialogProps> = ({
  darkMode,
  onStay,
}) => {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-app-title"
    >
      <div className="fixed inset-0" onClick={onStay} />
      <div
        className={`relative z-10 w-full max-w-xs rounded-3xl p-5 shadow-2xl border animate-in zoom-in-95 duration-150 text-center space-y-4 ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <h2
          id="leave-app-title"
          className="text-lg font-black font-display tracking-tight"
        >
          Leave Khasi Jaintia Calendar?
        </h2>
        <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
          Press back again to leave the app.
        </p>
        <button
          type="button"
          onClick={onStay}
          className={`w-full py-2.5 px-4 rounded-xl font-extrabold text-sm border transition cursor-pointer ${
            darkMode
              ? 'bg-slate-800 border-slate-600 text-white hover:bg-slate-700'
              : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
          }`}
        >
          No, Stay
        </button>
      </div>
    </div>
  );
};

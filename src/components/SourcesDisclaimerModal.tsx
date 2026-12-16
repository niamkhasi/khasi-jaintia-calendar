import React from 'react';
import { X, ShieldAlert, ExternalLink, Info } from 'lucide-react';

interface SourcesDisclaimerModalProps {
  onClose: () => void;
  asPage?: boolean;
}

const SOURCE_LINKS = [
  { label: 'Meghalaya.gov.in', href: 'https://meghalaya.gov.in' },
  { label: 'india.gov.in', href: 'https://www.india.gov.in' },
  { label: 'dopt.gov.in', href: 'https://dopt.gov.in' },
];

export const SourcesDisclaimerModal: React.FC<SourcesDisclaimerModalProps> = ({
  onClose,
  asPage = false,
}) => {
  const cardContent = (
    <div
      className={
        asPage
          ? 'w-full bg-white rounded-2xl shadow-sm overflow-hidden border border-slate-200 flex flex-col'
          : 'w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200 my-auto max-h-[90vh] flex flex-col'
      }
    >
      {/* Header matching app theme */}
      <div className="bg-[#0e2a3a] text-white p-5 sm:p-6 shrink-0 relative border-b border-white/10">
        {!asPage && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer absolute top-4 right-4"
            aria-label="Close Sources & Disclaimer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="text-center px-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#f1c40f] text-slate-950 font-black shadow-md mb-2">
            <Info className="w-6 h-6 stroke-[2.5]" />
          </div>

          <h2
            id="sources-disclaimer-title"
            className="text-xl sm:text-2xl font-black font-display tracking-tight text-white"
          >
            Sources &amp; Disclaimer
          </h2>
          <p className="text-xs text-[#f1c40f] font-semibold mt-1">
            Khasi Jaintia Calendar
          </p>
        </div>
      </div>

      {/* Content */}
      <div
        className={
          asPage
            ? 'p-5 sm:p-7 space-y-4 text-slate-800 text-sm leading-relaxed bg-slate-50/70'
            : 'p-5 sm:p-6 overflow-y-auto space-y-4 text-slate-800 text-sm leading-relaxed bg-slate-50/70'
        }
      >
        {/* Disclaimer Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 shadow-xs space-y-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
              Disclaimer
            </h3>
          </div>
          <p className="text-slate-900 text-xs sm:text-sm font-semibold leading-relaxed">
            Disclaimer: KJ Calendar is NOT a government app. This app does not represent any government.
          </p>
        </div>

        {/* Sources Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
            Sources
          </h3>
          <p className="text-slate-800 text-xs sm:text-sm font-semibold leading-relaxed">
            Sources: Meghalaya.gov.in, india.gov.in, dopt.gov.in
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {SOURCE_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[#0e2a3a] text-xs font-bold transition"
              >
                <span>{item.label}</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Footer (only in app popup mode) */}
      {!asPage && (
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#0e2a3a] hover:bg-slate-800 text-white font-extrabold text-xs sm:text-sm transition cursor-pointer shadow-md"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );

  if (asPage) return cardContent;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sources-disclaimer-title"
    >
      {cardContent}
    </div>
  );
};

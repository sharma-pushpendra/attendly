import { Calculator, X } from 'lucide-react';
import React from 'react';

interface HowCalculatedModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowCalculatedModal: React.FC<HowCalculatedModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 animate-fade-slide-up max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              How Attendly Calculates This
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              1. Only officially counted classes count
            </p>
            <p>
              Attendance % = (Official Present Units ÷ Official Total Units) × 100.
              You never need to know your semester’s final class count in advance.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              2. Safe classes you can skip
            </p>
            <p>
              If you are above your target (for example, 18 / 22 = 81.8% with a 75% target),
              Attendly checks how many upcoming counted classes you can miss before
              dropping below 75% (here, 2 more classes → 18 / 24 = 75.0%).
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              3. Classes needed to recover
            </p>
            <p>
              If you are below target (for example, 17 / 24 = 70.8%), Attendly calculates
              consecutive counted classes you need to attend to reach 75% (here, 4 classes
              → 21 / 28 = 75.0%).
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              4. Excluded & replacement periods
            </p>
            <p>
              Cancelled classes, “No Official Attendance” sessions, College Events, and
              replacement classes (unless you confirm the replacement subject counted it)
              are saved in history without changing percentages.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-2xl bg-[#1E2A5E] dark:bg-indigo-600 text-white font-semibold text-sm hover:opacity-95 active:scale-[0.99] transition"
        >
          Got it
        </button>
      </div>
    </div>
  );
};

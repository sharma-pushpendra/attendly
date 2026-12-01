import { Check, Info, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { roundPercentage } from '../engine/attendance';
import { useAttendly } from '../state/AttendlyContext';
import type { SubjectStats } from '../types/attendly';

interface OfficialCorrectionModalProps {
  stats: SubjectStats | null;
  onClose: () => void;
}

export const OfficialCorrectionModal: React.FC<OfficialCorrectionModalProps> = ({
  stats,
  onClose,
}) => {
  const { applyOfficialCorrection } = useAttendly();
  const [presentInput, setPresentInput] = useState(() => String(stats?.present ?? 0));
  const [totalInput, setTotalInput] = useState(() => String(stats?.total ?? 0));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Sync form when a different subject's stats are passed in
  const prevSubjectId = React.useRef<string | null>(null);
  useEffect(() => {
    if (!stats) return;
    if (prevSubjectId.current === stats.subject.id) return;
    prevSubjectId.current = stats.subject.id;
    // Schedule state updates after render cycle to avoid cascading-render warning
    const tid = window.setTimeout(() => {
      setPresentInput(String(stats.present));
      setTotalInput(String(stats.total));
      setNote('');
      setError(null);
    }, 0);
    return () => window.clearTimeout(tid);
  }, [stats]);

  if (!stats) return null;

  const pNum = Math.max(0, Math.floor(Number(presentInput) || 0));
  const tNum = Math.max(0, Math.floor(Number(totalInput) || 0));
  const previewPct = pNum <= tNum ? roundPercentage(pNum, tNum) : null;

  const handleSave = () => {
    if (pNum > tNum) {
      setError('Attended classes cannot be greater than total conducted classes.');
      return;
    }
    applyOfficialCorrection(stats.subject.id, pNum, tNum, note);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-xl border border-slate-200 dark:border-slate-800 animate-fade-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              {stats.subject.name}
            </p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Update Official Attendance
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-start gap-2 mb-4">
          <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5" />
          <p className="text-xs text-indigo-950 dark:text-indigo-200">
            Use this whenever your teacher or college portal shows updated attendance
            figures.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Official Classes Attended
            </label>
            <input
              type="number"
              min={0}
              value={presentInput}
              onChange={(e) => {
                setPresentInput(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Official Total Conducted
            </label>
            <input
              type="number"
              min={0}
              value={totalInput}
              onChange={(e) => {
                setTotalInput(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="mb-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Updated Percentage Preview
          </span>
          <span className="font-bold text-sm text-slate-900 dark:text-white">
            {previewPct === null ? '—' : `${previewPct}%`}
          </span>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Reason / Note (Optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Synced with portal register"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400 mb-3">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3 rounded-2xl bg-[#1E2A5E] dark:bg-indigo-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition"
        >
          <Check className="w-4 h-4" />
          Save Official Totals
        </button>
      </div>
    </div>
  );
};

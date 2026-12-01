import React from 'react';
import type { AttendanceHealth } from '../types/attendly';

interface StatusBadgeProps {
  health: AttendanceHealth;
  label?: string;
}

const STYLES: Record<AttendanceHealth, string> = {
  safe: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  warning:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  critical:
    'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
  unstarted:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const DEFAULT_LABELS: Record<AttendanceHealth, string> = {
  safe: 'Safe',
  warning: 'Close to limit',
  critical: 'Below target',
  unstarted: 'Not started',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ health, label }) => {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STYLES[health]}`}
    >
      {label ?? DEFAULT_LABELS[health]}
    </span>
  );
};

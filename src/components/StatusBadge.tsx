import React from 'react';
import type { AttendanceHealth } from '../types/attendly';

interface StatusBadgeProps {
  health: AttendanceHealth;
  label?: string;
}

// Soft campus-friendly status tones (no harsh stock-market red/green)
const STYLES: Record<AttendanceHealth, string> = {
  safe: 'bg-teal-50/90 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  warning: 'bg-amber-50/90 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  critical: 'bg-orange-50/90 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  unstarted: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800/80 dark:text-slate-300',
};

const DOTS: Record<AttendanceHealth, string> = {
  safe: 'bg-teal-500',
  warning: 'bg-amber-500',
  critical: 'bg-orange-500',
  unstarted: 'bg-slate-400',
};

const DEFAULT_LABELS: Record<AttendanceHealth, string> = {
  safe: 'On track',
  warning: 'Watch',
  critical: 'Catch up',
  unstarted: 'New',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ health, label }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide shrink-0 ${STYLES[health]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${DOTS[health]}`} />
      {label ?? DEFAULT_LABELS[health]}
    </span>
  );
};

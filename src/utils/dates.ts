import type { DayOfWeek } from '../types/attendly';

export const DAY_NAMES_SHORT: Record<DayOfWeek, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
};

export const DAY_NAMES_FULL: Record<DayOfWeek, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

export const COLLEGE_WEEK_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6];
export const ALL_WEEK_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(isoDate: string, days: number): string {
  const dt = parseLocalDate(isoDate);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function getDayOfWeek(isoDate: string): DayOfWeek {
  return parseLocalDate(isoDate).getDay() as DayOfWeek;
}

export function formatDisplayDate(isoDate: string): string {
  const dt = parseLocalDate(isoDate);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(isoDate: string): string {
  const dt = parseLocalDate(isoDate);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getMonthGridDates(year: number, monthIndex: number): {
  iso: string;
  inMonth: boolean;
  dayNum: number;
}[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Start week on Monday (0=Mon .. 6=Sun)
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);
  const cells: { iso: string; inMonth: boolean; dayNum: number }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart);
    dt.setDate(gridStart.getDate() + i);
    cells.push({
      iso: formatDateISO(dt),
      inMonth: dt.getMonth() === monthIndex,
      dayNum: dt.getDate(),
    });
  }
  return cells;
}

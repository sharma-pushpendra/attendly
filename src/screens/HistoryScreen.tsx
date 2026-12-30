import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Plus,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { TactileButton } from '../components/InteractiveUI';
import type { MarkSheetTarget } from '../components/MarkAttendanceSheet';
import { getScheduledActionGroupsForDate } from '../engine/attendance';
import { useAttendly } from '../state/AttendlyContext';
import type { ClassEventStatus } from '../types/attendly';
import {
  formatDisplayDate,
  formatLongDate,
  formatTime12h,
  getMonthGridDates,
  getTodayISO,
} from '../utils/dates';
import { playSound, triggerHaptic } from '../utils/fx';
import { getSubjectVisual } from '../utils/subjectVisuals';

interface HistoryScreenProps {
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const DOT_COLOR: Record<ClassEventStatus, string> = {
  present: 'bg-teal-500',
  absent: 'bg-orange-400',
  duty_leave: 'bg-sky-500',
  medical_leave: 'bg-rose-400',
  cancelled: 'bg-amber-400',
  no_official: 'bg-slate-400',
  event: 'bg-violet-400',
  replacement: 'bg-blue-400',
};

const BADGE_STYLE: Record<ClassEventStatus, string> = {
  present: 'bg-teal-50/90 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  absent: 'bg-orange-50/90 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  duty_leave: 'bg-sky-50/90 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  medical_leave: 'bg-rose-50/90 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  cancelled: 'bg-amber-50/90 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  no_official: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  event: 'bg-violet-50/90 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  replacement: 'bg-blue-50/90 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
};

const STATUS_TEXT: Record<ClassEventStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  duty_leave: 'Duty Leave',
  medical_leave: 'Medical Leave',
  cancelled: 'Holiday / Cancelled',
  no_official: 'Not Recorded',
  event: 'College Event',
  replacement: 'Substituted',
};

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ onOpenMarkSheet }) => {
  const { data, subjectStatsList } = useAttendly();
  const todayIso = getTodayISO();

  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<'calendar' | 'analytics' | 'timeline'>('calendar');
  const [statusFilter, setStatusFilter] = useState<'all' | ClassEventStatus>('all');

  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );

  const monthCells = useMemo(
    () => getMonthGridDates(calYear, calMonth),
    [calYear, calMonth]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof data.events>();
    for (const ev of data.events) {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return map;
  }, [data.events]);

  const correctionsByDate = useMemo(() => {
    const map = new Map<string, typeof data.corrections>();
    for (const c of data.corrections) {
      const arr = map.get(c.date) ?? [];
      arr.push(c);
      map.set(c.date, arr);
    }
    return map;
  }, [data.corrections]);

  const selectedDateEvents = eventsByDate.get(selectedDate) ?? [];
  const selectedDateCorrections = correctionsByDate.get(selectedDate) ?? [];
  const selectedDateScheduled = useMemo(
    () =>
      getScheduledActionGroupsForDate(
        selectedDate,
        data.subjects,
        data.timetable,
        data.events
      ),
    [selectedDate, data.subjects, data.timetable, data.events]
  );

  const unmarkedForSelectedDate = selectedDateScheduled.filter(
    (g) => !g.existingEvent
  );

  const timelineEvents = useMemo(() => {
    return data.events
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.events, statusFilter]);

  const defaultTarget = data.profile.defaultTargetPercentage || 75;

  // Real-data weekly bars (last 6 calendar weeks)
  const weeklyStats = useMemo(() => {
    const now = new Date();
    const dayIdx = (now.getDay() + 6) % 7; // Mon=0..Sun=6
    const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIdx);
    const weeks: { key: string; label: string; present: number; total: number; pct: number | null }[] = [];

    for (let w = 5; w >= 0; w--) {
      const start = new Date(thisMonday);
      start.setDate(thisMonday.getDate() - w * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startIso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
      const endIso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;

      let present = 0;
      let total = 0;
      for (const ev of data.events) {
        if (!ev.isOfficiallyCounted || ev.affectsOfficialTotals === false) continue;
        if (ev.date >= startIso && ev.date <= endIso) {
          present += ev.officialUnitsPresent;
          total += ev.officialUnitsTotal;
        }
      }
      weeks.push({
        key: startIso,
        label: w === 0 ? 'This wk' : start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        present,
        total,
        pct: total > 0 ? Math.round((present / total) * 100) : null,
      });
    }
    return weeks;
  }, [data.events]);

  // Real-data monthly trend (last 4 months)
  const monthlyStats = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; present: number; total: number; pct: number | null }[] = [];
    for (let m = 3; m >= 0; m--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      let present = 0;
      let total = 0;
      for (const ev of data.events) {
        if (!ev.isOfficiallyCounted || ev.affectsOfficialTotals === false) continue;
        if (ev.date.startsWith(prefix)) {
          present += ev.officialUnitsPresent;
          total += ev.officialUnitsTotal;
        }
      }
      months.push({
        key: prefix,
        label: dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        present,
        total,
        pct: total > 0 ? Math.round((present / total) * 100) : null,
      });
    }
    return months;
  }, [data.events]);

  const hasAnalyticsData = useMemo(
    () =>
      weeklyStats.some((w) => w.total > 0) ||
      monthlyStats.some((m) => m.total > 0) ||
      subjectStatsList.some((s) => s.total > 0),
    [weeklyStats, monthlyStats, subjectStatsList]
  );

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Calendar & Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track daily history, weekly trends, and subject performance
          </p>
        </div>

        <div className="glass-card p-1 rounded-2xl grid grid-cols-3 gap-1">
          {(
            [
              { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
              { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
              { id: 'timeline', label: 'Timeline', icon: <ListFilter className="w-3.5 h-3.5" /> },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playSound('tick');
                  triggerHaptic(8);
                  setViewMode(tab.id);
                }}
                className={`tactile-btn py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'accent-bg shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      {viewMode !== 'analytics' && (
      <div className="glass-card rounded-2xl p-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-teal-500" />
          Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-orange-400" />
          Absent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          Cancelled
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          No Official
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-indigo-500" />
          Event
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          Replacement
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-violet-500 ring-2 ring-violet-200 dark:ring-violet-900" />
          Corrected
        </span>
      </div>
      )}

      {viewMode === 'analytics' ? (
        <div className="space-y-4 animate-fade-slide-up">
          {!hasAnalyticsData ? (
            <section className="glass-card rounded-2xl p-8 text-center space-y-2">
              <BarChart3 className="w-8 h-8 accent-text mx-auto opacity-80" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No attendance trends yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[260px] mx-auto">
                Start marking your classes on Home and weekly charts, monthly trends, and subject insights will appear here automatically.
              </p>
            </section>
          ) : (
            <>
              {/* Weekly Attendance Bar Chart */}
              <section className="glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Weekly Attendance
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Last 6 weeks · Target {defaultTarget}%
                    </p>
                  </div>
                </div>

                <div className="relative pt-4 pb-1">
                  <div
                    className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-cyan-500/45 dark:border-cyan-400/40"
                    style={{ bottom: `${28 + Math.round((defaultTarget / 100) * 104)}px` }}
                  />
                  <div className="grid grid-cols-6 gap-2 items-end h-[132px]">
                    {weeklyStats.map((w) => {
                      const barH = w.pct !== null ? Math.max(8, Math.round((w.pct / 100) * 104)) : 6;
                      const isLow = w.pct !== null && w.pct < defaultTarget;
                      return (
                        <div key={w.key} className="flex flex-col items-center justify-end h-full gap-1">
                          <span className="text-[10px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                            {w.pct !== null ? `${w.pct}%` : '—'}
                          </span>
                          <div className="w-full max-w-[30px] h-[104px] rounded-xl bg-slate-900/6 dark:bg-white/6 flex items-end overflow-hidden p-0.5">
                            <div
                              className="w-full rounded-lg transition-all duration-200"
                              style={{
                                height: `${barH}px`,
                                background:
                                  w.pct === null
                                    ? 'rgba(148,163,184,0.28)'
                                    : isLow
                                      ? 'linear-gradient(180deg, #FB923C 0%, #EA580C 100%)'
                                      : 'linear-gradient(180deg, #22D3EE 0%, #7C3AED 100%)',
                              }}
                            />
                          </div>
                          <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-full">
                            {w.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Monthly Trend Summary */}
              <section className="glass-card rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Monthly Overview
                </h2>
                <div className="space-y-2.5">
                  {monthlyStats.map((m) => {
                    const isLow = m.pct !== null && m.pct < defaultTarget;
                    return (
                      <div key={m.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {m.label}
                          </span>
                          <span className="text-[11px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                            {m.total > 0 ? `${m.pct}% · ${m.present}/${m.total}` : 'No classes'}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${m.pct ?? 0}%`,
                              background: isLow
                                ? 'linear-gradient(90deg, #F97316, #FB923C)'
                                : 'linear-gradient(90deg, #7C3AED, #06B6D4)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Subject-Wise Trends */}
              <section className="glass-card rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Subject-Wise Breakdown
                </h2>
                <div className="space-y-3">
                  {[...subjectStatsList]
                    .sort((a, b) => (a.percentage ?? -1) - (b.percentage ?? -1))
                    .map((item) => {
                      const visual = getSubjectVisual(item.subject);
                      const SubjectIcon = visual.Icon;
                      const isLow = item.health === 'critical';
                      return (
                        <div key={item.subject.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${visual.bgClass} ${visual.textClass}`}
                              >
                                <SubjectIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {item.subject.name}
                              </span>
                            </div>
                            <span
                              className={`text-xs font-extrabold tabular-nums shrink-0 ${
                                isLow
                                  ? 'text-orange-600 dark:text-orange-400'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {item.percentage !== null ? `${item.percentage}%` : '—'}
                              <span className="text-[10px] font-medium text-slate-400 ml-1">
                                ({item.present}/{item.total})
                              </span>
                            </span>
                          </div>
                          <div className="relative h-2 rounded-full bg-slate-900/8 dark:bg-white/10">
                            <div
                              className="h-full rounded-full transition-all duration-200"
                              style={{
                                width: `${Math.min(100, item.percentage ?? 0)}%`,
                                backgroundColor: isLow ? '#F97316' : visual.barHex,
                              }}
                            />
                            <div
                              className="absolute top-[-2px] bottom-[-2px] w-[1.5px] bg-slate-700/70 dark:bg-white/70 rounded-full"
                              style={{ left: `${item.subject.targetPercentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            </>
          )}
        </div>
      ) : viewMode === 'calendar' ? (
        <>
          {/* Month Grid */}
          <section className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => {
                  playSound('tick');
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                className="tactile-btn p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {monthLabel}
              </h2>
              <button
                type="button"
                onClick={() => {
                  playSound('tick');
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                className="tactile-btn p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div key={`${calYear}-${calMonth}`} className="grid grid-cols-7 gap-1 animate-fade-slide-up">
              {monthCells.map((cell) => {
                const dayEvs = eventsByDate.get(cell.iso) ?? [];
                const hasCorrection = (correctionsByDate.get(cell.iso) ?? []).length > 0;
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                const uniqueStatuses = Array.from(
                  new Set(dayEvs.map((e) => e.status))
                ).slice(0, 3);

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      playSound('tick');
                      triggerHaptic(8);
                      setSelectedDate(cell.iso);
                    }}
                    className={`tactile-btn h-11 rounded-xl flex flex-col items-center justify-center transition-all border ${
                      isSelected
                        ? 'accent-bg border-transparent shadow-sm animate-spring-pop'
                        : isToday
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800'
                          : cell.inMonth
                            ? 'bg-transparent text-slate-800 dark:text-slate-200 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                            : 'text-slate-300 dark:text-slate-700 border-transparent'
                    }`}
                  >
                    <span className="text-xs font-bold leading-none tabular-nums">
                      {cell.dayNum}
                    </span>
                    <div className="flex items-center gap-0.5 mt-1 h-1.5">
                      {uniqueStatuses.map((st) => (
                        <span
                          key={st}
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white' : DOT_COLOR[st]
                          }`}
                        />
                      ))}
                      {hasCorrection && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-violet-200' : 'bg-violet-500'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Date Detail */}
          <section
            key={selectedDate}
            className="glass-card rounded-2xl p-4 space-y-3 animate-fade-slide-up"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {formatLongDate(selectedDate)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDateEvents.length} logged record
                  {selectedDateEvents.length === 1 ? '' : 's'}
                </p>
              </div>
              <TactileButton
                type="button"
                sound="pop"
                rippleColor="rgba(99, 102, 241, 0.25)"
                onClick={() =>
                  onOpenMarkSheet({
                    mode: 'ad_hoc',
                    date: selectedDate,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 accent-text text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Record
              </TactileButton>
            </div>

            {selectedDateCorrections.map((c) => {
              const subj = subjectMap.get(c.subjectId);
              return (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-800/60 text-xs"
                >
                  <p className="font-bold text-violet-950 dark:text-violet-200">
                    Official Attendance Corrected · {subj?.name ?? 'Subject'}
                  </p>
                  <p className="text-violet-800 dark:text-violet-300 mt-0.5">
                    Updated {c.previousPresent}/{c.previousTotal} → {c.newPresent}/
                    {c.newTotal}
                    {c.note ? ` · ${c.note}` : ''}
                  </p>
                </div>
              );
            })}

            {selectedDateEvents.length === 0 && unmarkedForSelectedDate.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No records or scheduled timetable classes on this date.
              </p>
            )}

            <div className="space-y-2">
              {selectedDateEvents.map((ev) => {
                const subj = ev.subjectId ? subjectMap.get(ev.subjectId) : undefined;
                const title =
                  ev.status === 'event'
                    ? ev.eventTitle || 'College Event / Activity'
                    : subj?.name ?? 'Class Record';

                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      playSound('pop');
                      onOpenMarkSheet({
                        mode: 'edit_event',
                        date: ev.date,
                        event: ev,
                      });
                    }}
                    className="interactive-card w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {title}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${BADGE_STYLE[ev.status]}`}
                      >
                        {STATUS_TEXT[ev.status]}
                      </span>
                    </div>

                    {ev.status === 'replacement' && ev.replacementInfo && (
                      <p className="text-[11px] text-blue-700 dark:text-blue-300">
                        Taken by {ev.replacementInfo.replacementTeacherName}
                        {ev.replacementInfo.replacementSubjectName
                          ? ` (${ev.replacementInfo.replacementSubjectName})`
                          : ''}
                        {' · '}
                        {ev.replacementInfo.countedForReplacementSubject
                          ? `Counted for ${ev.replacementInfo.replacementSubjectName}`
                          : 'Replacement only (not counted)'}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ev.isOfficiallyCounted
                        ? `Officially counted: +${ev.officialUnitsPresent}/${ev.officialUnitsTotal}`
                        : ev.exclusionReason ?? 'Excluded from percentage calculation'}
                    </p>
                  </button>
                );
              })}
            </div>

            {unmarkedForSelectedDate.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Unmarked Scheduled Classes
                </p>
                {unmarkedForSelectedDate.map((g) => (
                  <button
                    key={g.groupKey}
                    type="button"
                    onClick={() => {
                      playSound('pop');
                      onOpenMarkSheet({
                        mode: 'scheduled_group',
                        date: selectedDate,
                        group: g,
                      });
                    }}
                    className="tactile-btn w-full text-left p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {g.subject.name}
                      </span>
                      <span className="text-slate-400 ml-2">
                        {g.slots.map((s) => formatTime12h(s.startTime)).join(', ')}
                      </span>
                    </div>
                    <span className="font-bold accent-text">
                      Mark
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* Timeline View */
        <section className="space-y-3 animate-fade-slide-up">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                ['all', 'All'],
                ['present', 'Present'],
                ['absent', 'Absent'],
                ['cancelled', 'Cancelled'],
                ['no_official', 'No Official'],
                ['event', 'Events'],
                ['replacement', 'Replacements'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  playSound('tick');
                  setStatusFilter(val);
                }}
                className={`tactile-btn px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border transition ${
                  statusFilter === val
                    ? 'accent-bg border-transparent shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {timelineEvents.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
              No matching records found.
            </div>
          ) : (
            <div className="space-y-2">
              {timelineEvents.map((ev) => {
                const subj = ev.subjectId ? subjectMap.get(ev.subjectId) : undefined;
                const title =
                  ev.status === 'event'
                    ? ev.eventTitle || 'College Event'
                    : subj?.name ?? 'Class Record';
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      playSound('pop');
                      onOpenMarkSheet({
                        mode: 'edit_event',
                        date: ev.date,
                        event: ev,
                      });
                    }}
                    className="interactive-card w-full text-left glass-card rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">
                        {formatDisplayDate(ev.date)}
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {ev.isOfficiallyCounted
                          ? `Counted: +${ev.officialUnitsPresent}/${ev.officialUnitsTotal}`
                          : ev.exclusionReason ?? 'Not counted'}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${BADGE_STYLE[ev.status]}`}
                    >
                      {STATUS_TEXT[ev.status]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

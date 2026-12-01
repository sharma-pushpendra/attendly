import {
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

interface HistoryScreenProps {
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const DOT_COLOR: Record<ClassEventStatus, string> = {
  present: 'bg-emerald-500',
  absent: 'bg-red-500',
  cancelled: 'bg-amber-500',
  no_official: 'bg-slate-400',
  event: 'bg-indigo-500',
  replacement: 'bg-blue-500',
};

const BADGE_STYLE: Record<ClassEventStatus, string> = {
  present: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  absent: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  cancelled: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  no_official: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  event: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  replacement: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
};

const STATUS_TEXT: Record<ClassEventStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  cancelled: 'Cancelled',
  no_official: 'No Official Attendance',
  event: 'Event / Auditorium',
  replacement: 'Replacement',
};

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ onOpenMarkSheet }) => {
  const { data } = useAttendly();
  const todayIso = getTodayISO();

  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<'calendar' | 'timeline'>('calendar');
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

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            History & Calendar
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Inspect past records, exclusions, and official updates
          </p>
        </div>

        <TactileButton
          type="button"
          sound="toggle"
          rippleColor="rgba(99, 102, 241, 0.22)"
          onClick={() =>
            setViewMode((v) => (v === 'calendar' ? 'timeline' : 'calendar'))
          }
          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs"
        >
          {viewMode === 'calendar' ? (
            <>
              <ListFilter className="w-3.5 h-3.5" />
              Timeline
            </>
          ) : (
            <>
              <Calendar className="w-3.5 h-3.5" />
              Calendar
            </>
          )}
        </TactileButton>
      </div>

      {/* Legend */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 p-3 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500" />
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

      {viewMode === 'calendar' ? (
        <>
          {/* Month Grid */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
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
                        ? 'bg-gradient-to-b from-[#1E2A5E] to-indigo-700 dark:from-indigo-500 dark:to-indigo-600 text-white border-transparent shadow-sm animate-spring-pop'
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
            className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3 animate-fade-slide-up"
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
                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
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
                    <span className="font-bold text-indigo-700 dark:text-indigo-300">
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
                    ? 'bg-[#1E2A5E] dark:bg-indigo-600 text-white border-transparent shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {timelineEvents.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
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
                    className="interactive-card w-full text-left rounded-2xl bg-white dark:bg-slate-900 p-3.5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-start justify-between gap-2"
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

import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  AttendanceRing,
  TactileButton,
} from '../components/InteractiveUI';
import type { MarkSheetTarget } from '../components/MarkAttendanceSheet';
import { OfficialCorrectionModal } from '../components/OfficialCorrectionModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAttendly } from '../state/AttendlyContext';
import type { CountingRule, SubjectType } from '../types/attendly';
import {
  DAY_NAMES_SHORT,
  formatDisplayDate,
  formatTime12h,
  getMonthGridDates,
  getTodayISO,
} from '../utils/dates';
import { playSound, triggerSparkleFX } from '../utils/fx';

interface SubjectDetailScreenProps {
  subjectId: string;
  onBack: () => void;
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const RULE_LABELS: Record<CountingRule, string> = {
  per_period: 'Every scheduled period counts separately',
  one_per_day: 'Only 1 attendance unit per day counts',
  manual: 'Decide manually each day',
};

export const SubjectDetailScreen: React.FC<SubjectDetailScreenProps> = ({
  subjectId,
  onBack,
  onOpenMarkSheet,
}) => {
  const { data, subjectStatsList, updateSubject, setActiveTab } = useAttendly();

  const stats = subjectStatsList.find((s) => s.subject.id === subjectId);
  const [showCorrection, setShowCorrection] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [editName, setEditName] = useState(stats?.subject.name ?? '');
  const [editTeacher, setEditTeacher] = useState(stats?.subject.teacherName ?? '');
  const [editCode, setEditCode] = useState(stats?.subject.code ?? '');
  const [editType, setEditType] = useState<SubjectType>(
    stats?.subject.type ?? 'Theory'
  );
  const [editTarget, setEditTarget] = useState(stats?.subject.targetPercentage ?? 75);
  const [editRule, setEditRule] = useState<CountingRule>(
    stats?.subject.countingRule ?? 'per_period'
  );

  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const subjectEvents = useMemo(
    () =>
      data.events
        .filter(
          (e) =>
            e.subjectId === subjectId ||
            (e.status === 'replacement' &&
              e.replacementInfo?.replacementSubjectId === subjectId)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.events, subjectId]
  );

  const subjectCorrections = useMemo(
    () =>
      data.corrections
        .filter((c) => c.subjectId === subjectId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.corrections, subjectId]
  );

  const subjectSlots = useMemo(
    () =>
      data.timetable
        .filter((t) => t.subjectId === subjectId)
        .sort((a, b) =>
          a.dayOfWeek !== b.dayOfWeek
            ? a.dayOfWeek - b.dayOfWeek
            : a.startTime.localeCompare(b.startTime)
        ),
    [data.timetable, subjectId]
  );

  const monthCells = useMemo(
    () => getMonthGridDates(calYear, calMonth),
    [calYear, calMonth]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof subjectEvents>();
    for (const ev of subjectEvents) {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return map;
  }, [subjectEvents]);

  if (!stats) {
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <p className="mt-4 text-sm text-slate-500">Subject not found.</p>
      </div>
    );
  }

  const openEdit = () => {
    playSound('pop');
    setEditName(stats.subject.name);
    setEditTeacher(stats.subject.teacherName);
    setEditCode(stats.subject.code);
    setEditType(stats.subject.type);
    setEditTarget(stats.subject.targetPercentage);
    setEditRule(stats.subject.countingRule);
    setShowEditModal(true);
  };

  const saveEdit = (e: React.MouseEvent) => {
    if (!editName.trim()) return;
    updateSubject(subjectId, {
      name: editName.trim(),
      teacherName: editTeacher.trim(),
      code: editCode.trim(),
      type: editType,
      targetPercentage: Math.min(100, Math.max(1, Number(editTarget) || 75)),
      countingRule: editRule,
    });
    triggerSparkleFX(e, 'Subject Saved ✨');
    setShowEditModal(false);
  };

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const recentTrend = subjectEvents
    .filter((e) => e.isOfficiallyCounted)
    .slice(0, 12)
    .reverse();

  return (
    <div className="space-y-4 pb-8 animate-fade-slide-up">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="tactile-btn inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 dark:text-slate-200 py-1.5 px-2 rounded-xl hover:bg-white dark:hover:bg-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <TactileButton
          type="button"
          sound="pop"
          rippleColor="rgba(99, 102, 241, 0.2)"
          onClick={openEdit}
          className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs"
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit Subject
        </TactileButton>
      </div>

      {/* Main Percentage Card with AttendanceRing */}
      <section className="rounded-[28px] bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                {stats.subject.name}
              </h1>
              <StatusBadge health={stats.health} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {[stats.subject.code, stats.subject.type, stats.subject.teacherName]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <AttendanceRing
            percentage={stats.percentage}
            target={stats.subject.targetPercentage}
            size={80}
            strokeWidth={7}
            variant="card"
            health={stats.health}
          />
        </div>

        {/* Visual progress bar with target marker */}
        <div className="relative h-3 rounded-full bg-slate-100 dark:bg-slate-800 mt-4">
          <div
            className={`h-full rounded-full transition-all duration-500 progress-gloss ${
              stats.health === 'critical'
                ? 'bg-gradient-to-r from-red-500 to-rose-500'
                : stats.health === 'warning'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                  : stats.health === 'safe'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : 'bg-slate-300'
            }`}
            style={{ width: `${Math.min(100, stats.percentage ?? 0)}%` }}
          />
          <div
            className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-slate-900 dark:bg-white rounded-full"
            style={{ left: `${stats.subject.targetPercentage}%` }}
            title={`Target ${stats.subject.targetPercentage}%`}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
          <div>
            <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {stats.present} / {stats.total}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Official Classes
            </p>
          </div>
          <div>
            <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {stats.subject.targetPercentage}%
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Target</p>
          </div>
          <div>
            <p className="text-base font-extrabold text-slate-900 dark:text-white">
              {stats.health === 'critical'
                ? `${stats.recoveryNeededCount} to attend`
                : `${stats.safeMissCount} safe skips`}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {stats.health === 'critical' ? 'Recovery' : 'Buffer'}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 px-3 py-2.5 rounded-xl">
          {stats.actionMessage}
        </p>

        {/* Official Attendance Correction Button */}
        <TactileButton
          type="button"
          shimmer
          sound="pop"
          onClick={() => setShowCorrection(true)}
          className="mt-3 w-full py-3 px-4 rounded-2xl hero-mesh text-white text-sm font-bold shadow-md"
        >
          <RefreshCw className="w-4 h-4" />
          Update Official Attendance
        </TactileButton>
      </section>

      {/* Recent Session Trend + Counting Rule */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Counting Rule
            </span>
          </div>
          <button
            type="button"
            onClick={openEdit}
            className="text-xs font-bold text-indigo-700 dark:text-indigo-300"
          >
            Change
          </button>
        </div>
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          {RULE_LABELS[stats.subject.countingRule]}
        </p>

        {recentTrend.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Recent Counted Sessions (oldest → newest)
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              {recentTrend.map((ev, idx) => (
                <span
                  key={ev.id}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  title={`${formatDisplayDate(ev.date)}: ${ev.officialUnitsPresent > 0 ? 'Present' : 'Absent'}`}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-extrabold transition-transform hover:scale-110 animate-spring-pop ${
                    ev.officialUnitsPresent > 0
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                  }`}
                >
                  {ev.officialUnitsPresent > 0 ? 'P' : 'A'}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Timetable Periods for This Subject */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Scheduled Timetable Slots
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('whoosh');
              onBack();
              setActiveTab('timetable');
            }}
            className="text-xs font-bold text-indigo-700 dark:text-indigo-300"
          >
            Edit Timetable
          </button>
        </div>
        {subjectSlots.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No weekly slots scheduled for this subject yet.
          </p>
        ) : (
          <div className="space-y-1.5">
            {subjectSlots.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
              >
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {DAY_NAMES_SHORT[slot.dayOfWeek]}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                  {slot.roomNumber ? ` · ${slot.roomNumber}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mini Subject Calendar */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {monthLabel}
            </h2>
          </div>
          <div className="flex gap-1">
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
              className="tactile-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              Prev
            </button>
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
              className="tactile-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              Next
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400 mb-1">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {monthCells.map((cell) => {
            const evs = eventsByDate.get(cell.iso) ?? [];
            const dotColor =
              evs.length === 0
                ? ''
                : evs.some((e) => e.status === 'present')
                  ? 'bg-emerald-500'
                  : evs.some((e) => e.status === 'absent')
                    ? 'bg-red-500'
                    : 'bg-amber-500';
            return (
              <div
                key={cell.iso}
                className={`h-8 rounded-lg flex flex-col items-center justify-center text-xs ${
                  cell.inMonth
                    ? 'text-slate-800 dark:text-slate-200'
                    : 'text-slate-300 dark:text-slate-700'
                }`}
              >
                <span className="tabular-nums">{cell.dayNum}</span>
                {dotColor && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
              </div>
            );
          })}
        </div>
      </section>

      {/* Class History & Corrections */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Class History
          </h2>
          <button
            type="button"
            onClick={() => {
              playSound('pop');
              onOpenMarkSheet({
                mode: 'ad_hoc',
                date: getTodayISO(),
                defaultSubjectId: subjectId,
              });
            }}
            className="tactile-btn text-xs font-bold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Past / Extra
          </button>
        </div>

        {subjectCorrections.length > 0 && (
          <div className="space-y-1.5">
            {subjectCorrections.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/60 text-xs"
              >
                <p className="font-semibold text-indigo-950 dark:text-indigo-200">
                  Official Total Corrected: {c.previousPresent}/{c.previousTotal} →{' '}
                  {c.newPresent}/{c.newTotal}
                </p>
                <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5">
                  {formatDisplayDate(c.date)}
                  {c.note ? ` · ${c.note}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}

        {subjectEvents.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No daily records logged for this subject yet.
          </p>
        ) : (
          <div className="space-y-2">
            {subjectEvents.map((ev) => (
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
                className="interactive-card w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-start justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatDisplayDate(ev.date)} ·{' '}
                    <span className="capitalize">{ev.status.replace('_', ' ')}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {ev.isOfficiallyCounted
                      ? `Counted: +${ev.officialUnitsPresent}/${ev.officialUnitsTotal}`
                      : ev.exclusionReason ?? 'Not counted in official percentage'}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  Edit
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <OfficialCorrectionModal
        stats={showCorrection ? stats : null}
        onClose={() => setShowCorrection(false)}
      />

      {/* Edit Subject Modal */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-3.5 border border-slate-200 dark:border-slate-800 animate-sheet-up max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Edit Subject Details
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Subject Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Teacher
                </label>
                <input
                  type="text"
                  value={editTeacher}
                  onChange={(e) => setEditTeacher(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Code
                </label>
                <input
                  type="text"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Type
                </label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as SubjectType)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  <option value="Theory">Theory</option>
                  <option value="Lab">Lab</option>
                  <option value="Tutorial">Tutorial</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Target %
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editTarget}
                  onChange={(e) => setEditTarget(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Attendance Counting Rule
              </label>
              <select
                value={editRule}
                onChange={(e) => setEditRule(e.target.value as CountingRule)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                <option value="per_period">Every scheduled period counts separately</option>
                <option value="one_per_day">Only one attendance unit per day counts</option>
                <option value="manual">Decide manually each day</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <TactileButton
                type="button"
                sound="tap"
                onClick={() => setShowEditModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold"
              >
                Cancel
              </TactileButton>
              <TactileButton
                type="button"
                sound="none"
                shimmer
                onClick={saveEdit}
                className="flex-1 py-2.5 rounded-xl hero-mesh text-white text-sm font-bold"
              >
                Save Changes
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  Clock,
  Edit3,
  Minus,
  Plus,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  AttendanceRing,
  ModernSlider,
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
  per_period: 'Per period',
  one_per_day: 'One per day',
  manual: 'Manual',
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

  // Option 3: Live What-If Bunk / Attend Simulator (-8 to +8)
  const [whatIfDelta, setWhatIfDelta] = useState(0);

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

  // Option 4: Count pending claimable Duty/Medical leaves for this subject
  const claimableLeaves = useMemo(
    () =>
      subjectEvents.filter(
        (e) =>
          (e.status === 'duty_leave' || e.status === 'medical_leave') &&
          !e.isOfficiallyCounted
      ).length,
    [subjectEvents]
  );

  if (!stats) {
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold accent-text"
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
    triggerSparkleFX(e);
    setShowEditModal(false);
  };

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const recentTrend = subjectEvents
    .filter((e) => e.isOfficiallyCounted)
    .slice(0, 10)
    .reverse();

  const barColor =
    stats.health === 'critical'
      ? '#EA580C'
      : stats.health === 'warning'
        ? '#D97706'
        : stats.health === 'safe'
          ? '#0D9488'
          : '#94A3B8';

  // Compute live What-If projection
  const simPresent = stats.present + (whatIfDelta > 0 ? whatIfDelta : 0);
  const simTotal = stats.total + Math.abs(whatIfDelta);
  const simPct = simTotal > 0 ? Math.round((simPresent / simTotal) * 1000) / 10 : null;
  const simSafe = simPct !== null && simPct >= stats.subject.targetPercentage;

  return (
    <div className="space-y-4 pb-8 animate-fade-slide-up">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="tactile-btn inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200 py-1.5 px-2.5 rounded-xl glass-card"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <TactileButton
          type="button"
          sound="pop"
          onClick={openEdit}
          className="px-3 py-1.5 rounded-xl glass-card text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit
        </TactileButton>
      </div>

      {/* Campus-Style Subject Overview Card */}
      <section className="glass-card rounded-[26px] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {stats.subject.name}
              </h1>
              <StatusBadge health={stats.health} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {[stats.subject.code, stats.subject.type, stats.subject.teacherName]
                .filter(Boolean)
                .join(' · ') || RULE_LABELS[stats.subject.countingRule]}
            </p>
          </div>
          <AttendanceRing
            percentage={stats.percentage}
            target={stats.subject.targetPercentage}
            size={76}
            strokeWidth={6.5}
            variant="card"
            health={stats.health}
          />
        </div>

        <div className="relative h-2 rounded-full bg-slate-900/8 dark:bg-white/10 mt-4">
          <div
            className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: `${Math.min(100, stats.percentage ?? 0)}%`,
              backgroundColor: barColor,
            }}
          />
          <div
            className="absolute top-[-3px] bottom-[-3px] w-[1.5px] bg-slate-700/70 dark:bg-white/70 rounded-full"
            style={{ left: `${stats.subject.targetPercentage}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4">
          <div className="rounded-xl bg-slate-900/4 dark:bg-white/6 py-2.5 px-2 text-center">
            <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.present}/{stats.total}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              Attended
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/4 dark:bg-white/6 py-2.5 px-2 text-center">
            <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.subject.targetPercentage}%
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              Goal
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/4 dark:bg-white/6 py-2.5 px-2 text-center">
            <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.health === 'critical'
                ? `+${stats.recoveryNeededCount}`
                : stats.safeMissCount}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {stats.health === 'critical' ? 'To attend' : 'Can skip'}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {stats.actionMessage}
        </p>

        {/* Claimable Duty/Medical Leaves badge */}
        {claimableLeaves > 0 && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
            <Award className="w-3.5 h-3.5" />
            {claimableLeaves} Duty / Medical leave{claimableLeaves === 1 ? '' : 's'} to claim
          </div>
        )}

        {recentTrend.length > 0 && (
          <div className="mt-3.5 pt-3.5 border-t border-slate-900/6 dark:border-white/8 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Recent
            </span>
            <div className="flex items-center gap-1.5">
              {recentTrend.map((ev) => {
                const attended = ev.officialUnitsPresent > 0;
                return (
                  <span
                    key={ev.id}
                    title={`${formatDisplayDate(ev.date)}: ${attended ? 'Present' : 'Absent'}`}
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      attended
                        ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        : 'bg-slate-900/8 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {attended ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Minus className="w-3 h-3" />
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <TactileButton
          type="button"
          sound="pop"
          onClick={() => setShowCorrection(true)}
          className="mt-4 w-full py-2.5 px-4 rounded-xl accent-bg text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync official count
        </TactileButton>
      </section>

      {/* Option 3: Live What-If Bunk / Attend Simulator */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              What-if preview
            </h2>
          </div>
          {whatIfDelta !== 0 && (
            <button
              type="button"
              onClick={() => {
                playSound('tap');
                setWhatIfDelta(0);
              }}
              className="text-[11px] font-semibold accent-text"
            >
              Reset
            </button>
          )}
        </div>

        <ModernSlider
          value={whatIfDelta}
          min={-8}
          max={8}
          step={1}
          onChange={setWhatIfDelta}
        />

        <div className="flex items-center justify-between text-[11px] text-slate-400 -mt-1">
          <span>Skip 8</span>
          <span>Now</span>
          <span>Attend 8</span>
        </div>

        <div className="rounded-xl bg-slate-900/4 dark:bg-white/6 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {whatIfDelta === 0
              ? 'Slide to test skipping or attending'
              : whatIfDelta < 0
                ? `If you skip next ${Math.abs(whatIfDelta)} class${Math.abs(whatIfDelta) === 1 ? '' : 'es'}`
                : `If you attend next ${whatIfDelta} class${whatIfDelta === 1 ? '' : 'es'}`}
          </span>
          <span
            className={`text-sm font-bold tabular-nums shrink-0 ${
              simPct === null
                ? 'text-slate-400'
                : simSafe
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-orange-600 dark:text-orange-400'
            }`}
          >
            {simPct === null ? '—' : `${simPct}%`}
          </span>
        </div>
      </section>

      {/* Weekly Class Schedule */}
      <section className="glass-card rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Class timings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('whoosh');
              onBack();
              setActiveTab('timetable');
            }}
            className="text-xs font-semibold accent-text"
          >
            Edit
          </button>
        </div>
        {subjectSlots.length === 0 ? (
          <p className="text-xs text-slate-500">No weekly slots yet</p>
        ) : (
          <div className="space-y-1.5">
            {subjectSlots.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-slate-900/4 dark:bg-white/6"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">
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

      {/* Clean Subject Calendar */}
      <section className="glass-card rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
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
              className="tactile-btn px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900/6 dark:bg-white/10 text-slate-600 dark:text-slate-300"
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
              className="tactile-btn px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900/6 dark:bg-white/10 text-slate-600 dark:text-slate-300"
            >
              Next
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-medium text-slate-400 mb-1">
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
                  ? 'bg-teal-500'
                  : evs.some((e) => e.status === 'duty_leave' || e.status === 'medical_leave')
                    ? 'bg-sky-500'
                    : evs.some((e) => e.status === 'absent')
                      ? 'bg-orange-400'
                      : 'bg-slate-400';
            return (
              <div
                key={cell.iso}
                className={`h-8 rounded-lg flex flex-col items-center justify-center text-xs ${
                  cell.inMonth
                    ? 'text-slate-800 dark:text-slate-200'
                    : 'text-slate-300 dark:text-slate-600'
                }`}
              >
                <span className="tabular-nums">{cell.dayNum}</span>
                {dotColor && <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${dotColor}`} />}
              </div>
            );
          })}
        </div>
      </section>

      {/* Class Log */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Log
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
            className="tactile-btn text-xs font-semibold accent-text inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {subjectCorrections.length > 0 && (
          <div className="space-y-1.5">
            {subjectCorrections.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl accent-soft-bg text-xs"
              >
                <p className="font-semibold">
                  Synced: {c.previousPresent}/{c.previousTotal} → {c.newPresent}/{c.newTotal}
                </p>
                <p className="text-[11px] opacity-80 mt-0.5">
                  {formatDisplayDate(c.date)}
                  {c.note ? ` · ${c.note}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}

        {subjectEvents.length === 0 ? (
          <p className="text-xs text-slate-500">No entries yet</p>
        ) : (
          <div className="space-y-1.5">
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
                className="interactive-card w-full text-left px-3 py-2.5 rounded-xl bg-slate-900/4 dark:bg-white/6 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {formatDisplayDate(ev.date)} ·{' '}
                    <span className="capitalize">{ev.status.replace('_', ' ')}</span>
                  </p>
                  {ev.note && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{ev.note}</p>
                  )}
                </div>
                <span className="text-[11px] font-semibold accent-text">Edit</span>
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="w-full max-w-md glass-card rounded-t-[28px] sm:rounded-[28px] p-5 space-y-3.5 animate-sheet-up max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto sm:hidden" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Edit subject
            </h3>

            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Subject name"
              className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={editTeacher}
                onChange={(e) => setEditTeacher(e.target.value)}
                placeholder="Teacher"
                className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={editCode}
                onChange={(e) => setEditCode(e.target.value)}
                placeholder="Code"
                className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={editType}
                onChange={(e) => setEditType(e.target.value as SubjectType)}
                className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
              >
                <option value="Theory">Theory</option>
                <option value="Lab">Lab</option>
                <option value="Tutorial">Tutorial</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={editTarget}
                onChange={(e) => setEditTarget(Number(e.target.value))}
                placeholder="Goal %"
                className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={editRule}
              onChange={(e) => setEditRule(e.target.value as CountingRule)}
              className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
            >
              <option value="per_period">Per period</option>
              <option value="one_per_day">One per day</option>
              <option value="manual">Manual</option>
            </select>

            <div className="flex gap-2 pt-1">
              <TactileButton
                type="button"
                sound="tap"
                onClick={() => setShowEditModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-900/8 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Cancel
              </TactileButton>
              <TactileButton
                type="button"
                sound="none"
                onClick={saveEdit}
                className="flex-1 py-2.5 rounded-xl accent-bg text-xs font-semibold"
              >
                Save
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

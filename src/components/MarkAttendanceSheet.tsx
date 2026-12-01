import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Sparkles,
  Split,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAttendly } from '../state/AttendlyContext';
import type {
  ClassEvent,
  ClassEventStatus,
  ScheduledActionGroup,
} from '../types/attendly';
import { formatDisplayDate, formatTime12h } from '../utils/dates';
import {
  playSound,
  triggerAbsentFX,
  triggerHaptic,
  triggerPresentFX,
  triggerSparkleFX,
  triggerTapFX,
} from '../utils/fx';
import { TactileButton } from './InteractiveUI';

export interface MarkSheetTarget {
  mode: 'scheduled_group' | 'edit_event' | 'ad_hoc';
  date: string;
  group?: ScheduledActionGroup;
  event?: ClassEvent;
  defaultSubjectId?: string;
}

interface MarkAttendanceSheetProps {
  target: MarkSheetTarget | null;
  onClose: () => void;
}

const STATUS_ITEMS: {
  status: ClassEventStatus;
  label: string;
  sub: string;
  icon: React.ReactNode;
}[] = [
  {
    status: 'present',
    label: 'Present',
    sub: 'Attended class',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    status: 'absent',
    label: 'Absent',
    sub: 'Missed class',
    icon: <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />,
  },
  {
    status: 'no_official',
    label: 'No Official Attendance',
    sub: 'Class held, not recorded',
    icon: <ClipboardList className="w-4 h-4 text-slate-500" />,
  },
  {
    status: 'cancelled',
    label: 'Cancelled / Teacher Absent',
    sub: 'Does not affect %',
    icon: <Ban className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    status: 'event',
    label: 'College Event / Activity',
    sub: 'Auditorium or event day',
    icon: <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
  },
  {
    status: 'replacement',
    label: 'Replacement / Substitution',
    sub: 'Another teacher took slot',
    icon: <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
  },
];

export const MarkAttendanceSheet: React.FC<MarkAttendanceSheetProps> = ({
  target,
  onClose,
}) => {
  const { data, markAttendance, splitOnePerDayGroup, deleteEvent } = useAttendly();

  const existing = target?.event ?? target?.group?.existingEvent;
  const resolvedSubject =
    target?.group?.subject ??
    data.subjects.find(
      (s) => s.id === (existing?.subjectId ?? target?.defaultSubjectId)
    );

  const initSubjectId =
    (target?.group?.subject ??
      data.subjects.find(
        (s) =>
          s.id ===
          (existing?.subjectId ??
            target?.defaultSubjectId ??
            data.subjects[0]?.id)
      ))?.id ?? '';

  const [subjectId, setSubjectId] = useState<string>(initSubjectId);
  const [status, setStatus] = useState<ClassEventStatus>(
    existing?.status ?? 'present'
  );
  const [manualCounted, setManualCounted] = useState<boolean>(
    existing ? existing.isOfficiallyCounted : true
  );
  const [eventTitle, setEventTitle] = useState<string>(existing?.eventTitle ?? '');
  const [note, setNote] = useState<string>(existing?.note ?? '');

  // Replacement fields
  const [repTeacher, setRepTeacher] = useState<string>(
    existing?.replacementInfo?.replacementTeacherName ?? ''
  );
  const [repSubjectId, setRepSubjectId] = useState<string>(
    existing?.replacementInfo?.replacementSubjectId ?? ''
  );
  const [repCounted, setRepCounted] = useState<boolean>(
    existing?.replacementInfo?.countedForReplacementSubject ?? false
  );
  const [repOutcome, setRepOutcome] = useState<'present' | 'absent'>(
    existing?.replacementInfo?.attendanceOutcome ?? 'present'
  );

  const prevTargetKey = React.useRef<string>('');
  useEffect(() => {
    if (!target) return;
    const key = `${target.date}__${target.group?.groupKey ?? target.event?.id ?? 'adhoc'}`;
    if (prevTargetKey.current === key) return;
    prevTargetKey.current = key;

    const ev = target.event ?? target.group?.existingEvent;
    const subj =
      target.group?.subject ??
      data.subjects.find(
        (s) =>
          s.id ===
          (ev?.subjectId ??
            target.defaultSubjectId ??
            data.subjects[0]?.id)
      );

    const tid = window.setTimeout(() => {
      setSubjectId(subj?.id ?? '');
      setStatus(ev?.status ?? 'present');
      setManualCounted(ev ? ev.isOfficiallyCounted : true);
      setEventTitle(ev?.eventTitle ?? '');
      setNote(ev?.note ?? '');
      setRepTeacher(ev?.replacementInfo?.replacementTeacherName ?? '');
      setRepSubjectId(ev?.replacementInfo?.replacementSubjectId ?? '');
      setRepCounted(ev?.replacementInfo?.countedForReplacementSubject ?? false);
      setRepOutcome(ev?.replacementInfo?.attendanceOutcome ?? 'present');
    }, 0);
    return () => window.clearTimeout(tid);
  }, [target, data.subjects]);

  if (!target) return null;

  const activeSubject = data.subjects.find((s) => s.id === subjectId) ?? resolvedSubject;
  const isManualRule = activeSubject?.countingRule === 'manual';
  const group = target.group;

  const handleSave = (e: React.MouseEvent) => {
    let isOfficiallyCounted = false;
    let officialUnitsTotal = 0;
    let officialUnitsPresent = 0;
    let exclusionReason: string | undefined;

    if (status === 'present') {
      isOfficiallyCounted = isManualRule ? manualCounted : true;
      officialUnitsTotal = isOfficiallyCounted ? 1 : 0;
      officialUnitsPresent = isOfficiallyCounted ? 1 : 0;
      if (!isOfficiallyCounted) {
        exclusionReason = 'Marked as not officially counted (manual daily rule).';
      }
      triggerPresentFX(e, '+1 Present! ✨');
    } else if (status === 'absent') {
      isOfficiallyCounted = isManualRule ? manualCounted : true;
      officialUnitsTotal = isOfficiallyCounted ? 1 : 0;
      officialUnitsPresent = 0;
      if (!isOfficiallyCounted) {
        exclusionReason = 'Marked as not officially counted (manual daily rule).';
      }
      triggerAbsentFX(e, 'Logged Absent');
    } else if (status === 'no_official') {
      exclusionReason = 'Attendance was not officially recorded for this session.';
      triggerTapFX(e, 'pop');
    } else if (status === 'cancelled') {
      exclusionReason = 'Class cancelled / teacher absent.';
      triggerSparkleFX(e, 'Class Cancelled ✌️');
    } else if (status === 'event') {
      exclusionReason = 'College event / auditorium / activity — stored separately.';
      triggerSparkleFX(e, 'Event Logged 🎉');
    } else if (status === 'replacement') {
      const canCountReplacement = Boolean(repCounted && repSubjectId);
      isOfficiallyCounted = canCountReplacement;
      officialUnitsTotal = canCountReplacement ? 1 : 0;
      officialUnitsPresent =
        canCountReplacement && repOutcome === 'present' ? 1 : 0;
      if (!canCountReplacement) {
        exclusionReason =
          'Replacement class only — did not change any subject’s official attendance.';
      }
      triggerTapFX(e, 'success');
    }

    const repSubjObj = data.subjects.find((s) => s.id === repSubjectId);

    markAttendance({
      date: target.date,
      subjectId: status === 'event' ? undefined : activeSubject?.id,
      timetableSlotId:
        existing?.timetableSlotId ??
        (group && !group.isGroupedOnePerDay ? group.slots[0]?.id : group?.slots[0]?.id),
      groupedSlotIds:
        existing?.groupedSlotIds ??
        (group?.isGroupedOnePerDay ? group.slots.map((s) => s.id) : undefined),
      status,
      isOfficiallyCounted,
      officialUnitsTotal,
      officialUnitsPresent,
      eventTitle: status === 'event' ? eventTitle.trim() || 'College Event / Activity' : undefined,
      replacementInfo:
        status === 'replacement'
          ? {
              originalSubjectId: activeSubject?.id,
              replacementTeacherName:
                repTeacher.trim() || repSubjObj?.teacherName || 'Substitute Faculty',
              replacementSubjectId: repSubjectId || undefined,
              replacementSubjectName: repSubjObj?.name,
              countedForReplacementSubject: Boolean(repCounted && repSubjectId),
              attendanceOutcome: repOutcome,
            }
          : undefined,
      exclusionReason,
      note: note.trim() || undefined,
      existingEventId: existing?.id,
    });

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl border border-slate-200/80 dark:border-slate-800 animate-sheet-up max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bottom-sheet handle pill */}
        <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mb-3.5 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              {formatDisplayDate(target.date)}
            </p>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
              {status === 'event'
                ? 'College Event / Activity'
                : activeSubject?.name ?? 'Mark Class Attendance'}
            </h3>
            {group && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {group.slots
                  .map((s) => `${formatTime12h(s.startTime)}–${formatTime12h(s.endTime)}`)
                  .join(' & ')}
                {group.isGroupedOnePerDay ? ' · 1 official unit/day rule' : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              onClose();
            }}
            className="tactile-btn p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-per-day split option */}
        {group && group.isGroupedOnePerDay && activeSubject && (
          <div className="mb-4 p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between gap-3">
            <p className="text-xs text-indigo-950 dark:text-indigo-200">
              Grouped {group.slots.length} periods into 1 daily unit.
            </p>
            <button
              type="button"
              onClick={() => {
                playSound('whoosh');
                splitOnePerDayGroup(
                  target.date,
                  activeSubject.id,
                  group.slots.map((s) => s.id)
                );
                onClose();
              }}
              className="tactile-btn px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200 dark:border-indigo-700 inline-flex items-center gap-1 shrink-0"
            >
              <Split className="w-3.5 h-3.5" />
              Count separately
            </button>
          </div>
        )}

        {/* Subject picker for ad-hoc past-date entries */}
        {target.mode === 'ad_hoc' && status !== 'event' && data.subjects.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Status grid */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {STATUS_ITEMS.map((item) => {
            const active = status === item.status;
            return (
              <button
                key={item.status}
                type="button"
                onClick={() => {
                  playSound('tick');
                  triggerHaptic(10);
                  setStatus(item.status);
                }}
                className={`tactile-btn p-3 rounded-2xl border text-left transition-all ${
                  active
                    ? 'border-[#1E2A5E] dark:border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/55 ring-2 ring-indigo-500/20 animate-spring-pop'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  {item.icon}
                  <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {item.label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  {item.sub}
                </p>
              </button>
            );
          })}
        </div>

        {/* Manual counting rule toggle */}
        {(status === 'present' || status === 'absent') && isManualRule && (
          <div className="mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Count this in official attendance?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeSubject?.name} uses “Decide manually each day”.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                setManualCounted((v) => !v);
              }}
              className={`tactile-btn px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                manualCounted
                  ? 'bg-[#1E2A5E] dark:bg-indigo-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {manualCounted ? 'Yes, Count' : 'No, Skip'}
            </button>
          </div>
        )}

        {/* College event fields */}
        {status === 'event' && (
          <div className="mb-4 p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 space-y-2.5 animate-fade-slide-up">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Event / Activity Name
            </label>
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="e.g., Auditorium Seminar / Annual Fest"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Stored separately in daily history. Does not automatically alter any subject’s
              attendance percentage.
            </p>
          </div>
        )}

        {/* Replacement / Substitution class rules */}
        {status === 'replacement' && (
          <div className="mb-4 p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 space-y-3 animate-fade-slide-up">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-700 dark:text-slate-200">
                Original slot: <strong>{activeSubject?.name ?? 'Scheduled class'}</strong>.
                Replacement classes do <strong>not</strong> count toward another subject’s
                attendance unless you confirm below.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Replacement Subject (Optional)
              </label>
              <select
                value={repSubjectId}
                onChange={(e) => setRepSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                <option value="">General substitution / Other</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Replacement Teacher Name
              </label>
              <input
                type="text"
                value={repTeacher}
                onChange={(e) => setRepTeacher(e.target.value)}
                placeholder="e.g., Dr. Nandini Iyer"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Was this class officially counted for the replacement subject?
              </p>
              <button
                type="button"
                onClick={() => {
                  playSound('tick');
                  setRepCounted(false);
                }}
                className={`tactile-btn w-full text-left px-3 py-2.5 rounded-xl border text-xs font-medium transition ${
                  !repCounted
                    ? 'border-[#1E2A5E] dark:border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                No, replacement only (Default — percentages unchanged)
              </button>
              <button
                type="button"
                disabled={!repSubjectId}
                onClick={() => {
                  playSound('tick');
                  setRepCounted(true);
                }}
                className={`tactile-btn w-full text-left px-3 py-2.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                  repCounted && repSubjectId
                    ? 'border-[#1E2A5E] dark:border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                Yes, count it as one official attendance unit for the selected subject
              </button>

              {repCounted && repSubjectId && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('tick');
                      setRepOutcome('present');
                    }}
                    className={`tactile-btn flex-1 py-2 rounded-xl text-xs font-semibold border ${
                      repOutcome === 'present'
                        ? 'bg-emerald-600 text-white border-transparent'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Present (+1/+1)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('tick');
                      setRepOutcome('absent');
                    }}
                    className={`tactile-btn flex-1 py-2 rounded-xl text-xs font-semibold border ${
                      repOutcome === 'absent'
                        ? 'bg-red-600 text-white border-transparent'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Absent (0/+1)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Exclusion explanation if editing an excluded event */}
        {existing?.exclusionReason && !existing.isOfficiallyCounted && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            <strong>Why excluded:</strong> {existing.exclusionReason}
          </div>
        )}

        {/* Optional Note */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Note (Optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional remark for your log"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex gap-2.5">
          {existing && (
            <TactileButton
              type="button"
              sound="absent"
              rippleColor="rgba(239, 68, 68, 0.25)"
              onClick={() => {
                deleteEvent(existing.id);
                onClose();
              }}
              className="px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold text-sm"
              aria-label="Remove record"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </TactileButton>
          )}
          <TactileButton
            type="button"
            sound="none"
            haptic={false}
            shimmer
            onClick={handleSave}
            className="flex-1 py-3 rounded-2xl hero-mesh text-white font-bold text-sm shadow-md"
          >
            Save Attendance
          </TactileButton>
        </div>
      </div>
    </div>
  );
};

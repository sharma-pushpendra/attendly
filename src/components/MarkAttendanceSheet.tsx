import {
  AlertCircle,
  Award,
  Ban,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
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
import { ModernSwitch, TactileButton } from './InteractiveUI';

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
    icon: <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
  },
  {
    status: 'absent',
    label: 'Absent',
    sub: 'Missed class',
    icon: <XCircle className="w-4 h-4 text-orange-600 dark:text-orange-400" />,
  },
  {
    status: 'duty_leave',
    label: 'Duty Leave',
    sub: 'Sports, NCC, fest, or college work',
    icon: <Award className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
  },
  {
    status: 'medical_leave',
    label: 'Medical Leave',
    sub: 'Sick leave / doctor note',
    icon: <HeartPulse className="w-4 h-4 text-rose-500 dark:text-rose-400" />,
  },
  {
    status: 'cancelled',
    label: 'Holiday / Cancelled',
    sub: 'No class or mass bunk',
    icon: <Ban className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    status: 'no_official',
    label: 'Not Recorded',
    sub: 'Class held, no roll call',
    icon: <ClipboardList className="w-4 h-4 text-slate-500" />,
  },
  {
    status: 'event',
    label: 'College Event',
    sub: 'Seminar or auditorium',
    icon: <Sparkles className="w-4 h-4 accent-text" />,
  },
  {
    status: 'replacement',
    label: 'Substituted',
    sub: 'Another teacher took slot',
    icon: <RefreshCw className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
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
  const [leaveCountedAsPresent, setLeaveCountedAsPresent] = useState<boolean>(
    existing && (existing.status === 'duty_leave' || existing.status === 'medical_leave')
      ? existing.isOfficiallyCounted
      : false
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
      setLeaveCountedAsPresent(
        ev && (ev.status === 'duty_leave' || ev.status === 'medical_leave')
          ? ev.isOfficiallyCounted
          : false
      );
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
        exclusionReason = 'Not officially counted (manual rule).';
      }
      triggerPresentFX(e);
    } else if (status === 'absent') {
      isOfficiallyCounted = isManualRule ? manualCounted : true;
      officialUnitsTotal = isOfficiallyCounted ? 1 : 0;
      officialUnitsPresent = 0;
      if (!isOfficiallyCounted) {
        exclusionReason = 'Not officially counted (manual rule).';
      }
      triggerAbsentFX(e);
    } else if (status === 'duty_leave' || status === 'medical_leave') {
      isOfficiallyCounted = leaveCountedAsPresent;
      officialUnitsTotal = leaveCountedAsPresent ? 1 : 0;
      officialUnitsPresent = leaveCountedAsPresent ? 1 : 0;
      if (!leaveCountedAsPresent) {
        exclusionReason =
          status === 'duty_leave'
            ? 'Duty Leave — tracked separately to claim later.'
            : 'Medical Leave — tracked separately to claim later.';
      }
      triggerSparkleFX(e);
    } else if (status === 'no_official') {
      exclusionReason = 'Attendance not recorded.';
      triggerTapFX(e, 'pop');
    } else if (status === 'cancelled') {
      exclusionReason = 'Holiday / Cancelled / Mass Bunk.';
      triggerSparkleFX(e);
    } else if (status === 'event') {
      exclusionReason = 'College event — stored separately.';
      triggerSparkleFX(e);
    } else if (status === 'replacement') {
      const canCountReplacement = Boolean(repCounted && repSubjectId);
      isOfficiallyCounted = canCountReplacement;
      officialUnitsTotal = canCountReplacement ? 1 : 0;
      officialUnitsPresent =
        canCountReplacement && repOutcome === 'present' ? 1 : 0;
      if (!canCountReplacement) {
        exclusionReason = 'Substituted class — not counted in official total.';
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
      eventTitle: status === 'event' ? eventTitle.trim() || 'College Event' : undefined,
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-card rounded-t-[28px] sm:rounded-[28px] p-5 max-h-[88vh] overflow-y-auto animate-sheet-up space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider accent-text">
              {formatDisplayDate(target.date)}
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {group
                ? group.subject.name
                : existing?.eventTitle || activeSubject?.name || 'Log class'}
            </h3>
            {group && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {group.slots
                  .map((s) => `${formatTime12h(s.startTime)}–${formatTime12h(s.endTime)}`)
                  .join(' · ')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              onClose();
            }}
            className="tactile-btn p-1.5 rounded-xl bg-slate-900/6 dark:bg-white/10 text-slate-500"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subject picker for ad-hoc or editing */}
        {target.mode === 'ad_hoc' && status !== 'event' && data.subjects.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Status Grid */}
        <div className="grid grid-cols-2 gap-2">
          {STATUS_ITEMS.map((item) => {
            const active = status === item.status;
            return (
              <button
                key={item.status}
                type="button"
                onClick={() => {
                  playSound('tick');
                  triggerHaptic(8);
                  setStatus(item.status);
                }}
                className={`tactile-btn text-left p-2.5 rounded-xl border transition-all ${
                  active
                    ? 'border-slate-900 dark:border-white bg-white/85 dark:bg-white/12 shadow-xs'
                    : 'border-transparent bg-slate-900/4 dark:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2">
                  {item.icon}
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {item.label}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                  {item.sub}
                </p>
              </button>
            );
          })}
        </div>

        {/* Duty Leave / Medical Leave flexible college policy toggle */}
        {(status === 'duty_leave' || status === 'medical_leave') && (
          <div className="p-3 rounded-xl bg-slate-900/4 dark:bg-white/6 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Count as Present
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Turn on if your college grants credit right away
              </p>
            </div>
            <ModernSwitch
              checked={leaveCountedAsPresent}
              onChange={setLeaveCountedAsPresent}
              ariaLabel="Count leave as present"
            />
          </div>
        )}

        {/* Manual counting rule toggle */}
        {isManualRule && (status === 'present' || status === 'absent') && (
          <div className="p-3 rounded-xl bg-slate-900/4 dark:bg-white/6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 accent-text shrink-0" />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Count in official attendance
              </span>
            </div>
            <ModernSwitch
              checked={manualCounted}
              onChange={setManualCounted}
              ariaLabel="Count in official attendance"
            />
          </div>
        )}

        {/* Event title */}
        {status === 'event' && (
          <input
            type="text"
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="Event title (e.g. Tech Fest, Seminar)"
            className="w-full px-3 py-2.5 rounded-xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
          />
        )}

        {/* Replacement details */}
        {status === 'replacement' && (
          <div className="p-3 rounded-xl bg-slate-900/4 dark:bg-white/6 space-y-2.5">
            <input
              type="text"
              value={repTeacher}
              onChange={(e) => setRepTeacher(e.target.value)}
              placeholder="Substitute teacher (optional)"
              className="w-full px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <select
              value={repSubjectId}
              onChange={(e) => setRepSubjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            >
              <option value="">Which subject was taught? (optional)</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-700 dark:text-slate-200">
                Count for substituted subject
              </span>
              <ModernSwitch
                checked={repCounted}
                onChange={setRepCounted}
                ariaLabel="Count for substituted subject"
              />
            </div>
            {repCounted && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRepOutcome('present')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                    repOutcome === 'present'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Present
                </button>
                <button
                  type="button"
                  onClick={() => setRepOutcome('absent')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                    repOutcome === 'absent'
                      ? 'bg-slate-800 text-white'
                      : 'bg-white/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Absent
                </button>
              </div>
            )}
          </div>
        )}

        {/* Note */}
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a short note (optional)"
          className="w-full px-3 py-2.5 rounded-xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white"
        />

        {/* Split grouped one-per-day option */}
        {group && group.isGroupedOnePerDay && group.slots.length > 1 && (
          <button
            type="button"
            onClick={() => {
              playSound('pop');
              splitOnePerDayGroup(
                target.date,
                group.subject.id,
                group.slots.map((s) => s.id)
              );
              onClose();
            }}
            className="w-full py-2 rounded-xl bg-slate-900/5 dark:bg-white/8 text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5"
          >
            <Split className="w-3.5 h-3.5" />
            Split into {group.slots.length} separate periods
          </button>
        )}

        {/* Footer Actions */}
        <div className="flex items-center gap-2 pt-1">
          {existing && (
            <TactileButton
              type="button"
              sound="absent"
              onClick={() => {
                deleteEvent(existing.id);
                onClose();
              }}
              className="p-2.5 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400"
              aria-label="Delete entry"
            >
              <Trash2 className="w-4 h-4" />
            </TactileButton>
          )}
          <TactileButton
            type="button"
            sound="none"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl accent-bg text-xs font-semibold"
          >
            Save
          </TactileButton>
        </div>
      </div>
    </div>
  );
};

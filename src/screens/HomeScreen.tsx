import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Coffee,
  Flame,
  HelpCircle,
  MoreHorizontal,
  Plus,
  Umbrella,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { HowCalculatedModal } from '../components/HowCalculatedModal';
import {
  AnimatedCounter,
  AttendanceRing,
  TactileButton,
} from '../components/InteractiveUI';
import type { MarkSheetTarget } from '../components/MarkAttendanceSheet';
import { StatusBadge } from '../components/StatusBadge';
import { getScheduledActionGroupsForDate } from '../engine/attendance';
import { useAttendly } from '../state/AttendlyContext';
import type { ScheduledActionGroup } from '../types/attendly';
import { formatDisplayDate, formatTime12h, getTodayISO } from '../utils/dates';
import { getSubjectVisual } from '../utils/subjectVisuals';
import {
  playSound,
  triggerAbsentFX,
  triggerCelebrateFX,
  triggerPresentFX,
  triggerSparkleFX,
  triggerTapFX,
} from '../utils/fx';

interface HomeScreenProps {
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const EVENT_STATUS_LABELS: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  duty_leave: 'Duty Leave',
  medical_leave: 'Medical',
  no_official: 'No count',
  cancelled: 'Holiday',
  event: 'Event',
  replacement: 'Replaced',
};

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenMarkSheet }) => {
  const {
    data,
    subjectStatsList,
    overallStats,
    safeLeaveSummary,
    markAttendance,
    setActiveTab,
    setSelectedSubjectId,
    showToast,
  } = useAttendly();

  const [showHowCalc, setShowHowCalc] = useState(false);
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [poppingKey, setPoppingKey] = useState<string | null>(null);

  const todayIso = getTodayISO();

  const todayGroups = useMemo(
    () =>
      getScheduledActionGroupsForDate(
        todayIso,
        data.subjects,
        data.timetable,
        data.events
      ),
    [todayIso, data.subjects, data.timetable, data.events]
  );

  const presentStreak = useMemo(() => {
    const counted = data.events
      .filter((e) => e.isOfficiallyCounted)
      .sort((a, b) => b.date.localeCompare(a.date));
    let streak = 0;
    for (const ev of counted) {
      if (ev.officialUnitsPresent > 0) streak += 1;
      else break;
    }
    return streak;
  }, [data.events]);

  // Option 5: Exam / Semester Countdown (only shown when semesterEndDate is set)
  const examCountdown = useMemo(() => {
    const end = data.profile.semesterEndDate;
    if (!end) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endDate = new Date(
      Number(end.slice(0, 4)),
      Number(end.slice(5, 7)) - 1,
      Number(end.slice(8, 10))
    );
    const diffDays = Math.ceil(
      (endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays < 0) return null;

    const totalRecoveryNeeded = subjectStatsList.reduce(
      (sum, s) => sum + (s.health === 'critical' ? s.recoveryNeededCount : 0),
      0
    );
    return { diffDays, totalRecoveryNeeded };
  }, [data.profile.semesterEndDate, subjectStatsList]);

  const markedTodayCount = todayGroups.filter((g) => Boolean(g.existingEvent)).length;
  const unmarkedTodayCount = todayGroups.length - markedTodayCount;
  const todayProgressPct =
    todayGroups.length === 0
      ? 100
      : Math.round((markedTodayCount / todayGroups.length) * 100);

  const attentionList = subjectStatsList.filter(
    (s) => s.health === 'critical' || s.health === 'warning'
  );

  const lastMarkRef = useRef<{ key: string; at: number } | null>(null);
  const criticalSubjects = subjectStatsList.filter((s) => s.health === 'critical');

  const handleQuickMark = (
    group: ScheduledActionGroup,
    choice: 'present' | 'absent',
    e: React.MouseEvent
  ) => {
    // Prevent accidental double-tap duplicates & no-op re-marks
    const now = Date.now();
    if (
      lastMarkRef.current &&
      lastMarkRef.current.key === `${group.groupKey}:${choice}` &&
      now - lastMarkRef.current.at < 300
    ) {
      return;
    }
    if (group.existingEvent?.status === choice) {
      playSound('tick');
      return;
    }
    lastMarkRef.current = { key: `${group.groupKey}:${choice}`, at: now };
    if (group.subject.countingRule === 'manual') {
      triggerTapFX(e, 'pop');
      onOpenMarkSheet({
        mode: 'scheduled_group',
        date: todayIso,
        group,
      });
      return;
    }

    const willCompleteToday =
      !group.existingEvent && unmarkedTodayCount === 1 && choice === 'present';

    if (choice === 'present') {
      setPoppingKey(group.groupKey);
      window.setTimeout(() => setPoppingKey(null), 320);
      if (willCompleteToday) {
        triggerCelebrateFX(e);
      } else {
        triggerPresentFX(e);
      }
    } else {
      setShakingKey(group.groupKey);
      window.setTimeout(() => setShakingKey(null), 300);
      triggerAbsentFX(e);
    }

    markAttendance({
      date: todayIso,
      subjectId: group.subject.id,
      timetableSlotId: group.slots[0]?.id,
      groupedSlotIds: group.isGroupedOnePerDay
        ? group.slots.map((s) => s.id)
        : undefined,
      status: choice,
      isOfficiallyCounted: true,
      officialUnitsTotal: 1,
      officialUnitsPresent: choice === 'present' ? 1 : 0,
      existingEventId: group.existingEvent?.id,
    });
  };

  // Option 2: 1-Tap Holiday / Mass Bunk for all remaining classes today
  const handleMarkDayHoliday = (e: React.MouseEvent) => {
    const targets = todayGroups.filter((g) => !g.existingEvent);
    if (targets.length === 0) return;
    triggerSparkleFX(e);
    for (const group of targets) {
      markAttendance({
        date: todayIso,
        subjectId: group.subject.id,
        timetableSlotId: group.slots[0]?.id,
        groupedSlotIds: group.isGroupedOnePerDay
          ? group.slots.map((s) => s.id)
          : undefined,
        status: 'cancelled',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        exclusionReason: 'Holiday / Mass Bunk',
      });
    }
    showToast(`Marked ${targets.length} class${targets.length === 1 ? '' : 'es'} as Holiday`);
  };

  return (
    <div className="space-y-5 pb-4 animate-fade-slide-up">

      {/* Minimal Hero Card */}
      <section className="relative overflow-hidden rounded-[26px] hero-surface text-white p-5 shadow-[0_16px_38px_-14px_rgba(15,23,42,0.55)] border border-white/15">
        <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-cyan-400/20 blur-2xl" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-medium text-white/65 tracking-wide uppercase">
                Overall
              </p>
              {presentStreak >= 2 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/12 text-amber-200">
                  <Flame className="w-2.5 h-2.5 text-amber-300" />
                  {presentStreak}
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2.5 mt-1">
              <AnimatedCounter
                value={overallStats.percentage}
                suffix="%"
                decimals={
                  overallStats.percentage !== null &&
                  !Number.isInteger(overallStats.percentage)
                    ? 1
                    : 0
                }
                className="text-[42px] leading-none font-bold tracking-tight"
              />
            </div>

            <p className="text-xs text-white/75 mt-2 leading-snug line-clamp-2">
              {overallStats.statusMessage}
            </p>
          </div>

          <AttendanceRing
            percentage={overallStats.percentage}
            target={overallStats.targetPercentage}
            size={88}
            strokeWidth={6.5}
            variant="hero"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-5 pt-3.5 border-t border-white/12">
          <div>
            <p className="text-base font-bold leading-tight">
              <AnimatedCounter value={overallStats.present} />
            </p>
            <p className="text-[11px] text-white/60 mt-0.5">Attended</p>
          </div>
          <div>
            <p className="text-base font-bold leading-tight">
              <AnimatedCounter value={overallStats.total} />
            </p>
            <p className="text-[11px] text-white/60 mt-0.5">Classes</p>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-base font-bold leading-tight">
                {overallStats.targetPercentage}%
              </p>
              <p className="text-[11px] text-white/60 mt-0.5">Goal</p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('pop');
                setShowHowCalc(true);
              }}
              className="p-1.5 rounded-full bg-white/10 text-white/70 hover:text-white transition"
              aria-label="How it is calculated"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Low Attendance Alert Banner (real data, auto-hidden when all subjects are safe) */}
      {criticalSubjects.length > 0 && (
        <section className="rounded-2xl p-3.5 bg-orange-500/10 dark:bg-orange-500/12 border border-orange-400/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-orange-500 dark:text-orange-400 shrink-0" />
              <p className="text-xs font-bold text-orange-800 dark:text-orange-200 truncate">
                {criticalSubjects.length === 1
                  ? '1 subject below target'
                  : `${criticalSubjects.length} subjects below target`}
              </p>
            </div>
            <span className="text-[10px] font-semibold text-orange-700/80 dark:text-orange-300/80 shrink-0">
              Tap to fix
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {criticalSubjects.map((sub) => (
              <button
                key={sub.subject.id}
                type="button"
                onClick={(e) => {
                  triggerTapFX(e, 'whoosh');
                  setSelectedSubjectId(sub.subject.id);
                }}
                className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-orange-400/25 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
              >
                <span className="truncate max-w-[130px]">{sub.subject.name}</span>
                <span className="text-orange-600 dark:text-orange-400 font-bold tabular-nums">
                  {sub.percentage ?? 0}%
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Option 5: Exam Countdown + Target Meter (auto-hidden if semester end date isn't set) */}
      {examCountdown && (
        <div className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                {examCountdown.diffDays === 0
                  ? 'Semester ends today'
                  : `${examCountdown.diffDays} days left in semester`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {examCountdown.totalRecoveryNeeded > 0
                  ? `Attend ${examCountdown.totalRecoveryNeeded} more class${examCountdown.totalRecoveryNeeded === 1 ? '' : 'es'} to clear target`
                  : 'All subjects on track for exams'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Safe Leave Frosted Row */}
      <button
        type="button"
        onClick={(e) => {
          triggerTapFX(e, 'whoosh');
          setActiveTab('plan_leave');
        }}
        className="interactive-card glass-card w-full text-left rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              safeLeaveSummary.safeDaysCount > 0
                ? 'bg-teal-50/90 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300'
                : 'bg-amber-50/90 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300'
            }`}
          >
            <Umbrella className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
              {safeLeaveSummary.headline}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Plan leave dates
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {/* Today's Classes */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Today
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {formatDisplayDate(todayIso)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Option 2: 1-Tap Holiday / Mass Bunk button */}
            {unmarkedTodayCount > 0 && (
              <TactileButton
                type="button"
                sound="none"
                onClick={handleMarkDayHoliday}
                className="text-xs font-semibold text-amber-700 dark:text-amber-300 px-2.5 py-1.5 rounded-xl glass-card"
                title="Mark all unmarked classes today as Holiday / Mass Bunk"
              >
                <Coffee className="w-3.5 h-3.5" />
                Holiday
              </TactileButton>
            )}
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(100, 116, 139, 0.2)"
              onClick={() =>
                onOpenMarkSheet({
                  mode: 'ad_hoc',
                  date: todayIso,
                })
              }
              className="text-xs font-semibold accent-text px-2.5 py-1.5 rounded-xl glass-card"
            >
              <Plus className="w-3.5 h-3.5" />
              Extra
            </TactileButton>
          </div>
        </div>

        {todayGroups.length > 0 && (
          <div className="flex items-center gap-2.5 px-0.5">
            <div className="h-1 flex-1 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  width: `${todayProgressPct}%`,
                  backgroundColor:
                    unmarkedTodayCount === 0 ? '#0D9488' : 'var(--accent)',
                }}
              />
            </div>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
              {markedTodayCount}/{todayGroups.length}
            </span>
          </div>
        )}

        {todayGroups.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center">
            <CalendarDays className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No classes today
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayGroups.map((group, idx) => {
              const ev = group.existingEvent;
              const isMarked = Boolean(ev);
              const timeSummary = group.slots
                .map((s) => `${formatTime12h(s.startTime)}–${formatTime12h(s.endTime)}`)
                .join(' · ');
              const isShaking = shakingKey === group.groupKey;
              const isPopping = poppingKey === group.groupKey;

              return (
                <div
                  key={group.groupKey}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className={`interactive-card glass-card rounded-2xl p-3.5 animate-fade-slide-up ${
                    isShaking ? 'animate-shake-gentle' : ''
                  } ${isPopping ? 'animate-spring-pop' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                        {group.subject.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {timeSummary}
                        {group.slots[0]?.roomNumber
                          ? ` · ${group.slots[0].roomNumber}`
                          : ''}
                      </p>
                    </div>

                    {isMarked && ev && (
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                          ev.status === 'present'
                            ? 'bg-teal-50/90 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                            : ev.status === 'absent'
                              ? 'bg-orange-50/90 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300'
                              : ev.status === 'duty_leave'
                                ? 'bg-sky-50/90 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                                : ev.status === 'medical_leave'
                                  ? 'bg-rose-50/90 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                  : 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {EVENT_STATUS_LABELS[ev.status] ?? ev.status}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-3">
                    <TactileButton
                      type="button"
                      sound="none"
                      haptic={false}
                      rippleColor="rgba(13, 148, 136, 0.25)"
                      onClick={(e) => handleQuickMark(group, 'present', e)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-semibold ${
                        ev?.status === 'present'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'bg-teal-500/10 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Present
                    </TactileButton>
                    <TactileButton
                      type="button"
                      sound="none"
                      haptic={false}
                      rippleColor="rgba(234, 88, 12, 0.22)"
                      onClick={(e) => handleQuickMark(group, 'absent', e)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-semibold ${
                        ev?.status === 'absent'
                          ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shadow-xs'
                          : 'bg-slate-900/6 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      Absent
                    </TactileButton>
                    <TactileButton
                      type="button"
                      sound="pop"
                      rippleColor="rgba(100, 116, 139, 0.2)"
                      onClick={() =>
                        onOpenMarkSheet({
                          mode: 'scheduled_group',
                          date: todayIso,
                          group,
                        })
                      }
                      className="w-11 py-2.5 rounded-xl bg-slate-900/6 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                      aria-label={`More options for ${group.subject.name}`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </TactileButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Needs Focus Strip */}
      {attentionList.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 px-0.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
            <h2 className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
              Needs focus
            </h2>
          </div>

          <div className="space-y-1.5">
            {attentionList.map((item) => (
              <button
                key={item.subject.id}
                type="button"
                onClick={(e) => {
                  triggerTapFX(e, 'whoosh');
                  setSelectedSubjectId(item.subject.id);
                }}
                className="interactive-card glass-card w-full text-left rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      item.health === 'critical' ? 'bg-orange-500' : 'bg-amber-500'
                    }`}
                  />
                  <span className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                    {item.subject.name}
                  </span>
                </div>
                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ${
                    item.health === 'critical'
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {item.percentage === null ? '—' : `${item.percentage}%`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subjects List */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Subjects
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {subjectStatsList.length}
          </span>
        </div>

        {subjectStatsList.length === 0 ? (
          <div className="glass-card rounded-2xl p-5 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No subjects yet
            </p>
            <TactileButton
              type="button"
              onClick={() => setActiveTab('settings')}
              className="mt-3 px-4 py-2 rounded-xl accent-bg text-xs font-semibold"
            >
              Add subjects
            </TactileButton>
          </div>
        ) : (
          <div className="space-y-2.5">
            {subjectStatsList.map((item, idx) => {
              const visual = getSubjectVisual(item.subject);
              const SubjectIcon = visual.Icon;
              const barColor =
                item.health === 'critical'
                  ? '#F97316'
                  : item.health === 'warning'
                    ? '#F59E0B'
                    : item.health === 'safe'
                      ? visual.barHex
                      : '#94A3B8';

              return (
                <button
                  key={item.subject.id}
                  type="button"
                  style={{ animationDelay: `${Math.min(idx, 6) * 28}ms` }}
                  onClick={(e) => {
                    triggerTapFX(e, 'whoosh');
                    setSelectedSubjectId(item.subject.id);
                  }}
                  className="interactive-card glass-card w-full text-left rounded-2xl p-3.5 animate-fade-slide-up"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${visual.bgClass} ${visual.textClass}`}
                      >
                        <SubjectIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                            {item.subject.name}
                          </h3>
                          <StatusBadge health={item.health} />
                        </div>
                        {item.subject.code && (
                          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.subject.code} · {item.subject.type}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[15px] font-bold tabular-nums text-slate-900 dark:text-white">
                        {item.percentage === null ? '—' : `${item.percentage}%`}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>

                  <div className="relative h-1.5 rounded-full bg-slate-900/8 dark:bg-white/10 mt-3">
                    <div
                      className="h-full rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        width: `${Math.min(100, item.percentage ?? 0)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                    <div
                      className="absolute top-[-2px] bottom-[-2px] w-[1.5px] bg-slate-700/60 dark:bg-white/60 rounded-full"
                      style={{ left: `${item.subject.targetPercentage}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="tabular-nums">
                      {item.present}/{item.total}
                    </span>
                    <span className="truncate ml-3">{item.actionMessage}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <HowCalculatedModal open={showHowCalc} onClose={() => setShowHowCalc(false)} />
    </div>
  );
};

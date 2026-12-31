import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Coffee,
  HelpCircle,
  MoreHorizontal,
  Plus,
  Umbrella,
  User,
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
import {
  playSound,
  triggerAbsentFX,
  triggerCelebrateFX,
  triggerPresentFX,
  triggerSparkleFX,
  triggerTapFX,
} from '../utils/fx';
import { getSubjectVisual } from '../utils/subjectVisuals';

interface HomeScreenProps {
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const EVENT_STATUS_LABELS: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  duty_leave: 'Duty Leave',
  medical_leave: 'Medical',
  no_official: 'Not recorded',
  cancelled: 'Holiday',
  event: 'Event',
  replacement: 'Substituted',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name?: string): string {
  const clean = (name ?? '').trim();
  if (!clean) return '';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenMarkSheet }) => {
  const {
    data,
    overallStats,
    subjectStatsList,
    safeLeaveSummary,
    setActiveTab,
    setSelectedSubjectId,
    markAttendance,
    showToast,
  } = useAttendly();

  const [showHowCalc, setShowHowCalc] = useState(false);
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [poppingKey, setPoppingKey] = useState<string | null>(null);
  const lastMarkRef = useRef<{ key: string; at: number } | null>(null);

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

  // Exam / Semester Countdown (auto-hidden if semesterEndDate is empty)
  const examCountdown = useMemo(() => {
    const endStr = data.profile.semesterEndDate;
    if (!endStr) return null;
    const endDt = new Date(`${endStr}T23:59:59`);
    if (Number.isNaN(endDt.getTime())) return null;
    const now = new Date();
    const diffDays = Math.ceil((endDt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return null;

    const totalRecoveryNeeded = subjectStatsList.reduce(
      (sum, s) => sum + (Number.isFinite(s.recoveryNeededCount) ? s.recoveryNeededCount : 0),
      0
    );

    return { diffDays, totalRecoveryNeeded };
  }, [data.profile.semesterEndDate, subjectStatsList]);

  const unmarkedTodayCount = todayGroups.filter((g) => !g.existingEvent).length;
  const markedTodayCount = todayGroups.length - unmarkedTodayCount;
  const todayProgressPct =
    todayGroups.length === 0
      ? 100
      : Math.round((markedTodayCount / todayGroups.length) * 100);

  const criticalSubjects = subjectStatsList.filter((s) => s.health === 'critical');

  const studentName = (data.profile.studentName ?? '').trim();
  const firstName = studentName ? studentName.split(/\s+/)[0] : '';

  // Single non-repetitive contextual insight
  const primaryInsight = useMemo(() => {
    if (criticalSubjects.length > 0) {
      const top = criticalSubjects[0];
      return {
        tone: 'coral' as const,
        label:
          criticalSubjects.length === 1
            ? `${top.subject.name} is at ${top.percentage ?? 0}%`
            : `${criticalSubjects.length} subjects below target`,
        detail:
          Number.isFinite(top.recoveryNeededCount) && top.recoveryNeededCount > 0
            ? `Attend next ${top.recoveryNeededCount} class${top.recoveryNeededCount === 1 ? '' : 'es'} in ${top.subject.name} to reach ${top.subject.targetPercentage}%`
            : 'Tap a subject below to view recovery plan',
        onClick: () => setSelectedSubjectId(top.subject.id),
      };
    }
    if (overallStats.total > 0) {
      return {
        tone: 'lavender' as const,
        label: safeLeaveSummary.headline,
        detail: 'Preview upcoming leave days safely',
        onClick: () => setActiveTab('plan_leave'),
      };
    }
    return null;
  }, [criticalSubjects, overallStats.total, safeLeaveSummary.headline, setSelectedSubjectId, setActiveTab]);

  const handleQuickMark = (
    group: ScheduledActionGroup,
    choice: 'present' | 'absent',
    e: React.MouseEvent
  ) => {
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
      window.setTimeout(() => setPoppingKey(null), 240);
      if (willCompleteToday) {
        triggerCelebrateFX(e);
      } else {
        triggerPresentFX(e);
      }
    } else {
      setShakingKey(group.groupKey);
      window.setTimeout(() => setShakingKey(null), 240);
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

  // 1-Tap Holiday / Mass Bunk for all remaining classes today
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
      {/* Personalized Greeting + Initials Avatar */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F6368] dark:text-slate-400">
            {formatDisplayDate(todayIso)}
          </p>
          <h1 className="font-display text-[22px] font-extrabold text-[#202124] dark:text-white leading-tight truncate mt-0.5">
            {getGreeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            setActiveTab('settings');
          }}
          className="tactile-btn w-11 h-11 rounded-2xl campus-lavender-pill font-display text-sm font-extrabold flex items-center justify-center shrink-0 shadow-xs"
          aria-label="Edit profile"
          title={studentName || 'Add your name in Settings'}
        >
          {getInitials(studentName) || <User className="w-5 h-5" />}
        </button>
      </div>

      {/* Editorial Attendance Summary Card (Rich Charcoal + Coral/Lime Accent) */}
      <section className="rounded-[26px] hero-surface text-white p-5 shadow-[0_12px_28px_-14px_rgba(32,33,36,0.45)]">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                Overall Attendance
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/12 text-white/90">
                Goal {overallStats.targetPercentage}%
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-1.5">
              <p className="font-display text-[42px] font-extrabold tracking-tight leading-none tabular-nums">
                {overallStats.percentage === null ? (
                  '—'
                ) : (
                  <AnimatedCounter value={overallStats.percentage} decimals={1} suffix="%" />
                )}
              </p>
            </div>

            <div className="flex items-center gap-3 mt-3 text-xs text-white/75">
              <span className="tabular-nums font-medium">
                <strong className="text-white">{overallStats.present}</strong> / {overallStats.total} classes
              </span>
              <button
                type="button"
                onClick={() => {
                  playSound('pop');
                  setShowHowCalc(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-white/60 hover:text-white transition"
                aria-label="How it is calculated"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Formula
              </button>
            </div>
          </div>

          <AttendanceRing
            percentage={overallStats.percentage}
            target={overallStats.targetPercentage}
            size={88}
            strokeWidth={7}
            variant="hero"
          />
        </div>
      </section>

      {/* Single Contextual Insight (No duplicate banners) */}
      {primaryInsight && (
        <button
          type="button"
          onClick={(e) => {
            triggerTapFX(e, 'whoosh');
            primaryInsight.onClick();
          }}
          className={`interactive-card w-full text-left rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 border ${
            primaryInsight.tone === 'coral'
              ? 'bg-[#FFF3F0] dark:bg-[#2E1B18] border-[#F46149]/30'
              : 'bg-[#F4F0FF] dark:bg-[#231F33] border-[#DCD2FF] dark:border-[#DCD2FF]/20'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                primaryInsight.tone === 'coral'
                  ? 'bg-[#F46149] text-white'
                  : 'campus-lavender-pill'
              }`}
            >
              {primaryInsight.tone === 'coral' ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <Umbrella className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[#202124] dark:text-white truncate">
                {primaryInsight.label}
              </p>
              <p className="text-[11px] text-[#5F6368] dark:text-slate-300 truncate mt-0.5">
                {primaryInsight.detail}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#5F6368] dark:text-slate-400 shrink-0" />
        </button>
      )}

      {/* Exam Countdown (auto-hidden when semester end date isn't set) */}
      {examCountdown && (
        <div className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl campus-lime-pill flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[#202124] dark:text-white truncate">
                {examCountdown.diffDays === 0
                  ? 'Semester ends today'
                  : `${examCountdown.diffDays} days left in semester`}
              </p>
              <p className="text-[11px] text-[#5F6368] dark:text-slate-400 truncate">
                {examCountdown.totalRecoveryNeeded > 0
                  ? `Attend ${examCountdown.totalRecoveryNeeded} more class${examCountdown.totalRecoveryNeeded === 1 ? '' : 'es'} to clear target`
                  : 'All subjects on track for exams'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Compact Today's Class Timeline */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-base font-extrabold text-[#202124] dark:text-white">
              Today&apos;s Classes
            </h2>
            {todayGroups.length > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[#5F6368] dark:text-slate-300 tabular-nums">
                {markedTodayCount}/{todayGroups.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {unmarkedTodayCount > 0 && (
              <TactileButton
                type="button"
                sound="none"
                onClick={handleMarkDayHoliday}
                className="text-xs font-semibold text-[#202124] dark:text-amber-200 px-2.5 py-1.5 rounded-xl bg-amber-100/90 dark:bg-amber-500/15"
                title="Mark all unmarked classes today as Holiday / Mass Bunk"
              >
                <Coffee className="w-3.5 h-3.5" />
                Holiday
              </TactileButton>
            )}
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(244, 97, 73, 0.2)"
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
          <div className="h-1.5 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: `${todayProgressPct}%`,
                backgroundColor: unmarkedTodayCount === 0 ? '#65A30D' : 'var(--accent)',
              }}
            />
          </div>
        )}

        {todayGroups.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center space-y-1.5">
            <CalendarDays className="w-6 h-6 text-[#5F6368] dark:text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-[#202124] dark:text-white">
              No classes scheduled today
            </p>
            <p className="text-xs text-[#5F6368] dark:text-slate-400">
              Enjoy your free day or tap Extra to log an unscheduled class.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayGroups.map((group, idx) => {
              const ev = group.existingEvent;
              const isMarked = Boolean(ev);
              const firstStart = group.slots[0]
                ? formatTime12h(group.slots[0].startTime)
                : '';
              const lastEnd = group.slots[group.slots.length - 1]
                ? formatTime12h(group.slots[group.slots.length - 1].endTime)
                : '';
              const isShaking = shakingKey === group.groupKey;
              const isPopping = poppingKey === group.groupKey;
              const visual = getSubjectVisual(group.subject);

              return (
                <div
                  key={group.groupKey}
                  style={{ animationDelay: `${Math.min(idx, 6) * 25}ms` }}
                  className={`interactive-card glass-card rounded-2xl p-3.5 animate-fade-slide-up flex gap-3 ${
                    isShaking ? 'animate-shake-gentle' : ''
                  } ${isPopping ? 'animate-spring-pop' : ''}`}
                >
                  {/* Compact Timeline Rail */}
                  <div className="flex flex-col items-center pt-1 shrink-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          ev?.status === 'present'
                            ? '#65A30D'
                            : ev?.status === 'absent'
                              ? '#F46149'
                              : visual.barHex,
                      }}
                    />
                    <span className="w-[1.5px] flex-1 bg-black/8 dark:bg-white/10 mt-1.5 rounded-full" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#202124] dark:text-white truncate">
                          {group.subject.name}
                        </p>
                        <p className="text-[11px] font-medium text-[#5F6368] dark:text-slate-400 mt-0.5 truncate">
                          {firstStart}–{lastEnd}
                          {group.slots[0]?.roomNumber
                            ? ` · ${group.slots[0].roomNumber}`
                            : ''}
                        </p>
                      </div>

                      {isMarked && ev && (
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                            ev.status === 'present'
                              ? 'campus-lime-pill'
                              : ev.status === 'absent'
                                ? 'bg-[#F46149]/15 text-[#D94B34] dark:text-[#FF8A75]'
                                : ev.status === 'duty_leave' || ev.status === 'medical_leave'
                                  ? 'campus-lavender-pill'
                                  : 'bg-black/6 dark:bg-white/10 text-[#5F6368] dark:text-slate-300'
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
                        rippleColor="rgba(101, 163, 13, 0.25)"
                        onClick={(e) => handleQuickMark(group, 'present', e)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${
                          ev?.status === 'present'
                            ? 'campus-lime-pill shadow-xs'
                            : 'bg-[#C5ED72]/30 dark:bg-[#C5ED72]/14 text-[#2B4009] dark:text-[#C5ED72]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Present
                      </TactileButton>
                      <TactileButton
                        type="button"
                        sound="none"
                        haptic={false}
                        rippleColor="rgba(244, 97, 73, 0.22)"
                        onClick={(e) => handleQuickMark(group, 'absent', e)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${
                          ev?.status === 'absent'
                            ? 'bg-[#202124] dark:bg-[#F46149] text-white shadow-xs'
                            : 'bg-black/5 dark:bg-white/10 text-[#202124] dark:text-slate-200'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        Absent
                      </TactileButton>
                      <TactileButton
                        type="button"
                        sound="pop"
                        rippleColor="rgba(32, 33, 36, 0.14)"
                        onClick={() =>
                          onOpenMarkSheet({
                            mode: 'scheduled_group',
                            date: todayIso,
                            group,
                          })
                        }
                        className="w-11 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-[#5F6368] dark:text-slate-300"
                        aria-label={`More options for ${group.subject.name}`}
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </TactileButton>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Subjects List with Distinct Color Accents */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-base font-extrabold text-[#202124] dark:text-white">
            Your Subjects
          </h2>
          <span className="text-xs font-semibold text-[#5F6368] dark:text-slate-400 tabular-nums">
            {subjectStatsList.length} total
          </span>
        </div>

        {subjectStatsList.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#202124] dark:text-white">
              No subjects added yet
            </p>
            <p className="text-xs text-[#5F6368] dark:text-slate-400">
              Add your semester subjects to start tracking attendance.
            </p>
            <TactileButton
              type="button"
              onClick={() => setActiveTab('settings')}
              className="mt-2 px-4 py-2.5 rounded-xl accent-bg text-xs font-bold"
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
                  ? '#F46149'
                  : item.health === 'warning'
                    ? '#D97706'
                    : item.health === 'safe'
                      ? visual.barHex
                      : '#9CA3AF';

              return (
                <button
                  key={item.subject.id}
                  type="button"
                  style={{ animationDelay: `${Math.min(idx, 6) * 25}ms` }}
                  onClick={(e) => {
                    triggerTapFX(e, 'whoosh');
                    setSelectedSubjectId(item.subject.id);
                  }}
                  className="interactive-card glass-card w-full text-left rounded-2xl p-3.5 pl-4 relative overflow-hidden animate-fade-slide-up"
                >
                  {/* Distinct Left Accent Strip */}
                  <span
                    className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
                    style={{ backgroundColor: visual.barHex }}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${visual.bgClass} ${visual.textClass}`}
                      >
                        <SubjectIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-[14px] font-bold text-[#202124] dark:text-white truncate">
                            {item.subject.name}
                          </h3>
                          <StatusBadge health={item.health} />
                        </div>
                        {item.subject.code && (
                          <p className="text-[10px] font-medium text-[#5F6368] dark:text-slate-400 truncate mt-0.5">
                            {item.subject.code} · {item.subject.type}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-display text-[17px] font-extrabold tabular-nums text-[#202124] dark:text-white">
                        {item.percentage === null ? '—' : `${item.percentage}%`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#5F6368] dark:text-slate-400" />
                    </div>
                  </div>

                  <div className="relative h-1.5 rounded-full bg-black/7 dark:bg-white/10 mt-3">
                    <div
                      className="h-full rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        width: `${Math.min(100, item.percentage ?? 0)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                    <div
                      className="absolute top-[-2px] bottom-[-2px] w-[1.5px] bg-[#202124]/60 dark:bg-white/60 rounded-full"
                      style={{ left: `${item.subject.targetPercentage}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-2 text-[11px] text-[#5F6368] dark:text-slate-400">
                    <span className="tabular-nums font-medium">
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

import {
  AlertTriangle,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  HelpCircle,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Sparkles,
  Umbrella,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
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

interface HomeScreenProps {
  onOpenMarkSheet: (target: MarkSheetTarget) => void;
}

const EVENT_STATUS_LABELS: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  no_official: 'No Official Attendance',
  cancelled: 'Cancelled',
  event: 'College Event',
  replacement: 'Replacement',
};

const QUICK_VIBE_QUOTES = [
  'Consistency beats cramming ✨',
  'Future you will thank you 🔥',
  'Smart skips > random bunks ☂️',
  'Every lecture builds buffer 💪',
  'Stay above target, stay stress-free 🚀',
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenMarkSheet }) => {
  const {
    data,
    subjectStatsList,
    overallStats,
    safeLeaveSummary,
    markAttendance,
    setActiveTab,
    setSelectedSubjectId,
    startFreshOnboarding,
  } = useAttendly();

  const [showHowCalc, setShowHowCalc] = useState(false);
  const [dismissSampleBanner, setDismissSampleBanner] = useState(false);
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [poppingKey, setPoppingKey] = useState<string | null>(null);
  const [vibeIndex, setVibeIndex] = useState(0);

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

  // Compute current consecutive Present streak across officially counted sessions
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

  const markedTodayCount = todayGroups.filter((g) => Boolean(g.existingEvent)).length;
  const unmarkedTodayCount = todayGroups.length - markedTodayCount;
  const todayProgressPct =
    todayGroups.length === 0
      ? 100
      : Math.round((markedTodayCount / todayGroups.length) * 100);

  const attentionList = subjectStatsList.filter(
    (s) => s.health === 'critical' || s.health === 'warning'
  );

  const handleQuickMark = (
    group: ScheduledActionGroup,
    choice: 'present' | 'absent',
    e: React.MouseEvent
  ) => {
    // Manual rule subjects open the sheet so student confirms whether it's officially counted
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
      window.setTimeout(() => setPoppingKey(null), 400);
      if (willCompleteToday) {
        triggerCelebrateFX(e, 'All classes done! 🎉');
      } else {
        triggerPresentFX(e, '+1 Present! ✨');
      }
    } else {
      setShakingKey(group.groupKey);
      window.setTimeout(() => setShakingKey(null), 420);
      triggerAbsentFX(e, 'Marked Absent');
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

  const handleVibeTap = (e: React.MouseEvent) => {
    const nextIdx = (vibeIndex + 1) % QUICK_VIBE_QUOTES.length;
    setVibeIndex(nextIdx);
    triggerSparkleFX(e, QUICK_VIBE_QUOTES[nextIdx]);
  };

  return (
    <div className="space-y-5 pb-6 animate-fade-slide-up">
      {/* Sample Data Demo Strip */}
      {data.settings.isSampleData && !dismissSampleBanner && (
        <div className="p-3.5 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 flex items-center justify-between gap-3 animate-fade-slide-up">
          <div className="flex items-start gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5 animate-pulse-soft" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-950 dark:text-indigo-100">
                Sample semester data loaded
              </p>
              <button
                type="button"
                onClick={(e) => {
                  triggerTapFX(e, 'whoosh');
                  startFreshOnboarding();
                }}
                className="text-xs font-bold text-indigo-700 dark:text-indigo-300 underline underline-offset-2 mt-0.5"
              >
                Clear & set up my own semester
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              setDismissSampleBanner(true);
            }}
            className="p-1 rounded-lg text-indigo-500 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition"
            aria-label="Dismiss sample banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Overall Attendance Animated Hero Card */}
      <section className="relative overflow-hidden rounded-[28px] hero-mesh text-white p-5 shadow-[0_16px_38px_-12px_rgba(30,42,94,0.45)] border border-white/10">
        {/* Ambient Decorative Glow Orbs */}
        <div
          className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-indigo-400/20 blur-2xl animate-float-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-emerald-400/15 blur-2xl"
          aria-hidden="true"
        />

        <div className="relative z-[1] flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[11px] font-bold text-indigo-200 uppercase tracking-wider">
                Overall Attendance
              </p>
              {presentStreak >= 2 && (
                <button
                  type="button"
                  onClick={handleVibeTap}
                  className="tactile-btn inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30"
                >
                  <Flame className="w-3 h-3 text-amber-300" />
                  {presentStreak} streak
                </button>
              )}
            </div>

            <div className="flex items-baseline gap-2 mt-1.5">
              <AnimatedCounter
                value={overallStats.percentage}
                suffix="%"
                decimals={
                  overallStats.percentage !== null &&
                  !Number.isInteger(overallStats.percentage)
                    ? 1
                    : 0
                }
                className="text-4xl font-extrabold tracking-tight"
              />
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-indigo-100 border border-white/10">
                Target {overallStats.targetPercentage}%
              </span>
            </div>

            <p className="text-xs text-indigo-100/95 mt-2.5 font-medium leading-relaxed">
              {overallStats.statusMessage}
            </p>
          </div>

          {/* Interactive SVG Gauge Ring */}
          <button
            type="button"
            onClick={handleVibeTap}
            className="tactile-btn rounded-full focus:outline-none"
            aria-label="Attendance progress ring"
            title="Tap for a quick boost!"
          >
            <AttendanceRing
              percentage={overallStats.percentage}
              target={overallStats.targetPercentage}
              size={88}
              strokeWidth={7.5}
              variant="hero"
            />
          </button>
        </div>

        <div className="relative z-[1] grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-white/15 text-center">
          <div className="rounded-xl bg-white/5 py-1.5 px-1">
            <p className="text-lg font-extrabold">
              <AnimatedCounter value={overallStats.present} />
            </p>
            <p className="text-[10px] text-indigo-200 font-medium">Attended</p>
          </div>
          <div className="rounded-xl bg-white/5 py-1.5 px-1">
            <p className="text-lg font-extrabold">
              <AnimatedCounter value={overallStats.total} />
            </p>
            <p className="text-[10px] text-indigo-200 font-medium">Conducted</p>
          </div>
          <div className="rounded-xl bg-white/5 py-1.5 px-1">
            <p className="text-lg font-extrabold">{overallStats.targetPercentage}%</p>
            <p className="text-[10px] text-indigo-200 font-medium">Required</p>
          </div>
        </div>

        <div className="relative z-[1] flex items-center justify-between mt-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={handleVibeTap}
            className="text-[11px] text-indigo-200/90 hover:text-white inline-flex items-center gap-1 transition"
          >
            <Sparkles className="w-3 h-3 text-amber-300" />
            {QUICK_VIBE_QUOTES[vibeIndex]}
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('pop');
              setShowHowCalc(true);
            }}
            className="text-[11px] text-indigo-200 hover:text-white inline-flex items-center gap-1 transition shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Formula
          </button>
        </div>
      </section>

      {/* Non-annoying in-app reminder */}
      {data.settings.reminders.unmarkedReminder && unmarkedTodayCount > 0 && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-indigo-900/60 shadow-xs flex items-center justify-between gap-2 animate-fade-slide-up">
          <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <span className="w-7 h-7 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
              <Bell className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-pulse-soft" />
            </span>
            <span>
              You have <strong>{unmarkedTodayCount}</strong> unmarked class
              {unmarkedTodayCount === 1 ? '' : 'es'} today.
            </span>
          </div>
          <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
            Mark below ↓
          </span>
        </div>
      )}

      {/* Safe Leave Summary Card */}
      <section className="interactive-card rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                safeLeaveSummary.safeDaysCount > 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/70 dark:ring-emerald-800/60'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 ring-1 ring-amber-200/70 dark:ring-amber-800/60'
              }`}
            >
              <Umbrella className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Safe Leave
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                {safeLeaveSummary.headline}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {safeLeaveSummary.detail}
              </p>
            </div>
          </div>
        </div>
        <TactileButton
          type="button"
          sound="whoosh"
          rippleColor="rgba(99, 102, 241, 0.22)"
          onClick={() => setActiveTab('plan_leave')}
          className="mt-3 w-full py-2.5 px-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70"
        >
          Plan specific leave dates
          <ChevronRight className="w-4 h-4" />
        </TactileButton>
      </section>

      {/* Today's Classes + Quick Mark Attendance */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              Today’s Classes
              {todayGroups.length > 0 && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    unmarkedTodayCount === 0
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {markedTodayCount}/{todayGroups.length}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDisplayDate(todayIso)}
            </p>
          </div>
          <TactileButton
            type="button"
            sound="pop"
            rippleColor="rgba(99, 102, 241, 0.28)"
            onClick={() =>
              onOpenMarkSheet({
                mode: 'ad_hoc',
                date: todayIso,
              })
            }
            className="text-xs font-bold text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60"
          >
            <Plus className="w-3.5 h-3.5" />
            Event / Extra
          </TactileButton>
        </div>

        {/* Daily Progress Bar */}
        {todayGroups.length > 0 && (
          <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 progress-gloss ${
                unmarkedTodayCount === 0
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  : 'bg-gradient-to-r from-indigo-600 to-violet-500'
              }`}
              style={{ width: `${todayProgressPct}%` }}
            />
          </div>
        )}

        {todayGroups.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 border border-slate-200/80 dark:border-slate-800 text-center shadow-xs">
            <CalendarDays className="w-8 h-8 text-indigo-400 mx-auto mb-2 animate-float-slow" />
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No scheduled classes today
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enjoy your break or use “Event / Extra” to log a special session.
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
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`interactive-card rounded-2xl bg-white dark:bg-slate-900 p-3.5 border shadow-xs animate-fade-slide-up ${
                    ev?.status === 'present'
                      ? 'border-emerald-200/90 dark:border-emerald-800/60'
                      : ev?.status === 'absent'
                        ? 'border-red-200/90 dark:border-red-900/60'
                        : 'border-slate-200/80 dark:border-slate-800'
                  } ${isShaking ? 'animate-shake-gentle' : ''} ${
                    isPopping ? 'animate-spring-pop' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {group.subject.name}
                        </p>
                        {group.isGroupedOnePerDay && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                            {group.slots.length} periods · 1 unit/day
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {timeSummary}
                        {group.slots[0]?.roomNumber
                          ? ` · ${group.slots[0].roomNumber}`
                          : ''}
                      </p>
                    </div>

                    {isMarked && ev && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 animate-spring-pop ${
                          ev.status === 'present'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : ev.status === 'absent'
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {EVENT_STATUS_LABELS[ev.status]}
                      </span>
                    )}
                  </div>

                  {/* Quick Mark Action Buttons */}
                  <div className="flex items-center gap-2 mt-3">
                    <TactileButton
                      type="button"
                      sound="none"
                      haptic={false}
                      rippleColor="rgba(16, 185, 129, 0.35)"
                      onClick={(e) => handleQuickMark(group, 'present', e)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold ${
                        ev?.status === 'present'
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-600/25'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Present
                    </TactileButton>
                    <TactileButton
                      type="button"
                      sound="none"
                      haptic={false}
                      rippleColor="rgba(239, 68, 68, 0.32)"
                      onClick={(e) => handleQuickMark(group, 'absent', e)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold ${
                        ev?.status === 'absent'
                          ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm shadow-red-600/25'
                          : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      Absent
                    </TactileButton>
                    <TactileButton
                      type="button"
                      sound="pop"
                      rippleColor="rgba(100, 116, 139, 0.25)"
                      onClick={() =>
                        onOpenMarkSheet({
                          mode: 'scheduled_group',
                          date: todayIso,
                          group,
                        })
                      }
                      className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200/70 dark:hover:bg-slate-700"
                      aria-label={`More options for ${group.subject.name}`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                      More
                    </TactileButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Attention Needed Section */}
      {attentionList.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 px-0.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-pulse-soft" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Attention Needed
            </h2>
          </div>

          <div className="space-y-2">
            {attentionList.map((item) => (
              <button
                key={item.subject.id}
                type="button"
                onClick={(e) => {
                  triggerTapFX(e, 'whoosh');
                  setSelectedSubjectId(item.subject.id);
                }}
                className={`interactive-card w-full text-left rounded-2xl p-3.5 border ${
                  item.health === 'critical'
                    ? 'bg-red-50/80 dark:bg-red-950/35 border-red-200/80 dark:border-red-900/60'
                    : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full animate-pulse-soft ${
                        item.health === 'critical' ? 'bg-red-500' : 'bg-amber-500'
                      }`}
                    />
                    {item.subject.name}
                  </span>
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      item.health === 'critical'
                        ? 'text-red-700 dark:text-red-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {item.percentage === null ? '—' : `${item.percentage}%`}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                  {item.actionMessage}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subject Summary Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Your Subjects ({subjectStatsList.length})
          </h2>
          {subjectStatsList.length > 0 && overallStats.belowTargetSubjects.length === 0 && (
            <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50">
              <ShieldCheck className="w-3.5 h-3.5" />
              All on track
            </span>
          )}
        </div>

        {subjectStatsList.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No subjects added yet.
            </p>
            <TactileButton
              type="button"
              shimmer
              onClick={() => setActiveTab('settings')}
              className="mt-3 px-4 py-2.5 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-xs font-bold"
            >
              Add Subjects in Settings
            </TactileButton>
          </div>
        ) : (
          <div className="space-y-2.5">
            {subjectStatsList.map((item, idx) => {
              const barColor =
                item.health === 'critical'
                  ? 'bg-gradient-to-r from-red-500 to-rose-500'
                  : item.health === 'warning'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                    : item.health === 'safe'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                      : 'bg-slate-300 dark:bg-slate-600';

              return (
                <button
                  key={item.subject.id}
                  type="button"
                  style={{ animationDelay: `${idx * 40}ms` }}
                  onClick={(e) => {
                    triggerTapFX(e, 'whoosh');
                    setSelectedSubjectId(item.subject.id);
                  }}
                  className="interactive-card w-full text-left rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 shadow-xs animate-fade-slide-up"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.subject.name}
                        </h3>
                        <StatusBadge health={item.health} />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.present} / {item.total} official classes · Target{' '}
                        {item.subject.targetPercentage}%
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {item.percentage === null ? '—' : `${item.percentage}%`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>

                  {/* Progress Bar with Target Notch & Shimmer */}
                  <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-3">
                    <div
                      className={`h-full rounded-full transition-all duration-500 progress-gloss ${barColor}`}
                      style={{ width: `${Math.min(100, item.percentage ?? 0)}%` }}
                    />
                    <div
                      className="absolute top-[-2px] bottom-[-2px] w-0.5 bg-slate-700/70 dark:bg-white/70 rounded-full"
                      style={{ left: `${item.subject.targetPercentage}%` }}
                    />
                  </div>

                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-2">
                    {item.actionMessage}
                  </p>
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

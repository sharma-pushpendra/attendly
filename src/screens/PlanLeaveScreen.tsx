import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Umbrella,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { TactileButton } from '../components/InteractiveUI';
import { evaluateLeavePlan } from '../engine/attendance';
import { useAttendly } from '../state/AttendlyContext';
import {
  addDaysISO,
  formatDisplayDate,
  getDayOfWeek,
  getTodayISO,
} from '../utils/dates';
import { playSound, triggerHaptic, triggerSparkleFX, triggerTapFX } from '../utils/fx';

function classesNeededToRecover(
  present: number,
  total: number,
  targetPct: number
): number {
  if (total === 0 || targetPct >= 100) return 0;
  const currentPct = (present / total) * 100;
  if (currentPct >= targetPct) return 0;
  const raw = (targetPct * total - 100 * present) / (100 - targetPct);
  return Math.max(1, Math.ceil(raw));
}

export const PlanLeaveScreen: React.FC = () => {
  const { data, safeLeaveSummary } = useAttendly();
  const todayIso = getTodayISO();

  const [selectedDates, setSelectedDates] = useState<string[]>(() => [
    addDaysISO(todayIso, 1),
  ]);
  const [showSchedule, setShowSchedule] = useState(false);

  const upcomingDates = useMemo(() => {
    const list: { iso: string; label: string; dayShort: string; hasClasses: boolean }[] =
      [];
    for (let i = 0; i < 21; i++) {
      const iso = addDaysISO(todayIso, i);
      const dow = getDayOfWeek(iso);
      const hasClasses = data.timetable.some((t) => t.dayOfWeek === dow);
      const dt = new Date(
        Number(iso.slice(0, 4)),
        Number(iso.slice(5, 7)) - 1,
        Number(iso.slice(8, 10))
      );
      list.push({
        iso,
        dayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        label: String(dt.getDate()),
        hasClasses,
      });
    }
    return list;
  }, [todayIso, data.timetable]);

  const toggleDate = (iso: string, e: React.MouseEvent) => {
    const removing = selectedDates.includes(iso);
    playSound(removing ? 'tap' : 'tick');
    triggerHaptic(10);
    if (!removing) {
      triggerTapFX(e, 'tick');
    }
    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort()
    );
  };

  const leaveResult = useMemo(
    () => evaluateLeavePlan(selectedDates, data.subjects, data.timetable, data.events),
    [selectedDates, data.subjects, data.timetable, data.events]
  );

  // Put subjects that drop below target first so students see risks immediately
  const affectedImpacts = useMemo(() => {
    const order = { critical: 0, warning: 1, safe: 2, unstarted: 3 } as const;
    return leaveResult.subjectImpacts
      .filter((i) => i.expectedAdditionalAbsences > 0)
      .sort((a, b) => {
        const diff = order[a.healthAfter] - order[b.healthAfter];
        if (diff !== 0) return diff;
        return (a.predictedPercentage ?? 100) - (b.predictedPercentage ?? 100);
      });
  }, [leaveResult.subjectImpacts]);

  const totalMissedClasses = useMemo(
    () => leaveResult.dayBreakdowns.reduce((sum, d) => sum + d.totalExpectedUnits, 0),
    [leaveResult.dayBreakdowns]
  );

  const riskImpacts = affectedImpacts.filter((i) => i.healthAfter === 'critical');
  const cautionImpacts = affectedImpacts.filter((i) => i.healthAfter === 'warning');

  // Build one simple, human verdict for the top card
  const verdict = useMemo(() => {
    if (selectedDates.length === 0) {
      return {
        tone: 'neutral' as const,
        title: safeLeaveSummary.headline,
        subtitle: safeLeaveSummary.detail,
        pill: 'Tap dates below',
      };
    }

    const dayLabel =
      selectedDates.length === 1
        ? formatDisplayDate(selectedDates[0])
        : `${selectedDates.length} days`;

    if (totalMissedClasses === 0) {
      return {
        tone: 'safe' as const,
        title: `No classes on ${dayLabel}`,
        subtitle: 'You have no scheduled classes on the selected dates — nothing will be missed.',
        pill: '0 classes',
      };
    }

    const classText = `${totalMissedClasses} ${totalMissedClasses === 1 ? 'class' : 'classes'}`;

    if (riskImpacts.length > 0) {
      const names = riskImpacts
        .slice(0, 2)
        .map((r) => `${r.subject.name} (${r.predictedPercentage ?? 0}%)`)
        .join(' & ');
      const extraCount = riskImpacts.length > 2 ? ` +${riskImpacts.length - 2} more` : '';
      return {
        tone: 'risk' as const,
        title: `Better not skip ${dayLabel}`,
        subtitle: `${names}${extraCount} will drop below your target.`,
        pill: `${classText} missed`,
      };
    }

    if (cautionImpacts.length > 0) {
      const names = cautionImpacts
        .slice(0, 2)
        .map((c) => c.subject.name)
        .join(' & ');
      return {
        tone: 'caution' as const,
        title: `Cutting it close on ${dayLabel}`,
        subtitle: `${names} will sit right near your attendance limit.`,
        pill: `${classText} missed`,
      };
    }

    return {
      tone: 'safe' as const,
      title: `Safe to skip ${dayLabel}!`,
      subtitle: `You'll miss ${classText}, and all subjects stay comfortably above your target.`,
      pill: `${classText} missed`,
    };
  }, [
    selectedDates,
    totalMissedClasses,
    riskImpacts,
    cautionImpacts,
    safeLeaveSummary,
  ]);

  const verdictStyle =
    verdict.tone === 'risk'
      ? 'bg-orange-50/90 dark:bg-orange-950/45 border-orange-200/80 dark:border-orange-800/60'
      : verdict.tone === 'caution'
        ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/60'
        : verdict.tone === 'safe'
          ? 'bg-teal-50/90 dark:bg-teal-950/45 border-teal-200/80 dark:border-teal-800/60'
          : 'glass-card';

  const verdictIconBg =
    verdict.tone === 'risk'
      ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
      : verdict.tone === 'caution'
        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
        : verdict.tone === 'safe'
          ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
          : 'bg-slate-900/8 dark:bg-white/10 accent-text';

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Plan Leave
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pick the days you want to skip and check if your attendance stays safe
        </p>
      </div>

      {/* Single Clear Verdict Card */}
      <section
        key={`${verdict.tone}-${selectedDates.join(',')}`}
        onClick={(e) => {
          if (verdict.tone === 'safe' && selectedDates.length > 0) {
            triggerSparkleFX(e, 'Safe to skip! ☂️');
          }
        }}
        className={`rounded-[24px] p-4 border backdrop-blur-md shadow-xs transition-all ${verdictStyle} ${
          verdict.tone === 'safe' && selectedDates.length > 0 ? 'cursor-pointer' : ''
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${verdictIconBg}`}
          >
            {verdict.tone === 'risk' || verdict.tone === 'caution' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : verdict.tone === 'safe' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Umbrella className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                {verdict.title}
              </p>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/75 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0">
                {verdict.pill}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {verdict.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Date Picker */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Pick Leave Days
          </p>
          <div className="flex gap-1.5">
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(15, 118, 110, 0.18)"
              onClick={() => setSelectedDates([addDaysISO(todayIso, 1)])}
              className="px-2.5 py-1 rounded-lg bg-slate-900/6 dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              Tomorrow
            </TactileButton>
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(15, 118, 110, 0.18)"
              onClick={() =>
                setSelectedDates([addDaysISO(todayIso, 1), addDaysISO(todayIso, 2)])
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900/6 dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              Next 2 days
            </TactileButton>
            {selectedDates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playSound('whoosh');
                  setSelectedDates([]);
                }}
                className="tactile-btn px-2 py-1 rounded-lg text-[11px] font-bold accent-text"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {upcomingDates.map((d) => {
            const active = selectedDates.includes(d.iso);
            return (
              <button
                key={d.iso}
                type="button"
                onClick={(e) => toggleDate(d.iso, e)}
                className={`tactile-btn py-2 rounded-xl border text-center transition-all flex flex-col items-center ${
                  active
                    ? 'accent-bg border-transparent shadow-xs animate-spring-pop'
                    : d.hasClasses
                      ? 'bg-white/65 dark:bg-white/8 text-slate-800 dark:text-slate-200 border-slate-200/70 dark:border-white/10'
                      : 'bg-slate-900/3 dark:bg-white/3 text-slate-400 border-transparent'
                }`}
              >
                <span className="text-[10px] font-medium">{d.dayShort}</span>
                <span className="text-xs font-extrabold mt-0.5 tabular-nums">{d.label}</span>
                <span
                  className={`w-1 h-1 rounded-full mt-1 ${
                    active
                      ? 'bg-white/80'
                      : d.hasClasses
                        ? 'bg-teal-500/70 dark:bg-teal-400/70'
                        : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Subject Attendance Impact — Simple & First */}
      {affectedImpacts.length > 0 && (
        <section className="glass-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              After This Leave
            </h2>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                riskImpacts.length > 0
                  ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
                  : 'bg-teal-500/12 text-teal-700 dark:text-teal-300'
              }`}
            >
              {riskImpacts.length > 0
                ? `${riskImpacts.length} below target`
                : 'All subjects safe'}
            </span>
          </div>

          <div className="space-y-2">
            {affectedImpacts.map((imp) => {
              const delta =
                imp.currentPercentage !== null && imp.predictedPercentage !== null
                  ? Number((imp.predictedPercentage - imp.currentPercentage).toFixed(1))
                  : null;
              const recoverCount = classesNeededToRecover(
                imp.predictedPresent,
                imp.predictedTotal,
                imp.subject.targetPercentage
              );
              const missLabel = `Miss ${imp.expectedAdditionalAbsences} ${
                imp.expectedAdditionalAbsences === 1 ? 'class' : 'classes'
              }`;

              const pillText =
                imp.healthAfter === 'critical'
                  ? `Below ${imp.subject.targetPercentage}%`
                  : imp.healthAfter === 'warning'
                    ? 'Close to limit'
                    : 'Safe';
              const pillClass =
                imp.healthAfter === 'critical'
                  ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
                  : imp.healthAfter === 'warning'
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                    : 'bg-teal-500/12 text-teal-700 dark:text-teal-300';

              return (
                <div
                  key={imp.subject.id}
                  className="interactive-card p-3 rounded-xl bg-white/65 dark:bg-white/6 border border-white/60 dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {imp.subject.name}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${pillClass}`}
                      >
                        {pillText}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {missLabel}
                      {recoverCount > 0
                        ? ` · Attend next ${recoverCount} to recover`
                        : ` · ${imp.predictedPresent}/${imp.predictedTotal} classes`}
                    </p>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        {imp.currentPercentage === null ? '—' : `${imp.currentPercentage}%`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span
                        className={
                          imp.healthAfter === 'critical'
                            ? 'text-orange-600 dark:text-orange-400'
                            : imp.healthAfter === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-teal-600 dark:text-teal-400'
                        }
                      >
                        {imp.predictedPercentage === null
                          ? '—'
                          : `${imp.predictedPercentage}%`}
                      </span>
                    </div>
                    {delta !== null && delta < 0 && (
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-400 tabular-nums mt-0.5">
                        {delta}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Collapsible "Classes You'll Miss" Breakdown */}
      {leaveResult.dayBreakdowns.length > 0 && (
        <section className="glass-card rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              triggerHaptic(8);
              setShowSchedule((v) => !v);
            }}
            className="w-full p-4 flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarDays className="w-4 h-4 accent-text shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Classes You&apos;ll Miss
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {totalMissedClasses} {totalMissedClasses === 1 ? 'class' : 'classes'} across{' '}
                  {leaveResult.dayBreakdowns.length}{' '}
                  {leaveResult.dayBreakdowns.length === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold accent-text shrink-0">
              {showSchedule ? 'Hide' : 'View'}
              {showSchedule ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showSchedule && (
            <div className="px-4 pb-4 space-y-2.5 border-t border-slate-200/50 dark:border-white/10 pt-3">
              {leaveResult.dayBreakdowns.map((day) => (
                <div
                  key={day.date}
                  className="p-3 rounded-xl bg-white/60 dark:bg-white/6 border border-white/60 dark:border-white/10"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatDisplayDate(day.date)}
                    </span>
                    <span className="text-[11px] font-bold accent-text">
                      {day.totalExpectedUnits}{' '}
                      {day.totalExpectedUnits === 1 ? 'class' : 'classes'}
                    </span>
                  </div>
                  {day.items.length === 0 ? (
                    <p className="text-xs text-slate-400">No classes scheduled.</p>
                  ) : (
                    <div className="space-y-1">
                      {day.items.map((item) => {
                        const simpleCount =
                          item.slots.length > item.expectedUnits
                            ? `${item.expectedUnits} ${item.expectedUnits === 1 ? 'class' : 'classes'} (${item.slots.length} hrs)`
                            : `${item.expectedUnits} ${item.expectedUnits === 1 ? 'class' : 'classes'}`;
                        return (
                          <div
                            key={item.subject.id}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {item.subject.name}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {simpleCount}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Simple 1-line note */}
      <div className="px-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <p>Based on your timetable. Actual attendance may differ if a class is cancelled.</p>
      </div>
    </div>
  );
};

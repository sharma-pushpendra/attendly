import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Info,
  ShieldCheck,
  Umbrella,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { TactileButton } from '../components/InteractiveUI';
import { StatusBadge } from '../components/StatusBadge';
import { evaluateLeavePlan } from '../engine/attendance';
import { useAttendly } from '../state/AttendlyContext';
import {
  addDaysISO,
  formatDisplayDate,
  getDayOfWeek,
  getTodayISO,
} from '../utils/dates';
import { playSound, triggerHaptic, triggerSparkleFX, triggerTapFX } from '../utils/fx';

export const PlanLeaveScreen: React.FC = () => {
  const { data, safeLeaveSummary } = useAttendly();
  const todayIso = getTodayISO();

  const [selectedDates, setSelectedDates] = useState<string[]>(() => [
    addDaysISO(todayIso, 1),
  ]);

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

  const affectedImpacts = leaveResult.subjectImpacts.filter(
    (i) => i.expectedAdditionalAbsences > 0
  );

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Plan Leave
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Preview how upcoming leave affects every subject before you skip
        </p>
      </div>

      {/* Quick "How many days can I take leave?" Answer Card */}
      <section className="relative overflow-hidden rounded-[26px] hero-mesh text-white p-4 shadow-md border border-white/10">
        <div className="relative z-[1] flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
            <Umbrella className="w-5 h-5 text-indigo-100" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
              How many days can I take leave?
            </p>
            <p className="text-sm font-extrabold mt-0.5 leading-snug">
              {safeLeaveSummary.headline}
            </p>
            <p className="text-xs text-indigo-100/90 mt-1 leading-relaxed">
              {safeLeaveSummary.detail}
            </p>
          </div>
        </div>
      </section>

      {/* Upcoming Date Multi-Selector */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Select Leave Dates
          </p>
          <div className="flex gap-1.5">
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(99, 102, 241, 0.22)"
              onClick={() => setSelectedDates([addDaysISO(todayIso, 1)])}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              Tomorrow
            </TactileButton>
            <TactileButton
              type="button"
              sound="pop"
              rippleColor="rgba(99, 102, 241, 0.22)"
              onClick={() =>
                setSelectedDates([addDaysISO(todayIso, 1), addDaysISO(todayIso, 2)])
              }
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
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
                className="tactile-btn px-2 py-1 rounded-lg text-[11px] font-bold text-indigo-700 dark:text-indigo-300"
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
                className={`tactile-btn py-2 rounded-xl border text-center transition-all ${
                  active
                    ? 'bg-gradient-to-b from-[#1E2A5E] to-indigo-700 dark:from-indigo-500 dark:to-indigo-600 text-white border-transparent shadow-sm shadow-indigo-900/20 animate-spring-pop'
                    : d.hasClasses
                      ? 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700'
                      : 'bg-slate-50/40 dark:bg-slate-900 text-slate-400 border-slate-100 dark:border-slate-800'
                }`}
              >
                <p className="text-[10px] font-medium">{d.dayShort}</p>
                <p className="text-xs font-extrabold mt-0.5 tabular-nums">{d.label}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Overall Result Banner */}
      {leaveResult.overallResult !== 'none' && (
        <section
          key={`${leaveResult.overallResult}-${selectedDates.join(',')}`}
          onClick={(e) => {
            if (leaveResult.overallResult === 'safe') {
              triggerSparkleFX(e, 'Safe to skip! ☂️');
            }
          }}
          className={`rounded-2xl p-4 border flex items-start gap-3 transition-all ${
            leaveResult.overallResult === 'risk'
              ? 'bg-red-50/85 dark:bg-red-950/40 border-red-200 dark:border-red-800/70 animate-shake-gentle'
              : leaveResult.overallResult === 'caution'
                ? 'bg-amber-50/85 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 animate-fade-slide-up'
                : 'bg-emerald-50/85 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 animate-spring-pop cursor-pointer'
          }`}
        >
          {leaveResult.overallResult === 'risk' ? (
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          ) : leaveResult.overallResult === 'caution' ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Leave Assessment: {leaveResult.overallResult.toUpperCase()}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
              {leaveResult.summaryText}
            </p>
          </div>
        </section>
      )}

      {/* Affected Classes by Date */}
      {leaveResult.dayBreakdowns.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Classes Affected ({leaveResult.dayBreakdowns.length} day
              {leaveResult.dayBreakdowns.length === 1 ? '' : 's'})
            </h2>
          </div>

          <div className="space-y-2.5">
            {leaveResult.dayBreakdowns.map((day) => (
              <div
                key={day.date}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatDisplayDate(day.date)}
                  </span>
                  <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    {day.totalExpectedUnits} expected unit
                    {day.totalExpectedUnits === 1 ? '' : 's'}
                  </span>
                </div>
                {day.items.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No classes scheduled on this day.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {day.items.map((item) => (
                      <div
                        key={item.subject.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {item.subject.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.ruleLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Predicted Subject Percentages */}
      {affectedImpacts.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Expected Percentage After Leave
          </h2>
          <div className="space-y-2">
            {affectedImpacts.map((imp) => {
              const delta =
                imp.currentPercentage !== null && imp.predictedPercentage !== null
                  ? Number((imp.predictedPercentage - imp.currentPercentage).toFixed(1))
                  : null;
              return (
                <div
                  key={imp.subject.id}
                  className="interactive-card p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {imp.subject.name}
                      </p>
                      <StatusBadge health={imp.healthAfter} />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {imp.ruleNote} · {imp.predictedPresent}/{imp.predictedTotal}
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
                            ? 'text-red-600 dark:text-red-400'
                            : imp.healthAfter === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {imp.predictedPercentage === null
                          ? '—'
                          : `${imp.predictedPercentage}%`}
                      </span>
                    </div>
                    {delta !== null && delta < 0 && (
                      <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400 tabular-nums">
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

      {/* Required Estimate Disclaimer */}
      <div className="p-3.5 rounded-2xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Prediction based on your current timetable and attendance rules. Update official
          totals when your teacher records attendance. Replacement classes are never
          assumed in advance.
        </p>
      </div>
    </div>
  );
};

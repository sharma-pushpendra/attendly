import type {
  AttendanceHealth,
  ClassEvent,
  CollegeProfile,
  LeaveDayBreakdown,
  LeavePlanResult,
  LeaveSubjectImpact,
  OverallStats,
  SafeLeaveSimulation,
  ScheduledActionGroup,
  Subject,
  SubjectStats,
  TimetableSlot,
} from '../types/attendly';
import { addDaysISO, formatDisplayDate, getDayOfWeek } from '../utils/dates';

export function roundPercentage(present: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((present / total) * 1000) / 10;
}

export function isAtOrAboveTarget(
  present: number,
  total: number,
  targetPercentage: number
): boolean {
  if (total <= 0) return true;
  return present * 100 >= targetPercentage * total;
}

export function computeSafeMissCount(
  present: number,
  total: number,
  targetPercentage: number
): number {
  if (total <= 0 || targetPercentage <= 0) return 0;
  if (!isAtOrAboveTarget(present, total, targetPercentage)) return 0;

  let x = Math.max(0, Math.floor((100 * present) / targetPercentage - total + 1e-9));
  while (x > 0 && present * 100 < targetPercentage * (total + x)) {
    x -= 1;
  }
  return x;
}

export function computeRecoveryNeededCount(
  present: number,
  total: number,
  targetPercentage: number
): number {
  if (total <= 0 || isAtOrAboveTarget(present, total, targetPercentage)) return 0;
  if (targetPercentage >= 100) return present < total ? Infinity : 0;

  let y = Math.max(
    0,
    Math.ceil((targetPercentage * total - 100 * present) / (100 - targetPercentage) - 1e-9)
  );
  while (100 * (present + y) < targetPercentage * (total + y)) {
    y += 1;
  }
  return y;
}

export function classifyHealth(
  present: number,
  total: number,
  targetPercentage: number
): AttendanceHealth {
  if (total <= 0) return 'unstarted';
  if (!isAtOrAboveTarget(present, total, targetPercentage)) return 'critical';

  const safeMiss = computeSafeMissCount(present, total, targetPercentage);
  const pct = (present / total) * 100;
  if (safeMiss === 0 || pct - targetPercentage < 3) {
    return 'warning';
  }
  return 'safe';
}

export function sumEventUnitsForSubject(
  subjectId: string,
  events: ClassEvent[]
): { present: number; total: number } {
  let present = 0;
  let total = 0;

  for (const ev of events) {
    if (ev.affectsOfficialTotals === false) continue;
    if (!ev.isOfficiallyCounted) continue;

    if (ev.status === 'replacement') {
      if (
        ev.replacementInfo?.countedForReplacementSubject &&
        ev.replacementInfo.replacementSubjectId === subjectId
      ) {
        total += ev.officialUnitsTotal;
        present += ev.officialUnitsPresent;
      }
      continue;
    }

    if (ev.subjectId === subjectId) {
      total += ev.officialUnitsTotal;
      present += ev.officialUnitsPresent;
    }
  }

  return { present, total };
}

export function computeOfficialCorrectionOffsets(
  subjectId: string,
  events: ClassEvent[],
  newPresent: number,
  newTotal: number
): { anchorOffsetPresent: number; anchorOffsetTotal: number } {
  const summed = sumEventUnitsForSubject(subjectId, events);
  return {
    anchorOffsetPresent: newPresent - summed.present,
    anchorOffsetTotal: newTotal - summed.total,
  };
}

export function computeSubjectStats(
  subject: Subject,
  events: ClassEvent[]
): SubjectStats {
  const summed = sumEventUnitsForSubject(subject.id, events);
  const present = Math.max(0, subject.anchorOffsetPresent + summed.present);
  const total = Math.max(0, subject.anchorOffsetTotal + summed.total);
  const clampedPresent = Math.min(present, total);

  const percentage = roundPercentage(clampedPresent, total);
  const health = classifyHealth(clampedPresent, total, subject.targetPercentage);
  const safeMissCount = computeSafeMissCount(
    clampedPresent,
    total,
    subject.targetPercentage
  );
  const recoveryNeededCount = computeRecoveryNeededCount(
    clampedPresent,
    total,
    subject.targetPercentage
  );

  let actionMessage = '';
  if (total === 0) {
    actionMessage = 'No official classes counted yet.';
  } else if (health === 'critical') {
    if (recoveryNeededCount === Infinity) {
      actionMessage = 'Cannot reach 100% once a class is missed.';
    } else if (recoveryNeededCount <= 1) {
      actionMessage = `Below target: avoid missing the next class.`;
    } else {
      actionMessage = `Attend the next ${recoveryNeededCount} counted classes to reach ${subject.targetPercentage}%.`;
    }
  } else if (safeMissCount === 0) {
    actionMessage = 'On the edge: avoid missing the next counted class.';
  } else if (safeMissCount === 1) {
    actionMessage = 'You can skip 1 more counted class.';
  } else {
    actionMessage = `You can skip ${safeMissCount} more counted classes.`;
  }

  return {
    subject,
    present: clampedPresent,
    total,
    percentage,
    health,
    safeMissCount,
    recoveryNeededCount,
    actionMessage,
  };
}

export function computeOverallStats(
  subjects: Subject[],
  events: ClassEvent[],
  defaultTargetPercentage: number
): OverallStats {
  const subjectStats = subjects.map((s) => computeSubjectStats(s, events));
  const present = subjectStats.reduce((acc, s) => acc + s.present, 0);
  const total = subjectStats.reduce((acc, s) => acc + s.total, 0);
  const percentage = roundPercentage(present, total);

  const belowTargetSubjects = subjectStats.filter((s) => s.health === 'critical');
  const warningSubjects = subjectStats.filter((s) => s.health === 'warning');

  let health: AttendanceHealth = 'unstarted';
  let statusMessage = 'Start marking classes or add your official totals.';

  if (total > 0 || subjectStats.some((s) => s.total > 0)) {
    if (belowTargetSubjects.length > 0) {
      health = 'critical';
      const count = belowTargetSubjects.length;
      statusMessage = `Attention needed: ${count} subject${count === 1 ? ' is' : 's are'} below target.`;
    } else if (warningSubjects.length > 0) {
      health = 'warning';
      const count = warningSubjects.length;
      statusMessage = `Close to limit: ${count} subject${count === 1 ? ' has' : 's have'} minimal buffer.`;
    } else {
      health = 'safe';
      statusMessage = 'You are safely above your attendance target.';
    }
  }

  return {
    present,
    total,
    percentage,
    targetPercentage: defaultTargetPercentage,
    belowTargetSubjects,
    warningSubjects,
    statusMessage,
    health,
  };
}

export function getScheduledActionGroupsForDate(
  date: string,
  subjects: Subject[],
  timetable: TimetableSlot[],
  events: ClassEvent[]
): ScheduledActionGroup[] {
  const dayOfWeek = getDayOfWeek(date);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const daySlots = timetable
    .filter((slot) => slot.dayOfWeek === dayOfWeek && subjectMap.has(slot.subjectId))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const dayEvents = events.filter((e) => e.date === date);

  // Preserve order of first appearance on that day
  const groups: ScheduledActionGroup[] = [];
  const onePerDayBuckets = new Map<string, TimetableSlot[]>();
  const handledSubjects = new Set<string>();

  for (const slot of daySlots) {
    const subj = subjectMap.get(slot.subjectId)!;
    if (subj.countingRule === 'one_per_day') {
      const bucket = onePerDayBuckets.get(subj.id) ?? [];
      bucket.push(slot);
      onePerDayBuckets.set(subj.id, bucket);
    }
  }

  for (const slot of daySlots) {
    const subj = subjectMap.get(slot.subjectId)!;

    if (subj.countingRule === 'one_per_day') {
      if (handledSubjects.has(subj.id)) continue;
      handledSubjects.add(subj.id);

      const slots = onePerDayBuckets.get(subj.id) ?? [slot];
      const slotIds = slots.map((s) => s.id);

      // Check if user explicitly split this day into individual slot-level events
      const individualSlotEvents = dayEvents.filter(
        (e) =>
          e.timetableSlotId &&
          slotIds.includes(e.timetableSlotId) &&
          (!e.groupedSlotIds || e.groupedSlotIds.length <= 1)
      );

      if (slots.length > 1 && individualSlotEvents.length > 0 && !dayEvents.some((e) => e.groupedSlotIds && e.groupedSlotIds.length > 1 && e.subjectId === subj.id)) {
        for (const s of slots) {
          const ev = dayEvents.find((e) => e.timetableSlotId === s.id);
          groups.push({
            groupKey: `${date}__slot__${s.id}`,
            date,
            subject: subj,
            slots: [s],
            isGroupedOnePerDay: false,
            existingEvent: ev,
          });
        }
      } else {
        const groupedEvent = dayEvents.find(
          (e) =>
            (e.groupedSlotIds && e.subjectId === subj.id) ||
            (e.timetableSlotId && slotIds.includes(e.timetableSlotId))
        );
        groups.push({
          groupKey: `${date}__day__${subj.id}`,
          date,
          subject: subj,
          slots,
          isGroupedOnePerDay: slots.length > 1,
          existingEvent: groupedEvent,
        });
      }
      continue;
    }

    const existingEvent = dayEvents.find((e) => e.timetableSlotId === slot.id);
    groups.push({
      groupKey: `${date}__slot__${slot.id}`,
      date,
      subject: subj,
      slots: [slot],
      isGroupedOnePerDay: false,
      existingEvent,
    });
  }

  return groups;
}

function getExpectedUnitsForSubjectOnDay(
  subject: Subject,
  slots: TimetableSlot[]
): { units: number; ruleLabel: string } {
  if (slots.length === 0) return { units: 0, ruleLabel: '' };
  if (subject.countingRule === 'per_period') {
    return {
      units: slots.length,
      ruleLabel:
        slots.length === 1
          ? '1 period · 1 counted unit'
          : `${slots.length} periods · counts separately`,
    };
  }
  if (subject.countingRule === 'one_per_day') {
    return {
      units: 1,
      ruleLabel:
        slots.length === 1
          ? '1 period · 1 unit/day'
          : `${slots.length} periods · 1 unit/day rule`,
    };
  }
  return {
    units: 1,
    ruleLabel: `${slots.length} period${slots.length > 1 ? 's' : ''} · est. 1 unit (manual rule)`,
  };
}

export function evaluateLeavePlan(
  selectedDates: string[],
  subjects: Subject[],
  timetable: TimetableSlot[],
  events: ClassEvent[]
): LeavePlanResult {
  const uniqueDates = Array.from(new Set(selectedDates)).sort();
  if (uniqueDates.length === 0) {
    return {
      selectedDates: [],
      dayBreakdowns: [],
      subjectImpacts: [],
      overallResult: 'none',
      summaryText: 'Select one or more upcoming dates to preview attendance impact.',
    };
  }

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const additionalAbsencesBySubject = new Map<string, number>();
  const dayBreakdowns: LeaveDayBreakdown[] = [];

  for (const date of uniqueDates) {
    const dow = getDayOfWeek(date);
    const daySlots = timetable
      .filter((s) => s.dayOfWeek === dow && subjectMap.has(s.subjectId))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const bySubject = new Map<string, TimetableSlot[]>();
    for (const s of daySlots) {
      const arr = bySubject.get(s.subjectId) ?? [];
      arr.push(s);
      bySubject.set(s.subjectId, arr);
    }

    const items: LeaveDayBreakdown['items'] = [];
    let totalExpectedUnits = 0;

    for (const [subjId, slots] of bySubject.entries()) {
      const subj = subjectMap.get(subjId)!;
      const { units, ruleLabel } = getExpectedUnitsForSubjectOnDay(subj, slots);
      items.push({
        subject: subj,
        slots,
        expectedUnits: units,
        ruleLabel,
      });
      totalExpectedUnits += units;
      additionalAbsencesBySubject.set(
        subjId,
        (additionalAbsencesBySubject.get(subjId) ?? 0) + units
      );
    }

    dayBreakdowns.push({
      date,
      dayOfWeek: dow,
      items,
      totalExpectedUnits,
    });
  }

  const totalAllUnits = dayBreakdowns.reduce((acc, d) => acc + d.totalExpectedUnits, 0);

  const subjectImpacts: LeaveSubjectImpact[] = subjects.map((subject) => {
    const stats = computeSubjectStats(subject, events);
    const extra = additionalAbsencesBySubject.get(subject.id) ?? 0;
    const predictedPresent = stats.present;
    const predictedTotal = stats.total + extra;
    const predictedPercentage = roundPercentage(predictedPresent, predictedTotal);
    const healthAfter = classifyHealth(
      predictedPresent,
      predictedTotal,
      subject.targetPercentage
    );

    let ruleNote = 'No classes on selected dates';
    if (extra > 0) {
      if (subject.countingRule === 'one_per_day') {
        ruleNote = `+${extra} unit${extra > 1 ? 's' : ''} (1/day rule)`;
      } else if (subject.countingRule === 'manual') {
        ruleNote = `+${extra} est. unit${extra > 1 ? 's' : ''} (manual rule)`;
      } else {
        ruleNote = `+${extra} period${extra > 1 ? 's' : ''} (every period counts)`;
      }
    }

    return {
      subject,
      currentPresent: stats.present,
      currentTotal: stats.total,
      currentPercentage: stats.percentage,
      expectedAdditionalAbsences: extra,
      predictedPresent,
      predictedTotal,
      predictedPercentage,
      healthAfter,
      ruleNote,
    };
  });

  const affectedImpacts = subjectImpacts.filter((i) => i.expectedAdditionalAbsences > 0);

  if (totalAllUnits === 0) {
    return {
      selectedDates: uniqueDates,
      dayBreakdowns,
      subjectImpacts,
      overallResult: 'safe',
      summaryText: 'No scheduled classes fall on the selected dates.',
    };
  }

  const riskSubjects = affectedImpacts.filter((i) => i.healthAfter === 'critical');
  const cautionSubjects = affectedImpacts.filter((i) => i.healthAfter === 'warning');

  if (riskSubjects.length > 0) {
    const names = riskSubjects.map((r) => r.subject.name).join(', ');
    return {
      selectedDates: uniqueDates,
      dayBreakdowns,
      subjectImpacts,
      overallResult: 'risk',
      summaryText: `Risk: Taking leave puts ${names} below the required target.`,
    };
  }

  if (cautionSubjects.length > 0) {
    const names = cautionSubjects.map((c) => c.subject.name).join(', ');
    return {
      selectedDates: uniqueDates,
      dayBreakdowns,
      subjectImpacts,
      overallResult: 'caution',
      summaryText: `Caution: ${names} will have very little buffer left after this leave.`,
    };
  }

  return {
    selectedDates: uniqueDates,
    dayBreakdowns,
    subjectImpacts,
    overallResult: 'safe',
    summaryText: `Safe: All ${affectedImpacts.length} affected subject${affectedImpacts.length === 1 ? '' : 's'} remain comfortably above target.`,
  };
}

export function simulateSafeLeaveDays(
  fromDate: string,
  subjects: Subject[],
  timetable: TimetableSlot[],
  events: ClassEvent[],
  profile: CollegeProfile
): SafeLeaveSimulation {
  if (subjects.length === 0 || timetable.length === 0) {
    return {
      safeDaysCount: 0,
      headline: 'Add subjects and a weekly timetable to see safe leave days.',
      detail: 'Once your weekly schedule is set, Attendly simulates upcoming college days automatically.',
    };
  }

  const baseStats = new Map<string, SubjectStats>(
    subjects.map((s) => [s.id, computeSubjectStats(s, events)])
  );
  const addedAbsences = new Map<string, number>(subjects.map((s) => [s.id, 0]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const regularSet = new Set(profile.regularDays);

  let safeDaysCount = 0;
  const maxDaysToScan = 60;

  for (let offset = 1; offset <= maxDaysToScan; offset++) {
    const candidateDate = addDaysISO(fromDate, offset);
    if (profile.semesterEndDate && candidateDate > profile.semesterEndDate) {
      break;
    }

    const dow = getDayOfWeek(candidateDate);
    if (!regularSet.has(dow)) continue;

    const daySlots = timetable.filter(
      (slot) => slot.dayOfWeek === dow && subjectMap.has(slot.subjectId)
    );
    if (daySlots.length === 0) continue;

    // Group by subject for this day
    const slotsBySubject = new Map<string, TimetableSlot[]>();
    for (const slot of daySlots) {
      const list = slotsBySubject.get(slot.subjectId) ?? [];
      list.push(slot);
      slotsBySubject.set(slot.subjectId, list);
    }

    let firstUnsafe:
      | {
          subject: Subject;
          currentPct: number | null;
          projectedPctOnNextDay: number;
          alreadyBelowTarget: boolean;
        }
      | undefined;

    for (const [subjId, slots] of slotsBySubject.entries()) {
      const subj = subjectMap.get(subjId)!;
      const stats = baseStats.get(subjId)!;
      const { units } = getExpectedUnitsForSubjectOnDay(subj, slots);
      if (units <= 0) continue;

      const prevExtra = addedAbsences.get(subjId) ?? 0;
      const nextTotal = stats.total + prevExtra + units;
      const nextPct = roundPercentage(stats.present, nextTotal) ?? 0;

      if (!isAtOrAboveTarget(stats.present, nextTotal, subj.targetPercentage)) {
        const alreadyBelow = stats.health === 'critical';
        if (
          !firstUnsafe ||
          subj.targetPercentage - nextPct >
            firstUnsafe.subject.targetPercentage - firstUnsafe.projectedPctOnNextDay
        ) {
          firstUnsafe = {
            subject: subj,
            currentPct: stats.percentage,
            projectedPctOnNextDay: nextPct,
            alreadyBelowTarget: alreadyBelow,
          };
        }
      }
    }

    if (firstUnsafe) {
      const nextDayLabel = formatDisplayDate(candidateDate);
      if (safeDaysCount === 0) {
        if (firstUnsafe.alreadyBelowTarget) {
          return {
            safeDaysCount: 0,
            nextUnsafeDate: candidateDate,
            limitingSubject: firstUnsafe,
            headline: `Avoid taking leave on ${nextDayLabel}.`,
            detail: `${firstUnsafe.subject.name} is already at ${firstUnsafe.currentPct ?? 0}% (below ${firstUnsafe.subject.targetPercentage}%). Missing ${nextDayLabel} may drop it to ${firstUnsafe.projectedPctOnNextDay}%.`,
          };
        }
        return {
          safeDaysCount: 0,
          nextUnsafeDate: candidateDate,
          limitingSubject: firstUnsafe,
          headline: `Taking leave on ${nextDayLabel} may put ${firstUnsafe.subject.name} below ${firstUnsafe.subject.targetPercentage}%.`,
          detail: `Your next college day (${nextDayLabel}) has ${firstUnsafe.subject.name}, which could drop from ${firstUnsafe.currentPct ?? 100}% to ${firstUnsafe.projectedPctOnNextDay}%.`,
        };
      }

      const ordinal =
        safeDaysCount === 1
          ? 'A second day'
          : safeDaysCount === 2
            ? 'A third day'
            : `Day ${safeDaysCount + 1}`;
      return {
        safeDaysCount,
        nextUnsafeDate: candidateDate,
        limitingSubject: firstUnsafe,
        headline: `You can safely take leave for ${safeDaysCount} college day${safeDaysCount === 1 ? '' : 's'} based on your current timetable.`,
        detail: `${ordinal} (${nextDayLabel}) may reduce ${firstUnsafe.subject.name} to ${firstUnsafe.projectedPctOnNextDay}% (below ${firstUnsafe.subject.targetPercentage}%).`,
      };
    }

    // Safe day: commit units
    for (const [subjId, slots] of slotsBySubject.entries()) {
      const subj = subjectMap.get(subjId)!;
      const { units } = getExpectedUnitsForSubjectOnDay(subj, slots);
      addedAbsences.set(subjId, (addedAbsences.get(subjId) ?? 0) + units);
    }
    safeDaysCount += 1;
  }

  if (safeDaysCount === 0) {
    return {
      safeDaysCount: 0,
      headline: 'No upcoming scheduled college days found.',
      detail: 'Check your regular college days or semester end date in Settings.',
    };
  }

  return {
    safeDaysCount,
    headline: `You can safely take leave for ${safeDaysCount}+ college days.`,
    detail: 'None of your scheduled subjects fall below target within the simulated window.',
  };
}

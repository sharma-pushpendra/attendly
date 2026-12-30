import { describe, expect, it } from 'vitest';
import { createEmptyAttendlyData, validateAndNormalizeBackup } from '../storage/localStore';
import type { ClassEvent, CollegeProfile, Subject, TimetableSlot } from '../types/attendly';
import {
  computeOfficialCorrectionOffsets,
  computeRecoveryNeededCount,
  computeSafeMissCount,
  computeSubjectStats,
  evaluateLeavePlan,
  getScheduledActionGroupsForDate,
  simulateSafeLeaveDays,
} from './attendance';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: 'sub-1',
    name: 'Physics',
    teacherName: 'Dr. Iyer',
    code: 'PH201',
    type: 'Theory',
    targetPercentage: 75,
    countingRule: 'per_period',
    anchorOffsetPresent: 0,
    anchorOffsetTotal: 0,
    createdAt: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

describe('Attendly attendance calculation engine', () => {
  it('matches prompt Physics safe-miss example (18/22 = 81.8%, skip 2)', () => {
    const physics = makeSubject({
      id: 'phy',
      name: 'Physics',
      anchorOffsetPresent: 18,
      anchorOffsetTotal: 22,
      targetPercentage: 75,
    });
    const stats = computeSubjectStats(physics, []);
    expect(stats.percentage).toBe(81.8);
    expect(stats.safeMissCount).toBe(2);
    expect(stats.health).toBe('safe');
    expect(computeSafeMissCount(18, 22, 75)).toBe(2);
  });

  it('matches prompt Mathematics recovery example (17/24 = 70.8%, attend 4)', () => {
    const math = makeSubject({
      id: 'math',
      name: 'Mathematics',
      anchorOffsetPresent: 17,
      anchorOffsetTotal: 24,
      targetPercentage: 75,
    });
    const stats = computeSubjectStats(math, []);
    expect(stats.percentage).toBe(70.8);
    expect(stats.recoveryNeededCount).toBe(4);
    expect(stats.health).toBe('critical');
    expect(computeRecoveryNeededCount(17, 24, 75)).toBe(4);
  });

  it('does NOT count replacement class toward Physics by default', () => {
    const math = makeSubject({ id: 'math', name: 'Maths', anchorOffsetPresent: 10, anchorOffsetTotal: 15 });
    const phy = makeSubject({ id: 'phy', name: 'Physics', anchorOffsetPresent: 10, anchorOffsetTotal: 12 });

    const events: ClassEvent[] = [
      // Physics regular lecture
      {
        id: 'ev-1',
        date: '2026-11-28',
        subjectId: 'phy',
        status: 'present',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: 1,
        affectsOfficialTotals: true,
        createdAt: '2026-11-28T09:00:00Z',
        updatedAt: '2026-11-28T09:00:00Z',
      },
      // Maths period taken by Physics teacher as replacement (default: NOT counted)
      {
        id: 'ev-2',
        date: '2026-11-28',
        subjectId: 'math',
        status: 'replacement',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        replacementInfo: {
          originalSubjectId: 'math',
          replacementTeacherName: 'Physics Teacher',
          replacementSubjectId: 'phy',
          replacementSubjectName: 'Physics',
          countedForReplacementSubject: false,
        },
        affectsOfficialTotals: true,
        createdAt: '2026-11-28T10:00:00Z',
        updatedAt: '2026-11-28T10:00:00Z',
      },
    ];

    const phyStats = computeSubjectStats(phy, events);
    const mathStats = computeSubjectStats(math, events);
    expect(phyStats.present).toBe(11);
    expect(phyStats.total).toBe(13);
    expect(mathStats.present).toBe(10);
    expect(mathStats.total).toBe(15);
  });

  it('counts replacement class for replacement subject ONLY when explicitly confirmed', () => {
    const math = makeSubject({ id: 'math', name: 'Maths', anchorOffsetPresent: 10, anchorOffsetTotal: 15 });
    const phy = makeSubject({ id: 'phy', name: 'Physics', anchorOffsetPresent: 10, anchorOffsetTotal: 12 });

    const events: ClassEvent[] = [
      {
        id: 'ev-rep-confirmed',
        date: '2026-11-28',
        subjectId: 'math',
        status: 'replacement',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: 1,
        replacementInfo: {
          originalSubjectId: 'math',
          replacementTeacherName: 'Physics Teacher',
          replacementSubjectId: 'phy',
          replacementSubjectName: 'Physics',
          countedForReplacementSubject: true,
          attendanceOutcome: 'present',
        },
        affectsOfficialTotals: true,
        createdAt: '2026-11-28T10:00:00Z',
        updatedAt: '2026-11-28T10:00:00Z',
      },
    ];

    const phyStats = computeSubjectStats(phy, events);
    const mathStats = computeSubjectStats(math, events);
    expect(phyStats.present).toBe(11);
    expect(phyStats.total).toBe(13);
    expect(mathStats.present).toBe(10);
    expect(mathStats.total).toBe(15);
  });

  it('excludes cancelled, no_official, and college events from percentages', () => {
    const sub = makeSubject({ id: 'ds', anchorOffsetPresent: 8, anchorOffsetTotal: 10 });
    const events: ClassEvent[] = [
      {
        id: 'e1',
        date: '2026-11-25',
        subjectId: 'ds',
        status: 'cancelled',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        affectsOfficialTotals: true,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'e2',
        date: '2026-11-26',
        subjectId: 'ds',
        status: 'no_official',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        affectsOfficialTotals: true,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'e3',
        date: '2026-11-27',
        status: 'event',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        eventTitle: 'Auditorium Orientation',
        affectsOfficialTotals: true,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const stats = computeSubjectStats(sub, events);
    expect(stats.present).toBe(8);
    expect(stats.total).toBe(10);
  });

  it('groups same-day periods when countingRule is one_per_day', () => {
    const os = makeSubject({ id: 'os', name: 'OS', countingRule: 'one_per_day' });
    const timetable: TimetableSlot[] = [
      { id: 't1', subjectId: 'os', dayOfWeek: 2, startTime: '09:00', endTime: '10:00', repeatsWeekly: true },
      { id: 't2', subjectId: 'os', dayOfWeek: 2, startTime: '10:00', endTime: '11:00', repeatsWeekly: true },
    ];
    // 2026-11-24 is a Tuesday
    const groups = getScheduledActionGroupsForDate('2026-11-24', [os], timetable, []);
    expect(groups).toHaveLength(1);
    expect(groups[0].isGroupedOnePerDay).toBe(true);
    expect(groups[0].slots).toHaveLength(2);
  });

  it('applies official attendance correction offsets accurately', () => {
    const events: ClassEvent[] = [
      {
        id: 'e1',
        date: '2026-11-25',
        subjectId: 's1',
        status: 'present',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: 1,
        affectsOfficialTotals: true,
        createdAt: '',
        updatedAt: '',
      },
    ];
    const offsets = computeOfficialCorrectionOffsets('s1', events, 25, 32);
    const updated = makeSubject({
      id: 's1',
      anchorOffsetPresent: offsets.anchorOffsetPresent,
      anchorOffsetTotal: offsets.anchorOffsetTotal,
    });
    const stats = computeSubjectStats(updated, events);
    expect(stats.present).toBe(25);
    expect(stats.total).toBe(32);
  });

  it('evaluates leave plan respecting per_period vs one_per_day rules', () => {
    const sPer = makeSubject({
      id: 'math',
      name: 'Math',
      countingRule: 'per_period',
      anchorOffsetPresent: 18,
      anchorOffsetTotal: 22,
      targetPercentage: 75,
    });
    const sDay = makeSubject({
      id: 'lab',
      name: 'Lab',
      countingRule: 'one_per_day',
      anchorOffsetPresent: 10,
      anchorOffsetTotal: 12,
      targetPercentage: 75,
    });
    const timetable: TimetableSlot[] = [
      // Tuesday (2): 2 math periods + 2 lab periods
      { id: 'm1', subjectId: 'math', dayOfWeek: 2, startTime: '09:00', endTime: '10:00', repeatsWeekly: true },
      { id: 'm2', subjectId: 'math', dayOfWeek: 2, startTime: '10:00', endTime: '11:00', repeatsWeekly: true },
      { id: 'l1', subjectId: 'lab', dayOfWeek: 2, startTime: '14:00', endTime: '15:00', repeatsWeekly: true },
      { id: 'l2', subjectId: 'lab', dayOfWeek: 2, startTime: '15:00', endTime: '16:00', repeatsWeekly: true },
    ];

    const plan = evaluateLeavePlan(['2026-12-01'], [sPer, sDay], timetable, []);
    const mathImpact = plan.subjectImpacts.find((i) => i.subject.id === 'math')!;
    const labImpact = plan.subjectImpacts.find((i) => i.subject.id === 'lab')!;

    expect(mathImpact.expectedAdditionalAbsences).toBe(2); // per_period
    expect(labImpact.expectedAdditionalAbsences).toBe(1);  // one_per_day
    expect(mathImpact.predictedTotal).toBe(24); // 18/24 = 75.0%
    expect(labImpact.predictedTotal).toBe(13);  // 10/13 = 76.9%
  });

  it('simulates safe leave days and identifies limiting subject', () => {
    const math = makeSubject({
      id: 'math',
      name: 'Mathematics',
      anchorOffsetPresent: 18,
      anchorOffsetTotal: 22, // can miss 2 classes -> 18/24 = 75%
      targetPercentage: 75,
    });
    const timetable: TimetableSlot[] = [
      { id: 't1', subjectId: 'math', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', repeatsWeekly: true },
      { id: 't2', subjectId: 'math', dayOfWeek: 2, startTime: '09:00', endTime: '10:00', repeatsWeekly: true },
      { id: 't3', subjectId: 'math', dayOfWeek: 3, startTime: '09:00', endTime: '10:00', repeatsWeekly: true },
    ];
    const profile: CollegeProfile = {
      collegeName: '',
      semesterName: '',
      semesterStartDate: '',
      semesterEndDate: '',
      defaultTargetPercentage: 75,
      regularDays: [1, 2, 3, 4, 5, 6],
    };

    // From Sunday 2026-11-29 -> Mon (1 miss), Tue (2 misses), Wed (3rd miss drops below 75%)
    const sim = simulateSafeLeaveDays('2026-11-29', [math], timetable, [], profile);
    expect(sim.safeDaysCount).toBe(2);
    expect(sim.limitingSubject?.subject.name).toBe('Mathematics');
  });

  it('creates clean empty data and round-trips through backup validation', () => {
    const empty = createEmptyAttendlyData();
    const json = JSON.stringify(empty);
    const restored = validateAndNormalizeBackup(JSON.parse(json));
    expect(restored.appName).toBe('Attendly');
    expect(restored.packageId).toBe('com.pushpendra.attendly');
    expect(restored.subjects.length).toBe(0);
  });

  it('handles duty_leave and medical_leave according to isOfficiallyCounted policy', () => {
    const sub = makeSubject({ id: 'dl-sub', targetPercentage: 75 });
    const events: ClassEvent[] = [
      {
        id: 'e1',
        date: '2026-11-10',
        subjectId: 'dl-sub',
        affectsOfficialTotals: true,
        status: 'present',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: 1,
        createdAt: '2026-11-10T09:00:00Z',
        updatedAt: '2026-11-10T09:00:00Z',
      },
      {
        id: 'e2',
        date: '2026-11-11',
        subjectId: 'dl-sub',
        affectsOfficialTotals: true,
        status: 'duty_leave',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: 1,
        createdAt: '2026-11-11T09:00:00Z',
        updatedAt: '2026-11-11T09:00:00Z',
      },
      {
        id: 'e3',
        date: '2026-11-12',
        subjectId: 'dl-sub',
        affectsOfficialTotals: true,
        status: 'medical_leave',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        createdAt: '2026-11-12T09:00:00Z',
        updatedAt: '2026-11-12T09:00:00Z',
      },
    ];
    const stats = computeSubjectStats(sub, events);
    expect(stats.present).toBe(2);
    expect(stats.total).toBe(2);
    expect(stats.percentage).toBe(100);
  });

  it('handles 0/0 unstarted subjects and 100% target safely without NaN', () => {
    const emptySub = makeSubject({ id: 'empty', targetPercentage: 75 });
    const emptyStats = computeSubjectStats(emptySub, []);
    expect(emptyStats.percentage).toBeNull();
    expect(emptyStats.health).toBe('unstarted');
    expect(emptyStats.safeMissCount).toBe(0);
    expect(emptyStats.recoveryNeededCount).toBe(0);

    const strictSub = makeSubject({ id: 'strict', targetPercentage: 100, anchorOffsetPresent: 4, anchorOffsetTotal: 5 });
    const strictStats = computeSubjectStats(strictSub, []);
    expect(strictStats.percentage).toBe(80);
    expect(strictStats.health).toBe('critical');
    expect(strictStats.recoveryNeededCount).toBe(Infinity);
  });
});

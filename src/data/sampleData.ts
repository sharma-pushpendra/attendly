import { computeOfficialCorrectionOffsets } from '../engine/attendance';
import {
  APP_META,
  type AttendlyData,
  type ClassEvent,
  type OfficialCorrection,
  type Subject,
  type TimetableSlot,
} from '../types/attendly';
import { addDaysISO, getDayOfWeek, getTodayISO } from '../utils/dates';

export function createSampleData(darkMode = false): AttendlyData {
  const today = getTodayISO();
  const nowIso = new Date().toISOString();

  const subjectsBase: Omit<Subject, 'anchorOffsetPresent' | 'anchorOffsetTotal'>[] = [
    {
      id: 'sub-ds',
      name: 'Data Structures',
      teacherName: 'Dr. Ananya Sharma',
      code: 'CS301',
      type: 'Theory',
      targetPercentage: 75,
      countingRule: 'per_period',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 'sub-math',
      name: 'Mathematics',
      teacherName: 'Prof. Rajesh Verma',
      code: 'MA301',
      type: 'Theory',
      targetPercentage: 75,
      countingRule: 'per_period',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 'sub-phy',
      name: 'Physics',
      teacherName: 'Dr. Nandini Iyer',
      code: 'PH201',
      type: 'Theory',
      targetPercentage: 75,
      countingRule: 'per_period',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 'sub-os',
      name: 'Operating Systems',
      teacherName: 'Prof. Siddharth Nair',
      code: 'CS304',
      type: 'Theory',
      targetPercentage: 75,
      countingRule: 'one_per_day',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 'sub-dbms-lab',
      name: 'DBMS Lab',
      teacherName: 'Mr. Karan Patel',
      code: 'CS305L',
      type: 'Lab',
      targetPercentage: 80,
      countingRule: 'one_per_day',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
    {
      id: 'sub-comm',
      name: 'Technical Communication',
      teacherName: 'Ms. Priya Rao',
      code: 'HS302',
      type: 'Tutorial',
      targetPercentage: 75,
      countingRule: 'manual',
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    },
  ];

  const timetable: TimetableSlot[] = [
    // Monday (1)
    { id: 'tt-mon-1', subjectId: 'sub-math', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', roomNumber: 'LH-204', repeatsWeekly: true },
    { id: 'tt-mon-2', subjectId: 'sub-ds', dayOfWeek: 1, startTime: '10:00', endTime: '11:00', roomNumber: 'LH-102', repeatsWeekly: true },
    { id: 'tt-mon-3', subjectId: 'sub-phy', dayOfWeek: 1, startTime: '11:15', endTime: '12:15', roomNumber: 'PH-02', repeatsWeekly: true },
    { id: 'tt-mon-4', subjectId: 'sub-dbms-lab', dayOfWeek: 1, startTime: '14:00', endTime: '15:00', roomNumber: 'Lab-3', repeatsWeekly: true },
    { id: 'tt-mon-5', subjectId: 'sub-dbms-lab', dayOfWeek: 1, startTime: '15:00', endTime: '16:00', roomNumber: 'Lab-3', repeatsWeekly: true },

    // Tuesday (2)
    { id: 'tt-tue-1', subjectId: 'sub-os', dayOfWeek: 2, startTime: '09:00', endTime: '10:00', roomNumber: 'LH-105', repeatsWeekly: true },
    { id: 'tt-tue-2', subjectId: 'sub-os', dayOfWeek: 2, startTime: '10:00', endTime: '11:00', roomNumber: 'LH-105', repeatsWeekly: true },
    { id: 'tt-tue-3', subjectId: 'sub-math', dayOfWeek: 2, startTime: '11:15', endTime: '12:15', roomNumber: 'LH-204', repeatsWeekly: true },
    { id: 'tt-tue-4', subjectId: 'sub-comm', dayOfWeek: 2, startTime: '13:30', endTime: '14:30', roomNumber: 'TR-11', repeatsWeekly: true },

    // Wednesday (3)
    { id: 'tt-wed-1', subjectId: 'sub-phy', dayOfWeek: 3, startTime: '09:00', endTime: '10:00', roomNumber: 'PH-02', repeatsWeekly: true },
    { id: 'tt-wed-2', subjectId: 'sub-ds', dayOfWeek: 3, startTime: '10:00', endTime: '11:00', roomNumber: 'LH-102', repeatsWeekly: true },
    { id: 'tt-wed-3', subjectId: 'sub-math', dayOfWeek: 3, startTime: '11:15', endTime: '12:15', roomNumber: 'LH-204', repeatsWeekly: true },
    { id: 'tt-wed-4', subjectId: 'sub-os', dayOfWeek: 3, startTime: '14:00', endTime: '15:00', roomNumber: 'LH-105', repeatsWeekly: true },

    // Thursday (4)
    { id: 'tt-thu-1', subjectId: 'sub-ds', dayOfWeek: 4, startTime: '09:00', endTime: '10:00', roomNumber: 'LH-102', repeatsWeekly: true },
    { id: 'tt-thu-2', subjectId: 'sub-os', dayOfWeek: 4, startTime: '10:00', endTime: '11:00', roomNumber: 'LH-105', repeatsWeekly: true },
    { id: 'tt-thu-3', subjectId: 'sub-os', dayOfWeek: 4, startTime: '11:15', endTime: '12:15', roomNumber: 'LH-105', repeatsWeekly: true },
    { id: 'tt-thu-4', subjectId: 'sub-dbms-lab', dayOfWeek: 4, startTime: '14:00', endTime: '15:00', roomNumber: 'Lab-3', repeatsWeekly: true },
    { id: 'tt-thu-5', subjectId: 'sub-dbms-lab', dayOfWeek: 4, startTime: '15:00', endTime: '16:00', roomNumber: 'Lab-3', repeatsWeekly: true },

    // Friday (5)
    { id: 'tt-fri-1', subjectId: 'sub-math', dayOfWeek: 5, startTime: '09:00', endTime: '10:00', roomNumber: 'LH-204', repeatsWeekly: true },
    { id: 'tt-fri-2', subjectId: 'sub-phy', dayOfWeek: 5, startTime: '10:00', endTime: '11:00', roomNumber: 'PH-02', repeatsWeekly: true },
    { id: 'tt-fri-3', subjectId: 'sub-ds', dayOfWeek: 5, startTime: '11:15', endTime: '12:15', roomNumber: 'LH-102', repeatsWeekly: true },
    { id: 'tt-fri-4', subjectId: 'sub-comm', dayOfWeek: 5, startTime: '13:30', endTime: '14:30', roomNumber: 'TR-11', repeatsWeekly: true },

    // Saturday (6)
    { id: 'tt-sat-1', subjectId: 'sub-phy', dayOfWeek: 6, startTime: '09:30', endTime: '10:30', roomNumber: 'PH-02', repeatsWeekly: true },
    { id: 'tt-sat-2', subjectId: 'sub-ds', dayOfWeek: 6, startTime: '10:30', endTime: '11:30', roomNumber: 'LH-102', repeatsWeekly: true },
    { id: 'tt-sat-3', subjectId: 'sub-math', dayOfWeek: 6, startTime: '11:30', endTime: '12:30', roomNumber: 'LH-204', repeatsWeekly: true },
  ];

  // Build rich past history over the last 7 college days
  const events: ClassEvent[] = [];
  let eventSeq = 1;

  for (let offset = 1; offset <= 7; offset++) {
    const date = addDaysISO(today, -offset);
    const dow = getDayOfWeek(date);
    if (dow === 0) continue;

    const slots = timetable.filter((t) => t.dayOfWeek === dow);
    if (slots.length === 0) continue;

    if (offset === 3) {
      // College Event day example
      events.push({
        id: `ev-sample-${eventSeq++}`,
        date,
        status: 'event',
        isOfficiallyCounted: false,
        officialUnitsTotal: 0,
        officialUnitsPresent: 0,
        eventTitle: 'Annual Tech Symposium — Auditorium',
        exclusionReason: 'College event / auditorium session (not counted toward subject totals)',
        affectsOfficialTotals: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    const handledOnePerDay = new Set<string>();
    for (const slot of slots) {
      const subj = subjectsBase.find((s) => s.id === slot.subjectId)!;
      if (subj.countingRule === 'one_per_day') {
        if (handledOnePerDay.has(subj.id)) continue;
        handledOnePerDay.add(subj.id);
        const sameDaySlotIds = slots.filter((s) => s.subjectId === subj.id).map((s) => s.id);
        const isAbsent = offset === 2 && subj.id === 'sub-os';
        events.push({
          id: `ev-sample-${eventSeq++}`,
          date,
          timetableSlotId: slot.id,
          groupedSlotIds: sameDaySlotIds,
          subjectId: subj.id,
          status: isAbsent ? 'absent' : 'present',
          isOfficiallyCounted: true,
          officialUnitsTotal: 1,
          officialUnitsPresent: isAbsent ? 0 : 1,
          affectsOfficialTotals: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        continue;
      }

      if (offset === 1 && slot.subjectId === 'sub-math') {
        // Replacement class example: Maths replaced by Physics teacher (NOT counted for Physics)
        events.push({
          id: `ev-sample-${eventSeq++}`,
          date,
          timetableSlotId: slot.id,
          subjectId: slot.subjectId,
          status: 'replacement',
          isOfficiallyCounted: false,
          officialUnitsTotal: 0,
          officialUnitsPresent: 0,
          replacementInfo: {
            originalSubjectId: 'sub-math',
            replacementTeacherName: 'Dr. Nandini Iyer',
            replacementSubjectId: 'sub-phy',
            replacementSubjectName: 'Physics',
            countedForReplacementSubject: false,
            attendanceOutcome: 'present',
          },
          exclusionReason:
            'Replacement period taken by Physics faculty — not counted as official Physics or Maths unit.',
          affectsOfficialTotals: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        continue;
      }

      if (offset === 4 && slot.subjectId === 'sub-phy') {
        events.push({
          id: `ev-sample-${eventSeq++}`,
          date,
          timetableSlotId: slot.id,
          subjectId: slot.subjectId,
          status: 'cancelled',
          isOfficiallyCounted: false,
          officialUnitsTotal: 0,
          officialUnitsPresent: 0,
          exclusionReason: 'Class cancelled — faculty on academic duty.',
          affectsOfficialTotals: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        continue;
      }

      if (offset === 2 && slot.subjectId === 'sub-comm') {
        events.push({
          id: `ev-sample-${eventSeq++}`,
          date,
          timetableSlotId: slot.id,
          subjectId: slot.subjectId,
          status: 'no_official',
          isOfficiallyCounted: false,
          officialUnitsTotal: 0,
          officialUnitsPresent: 0,
          exclusionReason: 'Class held, attendance not officially recorded.',
          affectsOfficialTotals: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        continue;
      }

      const isMathAbsent = slot.subjectId === 'sub-math' && (offset === 2 || offset === 5);
      events.push({
        id: `ev-sample-${eventSeq++}`,
        date,
        timetableSlotId: slot.id,
        subjectId: slot.subjectId,
        status: isMathAbsent ? 'absent' : 'present',
        isOfficiallyCounted: true,
        officialUnitsTotal: 1,
        officialUnitsPresent: isMathAbsent ? 0 : 1,
        affectsOfficialTotals: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  // Exact target snapshots so sample numbers are immediately clear and realistic
  const targetTotals: Record<string, { present: number; total: number }> = {
    'sub-ds': { present: 19, total: 23 },       // 82.6% - Safe (skip 2)
    'sub-math': { present: 17, total: 24 },     // 70.8% - Critical (attend 4)
    'sub-phy': { present: 18, total: 22 },      // 81.8% - Safe (skip 2)
    'sub-os': { present: 16, total: 21 },       // 76.2% - Warning (0 safe skips)
    'sub-dbms-lab': { present: 10, total: 12 }, // 83.3% - Safe (target 80%)
    'sub-comm': { present: 9, total: 11 },      // 81.8% - Safe (manual rule)
  };

  const subjects: Subject[] = subjectsBase.map((s) => {
    const target = targetTotals[s.id];
    const offsets = computeOfficialCorrectionOffsets(
      s.id,
      events,
      target.present,
      target.total
    );
    return {
      ...s,
      anchorOffsetPresent: offsets.anchorOffsetPresent,
      anchorOffsetTotal: offsets.anchorOffsetTotal,
    };
  });

  const corrections: OfficialCorrection[] = [
    {
      id: 'corr-sample-1',
      subjectId: 'sub-math',
      date: addDaysISO(today, -3),
      previousPresent: 16,
      previousTotal: 22,
      newPresent: 17,
      newTotal: 23,
      note: 'Synced with mid-semester college portal register',
      createdAt: nowIso,
    },
  ];

  const startDate = addDaysISO(today, -45);
  const endDate = addDaysISO(today, 60);

  return {
    appName: APP_META.name,
    packageId: APP_META.packageId,
    schemaVersion: APP_META.schemaVersion,
    profile: {
      collegeName: 'National Institute of Technology',
      semesterName: 'B.Tech CSE · Semester 5',
      semesterStartDate: startDate,
      semesterEndDate: endDate,
      defaultTargetPercentage: 75,
      regularDays: [1, 2, 3, 4, 5, 6],
    },
    subjects,
    timetable,
    events,
    corrections,
    settings: {
      darkMode,
      reminders: {
        afterClassReminder: true,
        afterClassTime: '16:30',
        unmarkedReminder: true,
        lowAttendanceAlert: true,
        browserNotificationsEnabled: false,
      },
      onboardingCompleted: true,
      isSampleData: true,
    },
  };
}

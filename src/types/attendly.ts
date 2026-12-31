export const APP_META = {
  name: 'Attendly',
  tagline: 'Smart College Attendance Planner',
  packageId: 'com.pushpendra.attendly',
  version: '2.2.0',
  schemaVersion: 1,
} as const;

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export type CountingRule = 'per_period' | 'one_per_day' | 'manual';

export type SubjectType = 'Theory' | 'Lab' | 'Tutorial' | 'Other';

export type AttendanceHealth = 'safe' | 'warning' | 'critical' | 'unstarted';

export interface CollegeProfile {
  studentName?: string;
  collegeName: string;
  semesterName: string;
  semesterStartDate: string; // YYYY-MM-DD or ''
  semesterEndDate: string; // YYYY-MM-DD or ''
  defaultTargetPercentage: number;
  regularDays: DayOfWeek[];
}

export interface Subject {
  id: string;
  name: string;
  teacherName: string;
  code: string;
  type: SubjectType;
  targetPercentage: number;
  countingRule: CountingRule;
  /**
   * Offset added to summed counted events so official corrections or mid-semester
   * baselines remain exact without deleting historical logs.
   */
  anchorOffsetPresent: number;
  anchorOffsetTotal: number;
  lastOfficialUpdateAt?: string;
  createdAt: string;
}

export interface TimetableSlot {
  id: string;
  subjectId: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  roomNumber?: string;
  teacherOverride?: string;
  repeatsWeekly: boolean;
}

export type ClassEventStatus =
  | 'present'
  | 'absent'
  | 'duty_leave'
  | 'medical_leave'
  | 'no_official'
  | 'cancelled'
  | 'event'
  | 'replacement';

export interface ReplacementInfo {
  originalSubjectId?: string;
  replacementTeacherName: string;
  replacementSubjectId?: string;
  replacementSubjectName?: string;
  countedForReplacementSubject: boolean;
  attendanceOutcome?: 'present' | 'absent';
}

export interface ClassEvent {
  id: string;
  date: string; // YYYY-MM-DD
  timetableSlotId?: string;
  groupedSlotIds?: string[];
  subjectId?: string;
  status: ClassEventStatus;
  isOfficiallyCounted: boolean;
  officialUnitsTotal: number;
  officialUnitsPresent: number;
  replacementInfo?: ReplacementInfo;
  eventTitle?: string;
  exclusionReason?: string;
  note?: string;
  affectsOfficialTotals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OfficialCorrection {
  id: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  previousPresent: number;
  previousTotal: number;
  newPresent: number;
  newTotal: number;
  note?: string;
  createdAt: string;
}

export interface ReminderSettings {
  afterClassReminder: boolean;
  afterClassTime: string; // HH:mm
  classStartReminder?: boolean;
  classStartDelayMinutes?: number; // minutes after class starts (default 5)
  unmarkedReminder: boolean;
  lowAttendanceAlert: boolean;
  browserNotificationsEnabled: boolean;
}

export interface AppSettings {
  darkMode: boolean;
  reminders: ReminderSettings;
  onboardingCompleted: boolean;
  lastBackupAt?: string;
}

export interface AttendlyData {
  appName: typeof APP_META.name;
  packageId: typeof APP_META.packageId;
  schemaVersion: number;
  exportedAt?: string;
  profile: CollegeProfile;
  subjects: Subject[];
  timetable: TimetableSlot[];
  events: ClassEvent[];
  corrections: OfficialCorrection[];
  settings: AppSettings;
}

export interface SubjectStats {
  subject: Subject;
  present: number;
  total: number;
  percentage: number | null; // null when total === 0
  health: AttendanceHealth;
  safeMissCount: number;
  recoveryNeededCount: number;
  actionMessage: string;
}

export interface OverallStats {
  present: number;
  total: number;
  percentage: number | null;
  targetPercentage: number;
  belowTargetSubjects: SubjectStats[];
  warningSubjects: SubjectStats[];
  statusMessage: string;
  health: AttendanceHealth;
}

export interface ScheduledActionGroup {
  groupKey: string;
  date: string;
  subject: Subject;
  slots: TimetableSlot[];
  isGroupedOnePerDay: boolean;
  existingEvent?: ClassEvent;
  /** If one_per_day was manually split into individual slot events on this date */
  splitEvents?: ClassEvent[];
}

export interface LeaveSubjectImpact {
  subject: Subject;
  currentPresent: number;
  currentTotal: number;
  currentPercentage: number | null;
  expectedAdditionalAbsences: number;
  predictedPresent: number;
  predictedTotal: number;
  predictedPercentage: number | null;
  healthAfter: AttendanceHealth;
  ruleNote: string;
}

export interface LeaveDayBreakdown {
  date: string;
  dayOfWeek: DayOfWeek;
  items: {
    subject: Subject;
    slots: TimetableSlot[];
    expectedUnits: number;
    ruleLabel: string;
  }[];
  totalExpectedUnits: number;
}

export interface LeavePlanResult {
  selectedDates: string[];
  dayBreakdowns: LeaveDayBreakdown[];
  subjectImpacts: LeaveSubjectImpact[];
  overallResult: 'safe' | 'caution' | 'risk' | 'none';
  summaryText: string;
}

export interface SafeLeaveSimulation {
  safeDaysCount: number;
  nextUnsafeDate?: string;
  limitingSubject?: {
    subject: Subject;
    currentPct: number | null;
    projectedPctOnNextDay: number;
    alreadyBelowTarget: boolean;
  };
  headline: string;
  detail: string;
}

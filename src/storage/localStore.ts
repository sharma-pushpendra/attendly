import { APP_META, type AttendlyData, type DayOfWeek } from '../types/attendly';

const STORAGE_KEY = 'attendly.local.v1';

export interface StorageAdapter {
  load(): AttendlyData | null;
  save(data: AttendlyData): void;
  clear(): void;
}

export function createEmptyAttendlyData(darkMode = false): AttendlyData {
  return {
    appName: APP_META.name,
    packageId: APP_META.packageId,
    schemaVersion: APP_META.schemaVersion,
    profile: {
      studentName: '',
      collegeName: '',
      semesterName: '',
      semesterStartDate: '',
      semesterEndDate: '',
      defaultTargetPercentage: 75,
      regularDays: [1, 2, 3, 4, 5] as DayOfWeek[],
    },
    subjects: [],
    timetable: [],
    events: [],
    corrections: [],
    settings: {
      darkMode,
      reminders: {
        afterClassReminder: true,
        afterClassTime: '16:30',
        classStartReminder: true,
        classStartDelayMinutes: 5,
        unmarkedReminder: true,
        lowAttendanceAlert: true,
        browserNotificationsEnabled: false,
      },
      onboardingCompleted: false,
    },
  };
}

export function validateAndNormalizeBackup(raw: unknown): AttendlyData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: expected a JSON object.');
  }

  const obj = raw as Record<string, unknown>;
  if (!obj.profile || !Array.isArray(obj.subjects) || !Array.isArray(obj.timetable)) {
    throw new Error('This file does not appear to be a valid Attendly backup.');
  }

  const base = createEmptyAttendlyData();
  const profileObj = obj.profile as Record<string, unknown>;
  const settingsObj = (obj.settings ?? {}) as Record<string, unknown>;
  const remindersObj = (settingsObj.reminders ?? {}) as Record<string, unknown>;

  const normalized: AttendlyData = {
    appName: APP_META.name,
    packageId: APP_META.packageId,
    schemaVersion: APP_META.schemaVersion,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    profile: {
      studentName: typeof profileObj.studentName === 'string' ? profileObj.studentName : '',
      collegeName: String(profileObj.collegeName ?? ''),
      semesterName: String(profileObj.semesterName ?? ''),
      semesterStartDate: String(profileObj.semesterStartDate ?? ''),
      semesterEndDate: String(profileObj.semesterEndDate ?? ''),
      defaultTargetPercentage:
        typeof profileObj.defaultTargetPercentage === 'number'
          ? Math.min(100, Math.max(1, profileObj.defaultTargetPercentage))
          : 75,
      regularDays: Array.isArray(profileObj.regularDays)
        ? (profileObj.regularDays.filter(
            (d): d is DayOfWeek => typeof d === 'number' && d >= 0 && d <= 6
          ) as DayOfWeek[])
        : base.profile.regularDays,
    },
    subjects: obj.subjects as AttendlyData['subjects'],
    timetable: obj.timetable as AttendlyData['timetable'],
    events: Array.isArray(obj.events) ? (obj.events as AttendlyData['events']) : [],
    corrections: Array.isArray(obj.corrections)
      ? (obj.corrections as AttendlyData['corrections'])
      : [],
    settings: {
      darkMode: Boolean(settingsObj.darkMode),
      onboardingCompleted:
        typeof settingsObj.onboardingCompleted === 'boolean'
          ? settingsObj.onboardingCompleted
          : true,
      lastBackupAt:
        typeof settingsObj.lastBackupAt === 'string'
          ? settingsObj.lastBackupAt
          : undefined,
      reminders: {
        afterClassReminder:
          typeof remindersObj.afterClassReminder === 'boolean'
            ? remindersObj.afterClassReminder
            : base.settings.reminders.afterClassReminder,
        afterClassTime:
          typeof remindersObj.afterClassTime === 'string'
            ? remindersObj.afterClassTime
            : base.settings.reminders.afterClassTime,
        classStartReminder:
          typeof remindersObj.classStartReminder === 'boolean'
            ? remindersObj.classStartReminder
            : true,
        classStartDelayMinutes:
          typeof remindersObj.classStartDelayMinutes === 'number'
            ? Math.min(30, Math.max(1, remindersObj.classStartDelayMinutes))
            : 5,
        unmarkedReminder:
          typeof remindersObj.unmarkedReminder === 'boolean'
            ? remindersObj.unmarkedReminder
            : base.settings.reminders.unmarkedReminder,
        lowAttendanceAlert:
          typeof remindersObj.lowAttendanceAlert === 'boolean'
            ? remindersObj.lowAttendanceAlert
            : base.settings.reminders.lowAttendanceAlert,
        browserNotificationsEnabled: Boolean(remindersObj.browserNotificationsEnabled),
      },
    },
  };

  return normalized;
}

export const localStore: StorageAdapter = {
  load(): AttendlyData | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return validateAndNormalizeBackup(JSON.parse(raw));
    } catch {
      return null;
    }
  },

  save(data: AttendlyData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors cleanly without crashing UI
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  },
};

export function buildBackupFilename(dateIso: string): string {
  return `attendly-backup-${dateIso}.json`;
}

export function serializeBackup(data: AttendlyData): string {
  const payload: AttendlyData = {
    ...data,
    appName: APP_META.name,
    packageId: APP_META.packageId,
    schemaVersion: APP_META.schemaVersion,
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

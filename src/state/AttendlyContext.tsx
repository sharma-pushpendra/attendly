import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createSampleData } from '../data/sampleData';
import {
  computeOfficialCorrectionOffsets,
  computeOverallStats,
  computeSubjectStats,
  simulateSafeLeaveDays,
} from '../engine/attendance';
import {
  createEmptyAttendlyData,
  localStore,
  validateAndNormalizeBackup,
} from '../storage/localStore';
import type {
  AttendlyData,
  ClassEvent,
  CollegeProfile,
  CountingRule,
  OfficialCorrection,
  ReminderSettings,
  Subject,
  SubjectStats,
  SubjectType,
  TimetableSlot,
} from '../types/attendly';
import { getTodayISO } from '../utils/dates';

export type ActiveTab = 'home' | 'timetable' | 'plan_leave' | 'history' | 'settings';

export interface ToastNotice {
  id: string;
  message: string;
  undo?: () => void;
}

export interface MarkAttendanceInput {
  date: string;
  subjectId?: string;
  timetableSlotId?: string;
  groupedSlotIds?: string[];
  status: ClassEvent['status'];
  isOfficiallyCounted: boolean;
  officialUnitsTotal?: number;
  officialUnitsPresent?: number;
  replacementInfo?: ClassEvent['replacementInfo'];
  eventTitle?: string;
  exclusionReason?: string;
  note?: string;
  affectsOfficialTotals?: boolean;
  existingEventId?: string;
}

export interface AddSubjectInput {
  name: string;
  teacherName: string;
  code: string;
  type: SubjectType;
  targetPercentage: number;
  countingRule: CountingRule;
  initialPresent: number;
  initialTotal: number;
}

interface AttendlyContextValue {
  data: AttendlyData;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  selectedSubjectId: string | null;
  setSelectedSubjectId: (id: string | null) => void;
  toast: ToastNotice | null;
  dismissToast: () => void;
  showToast: (message: string, undo?: () => void) => void;

  // Derived stats
  subjectStatsList: SubjectStats[];
  overallStats: ReturnType<typeof computeOverallStats>;
  safeLeaveSummary: ReturnType<typeof simulateSafeLeaveDays>;

  // Mutations
  completeOnboarding: (nextData: AttendlyData) => void;
  loadSampleData: () => void;
  startFreshOnboarding: () => void;
  updateProfile: (patch: Partial<CollegeProfile>) => void;
  addSubject: (input: AddSubjectInput) => Subject;
  updateSubject: (
    subjectId: string,
    patch: Partial<
      Pick<
        Subject,
        'name' | 'teacherName' | 'code' | 'type' | 'targetPercentage' | 'countingRule'
      >
    >
  ) => void;
  deleteSubject: (subjectId: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => TimetableSlot;
  updateTimetableSlot: (slotId: string, patch: Partial<Omit<TimetableSlot, 'id'>>) => void;
  deleteTimetableSlot: (slotId: string) => void;
  markAttendance: (input: MarkAttendanceInput) => ClassEvent;
  splitOnePerDayGroup: (date: string, subjectId: string, slotIds: string[]) => void;
  deleteEvent: (eventId: string) => void;
  applyOfficialCorrection: (
    subjectId: string,
    newPresent: number,
    newTotal: number,
    note?: string
  ) => void;
  toggleDarkMode: (value?: boolean) => void;
  updateReminders: (patch: Partial<ReminderSettings>) => void;
  markBackupExported: () => void;
  importBackup: (rawJson: string) => void;
  resetAllData: () => void;
}

const AttendlyContext = createContext<AttendlyContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const AttendlyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [data, setData] = useState<AttendlyData>(() => {
    const saved = localStore.load();
    if (saved) return saved;
    return createEmptyAttendlyData(false);
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    localStore.save(data);
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.settings.darkMode]);

  const showToast = useCallback((message: string, undo?: () => void) => {
    const id = makeId('toast');
    setToast({ id, message, undo });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const todayIso = getTodayISO();

  const subjectStatsList = useMemo(
    () => data.subjects.map((s) => computeSubjectStats(s, data.events)),
    [data.subjects, data.events]
  );

  const overallStats = useMemo(
    () =>
      computeOverallStats(
        data.subjects,
        data.events,
        data.profile.defaultTargetPercentage
      ),
    [data.subjects, data.events, data.profile.defaultTargetPercentage]
  );

  const safeLeaveSummary = useMemo(
    () =>
      simulateSafeLeaveDays(
        todayIso,
        data.subjects,
        data.timetable,
        data.events,
        data.profile
      ),
    [todayIso, data.subjects, data.timetable, data.events, data.profile]
  );

  const completeOnboarding = useCallback((nextData: AttendlyData) => {
    setData({
      ...nextData,
      settings: {
        ...nextData.settings,
        onboardingCompleted: true,
      },
    });
    setActiveTab('home');
    setSelectedSubjectId(null);
  }, []);

  const loadSampleData = useCallback(() => {
    setData((prev) => createSampleData(prev.settings.darkMode));
    setActiveTab('home');
    setSelectedSubjectId(null);
    showToast('Loaded sample semester data in Attendly.');
  }, [showToast]);

  const startFreshOnboarding = useCallback(() => {
    setData((prev) => createEmptyAttendlyData(prev.settings.darkMode));
    setSelectedSubjectId(null);
    setActiveTab('home');
  }, []);

  const updateProfile = useCallback((patch: Partial<CollegeProfile>) => {
    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const addSubject = useCallback((input: AddSubjectInput): Subject => {
    const nowIso = new Date().toISOString();
    const subject: Subject = {
      id: makeId('sub'),
      name: input.name.trim(),
      teacherName: input.teacherName.trim(),
      code: input.code.trim(),
      type: input.type,
      targetPercentage: input.targetPercentage,
      countingRule: input.countingRule,
      anchorOffsetPresent: Math.max(0, input.initialPresent),
      anchorOffsetTotal: Math.max(input.initialPresent, input.initialTotal),
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    };
    setData((prev) => ({
      ...prev,
      subjects: [...prev.subjects, subject],
    }));
    return subject;
  }, []);

  const updateSubject = useCallback(
    (
      subjectId: string,
      patch: Partial<
        Pick<
          Subject,
          'name' | 'teacherName' | 'code' | 'type' | 'targetPercentage' | 'countingRule'
        >
      >
    ) => {
      setData((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId ? { ...s, ...patch } : s
        ),
      }));
    },
    []
  );

  const deleteSubject = useCallback((subjectId: string) => {
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== subjectId),
      timetable: prev.timetable.filter((t) => t.subjectId !== subjectId),
      events: prev.events.filter((e) => e.subjectId !== subjectId),
      corrections: prev.corrections.filter((c) => c.subjectId !== subjectId),
    }));
    setSelectedSubjectId((curr) => (curr === subjectId ? null : curr));
  }, []);

  const addTimetableSlot = useCallback((slot: Omit<TimetableSlot, 'id'>): TimetableSlot => {
    const created: TimetableSlot = { ...slot, id: makeId('tt') };
    setData((prev) => ({
      ...prev,
      timetable: [...prev.timetable, created],
    }));
    return created;
  }, []);

  const updateTimetableSlot = useCallback(
    (slotId: string, patch: Partial<Omit<TimetableSlot, 'id'>>) => {
      setData((prev) => ({
        ...prev,
        timetable: prev.timetable.map((t) =>
          t.id === slotId ? { ...t, ...patch } : t
        ),
      }));
    },
    []
  );

  const deleteTimetableSlot = useCallback((slotId: string) => {
    setData((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((t) => t.id !== slotId),
    }));
  }, []);

  const markAttendance = useCallback(
    (input: MarkAttendanceInput): ClassEvent => {
      const nowIso = new Date().toISOString();
      const totalUnits = input.isOfficiallyCounted
        ? input.officialUnitsTotal ?? 1
        : 0;
      const presentUnits = input.isOfficiallyCounted
        ? input.officialUnitsPresent ??
          (input.status === 'present' ||
          (input.status === 'replacement' &&
            input.replacementInfo?.countedForReplacementSubject &&
            input.replacementInfo.attendanceOutcome !== 'absent')
            ? totalUnits
            : 0)
        : 0;

      let previousEventsSnapshot: ClassEvent[] | null = null;
      const createdId = input.existingEventId ?? makeId('ev');

      const nextEvent: ClassEvent = {
        id: createdId,
        date: input.date,
        timetableSlotId: input.timetableSlotId,
        groupedSlotIds: input.groupedSlotIds,
        subjectId: input.subjectId,
        status: input.status,
        isOfficiallyCounted: input.isOfficiallyCounted,
        officialUnitsTotal: totalUnits,
        officialUnitsPresent: presentUnits,
        replacementInfo: input.replacementInfo,
        eventTitle: input.eventTitle,
        exclusionReason: input.exclusionReason,
        note: input.note,
        affectsOfficialTotals: input.affectsOfficialTotals ?? true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setData((prev) => {
        previousEventsSnapshot = prev.events;
        const exists = prev.events.some((e) => e.id === createdId);
        let updatedEvents: ClassEvent[];
        if (exists) {
          updatedEvents = prev.events.map((e) =>
            e.id === createdId ? { ...nextEvent, createdAt: e.createdAt } : e
          );
        } else {
          // If marking a grouped one_per_day event, remove any conflicting ungrouped events for same subject/slots on same day
          const filtered = input.groupedSlotIds?.length
            ? prev.events.filter(
                (e) =>
                  !(
                    e.date === input.date &&
                    e.timetableSlotId &&
                    input.groupedSlotIds!.includes(e.timetableSlotId)
                  )
              )
            : prev.events;
          updatedEvents = [nextEvent, ...filtered];
        }
        return { ...prev, events: updatedEvents };
      });

      const statusLabel: Record<ClassEvent['status'], string> = {
        present: 'Marked Present',
        absent: 'Marked Absent',
        no_official: 'Marked No Official Attendance',
        cancelled: 'Marked Cancelled',
        event: 'Saved College Event',
        replacement: 'Saved Replacement Class',
      };

      showToast(statusLabel[input.status], () => {
        if (previousEventsSnapshot) {
          setData((curr) => ({ ...curr, events: previousEventsSnapshot! }));
        }
      });

      return nextEvent;
    },
    [showToast]
  );

  const splitOnePerDayGroup = useCallback(
    (date: string, subjectId: string, slotIds: string[]) => {
      const nowIso = new Date().toISOString();
      setData((prev) => {
        const withoutGrouped = prev.events.filter(
          (e) =>
            !(
              e.date === date &&
              e.subjectId === subjectId &&
              e.groupedSlotIds &&
              e.groupedSlotIds.length > 1
            )
        );
        // Seed placeholder individual events if none exist so UI splits them cleanly
        const existingSlotIds = new Set(
          withoutGrouped
            .filter((e) => e.date === date && e.timetableSlotId)
            .map((e) => e.timetableSlotId!)
        );
        const placeholders: ClassEvent[] = slotIds
          .filter((sid) => !existingSlotIds.has(sid))
          .map((sid) => ({
            id: makeId('ev'),
            date,
            timetableSlotId: sid,
            subjectId,
            status: 'no_official',
            isOfficiallyCounted: false,
            officialUnitsTotal: 0,
            officialUnitsPresent: 0,
            exclusionReason: 'Split from 1-unit/day group — choose attendance per period.',
            affectsOfficialTotals: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          }));
        return {
          ...prev,
          events: [...placeholders, ...withoutGrouped],
        };
      });
      showToast('Periods split for individual marking today.');
    },
    [showToast]
  );

  const deleteEvent = useCallback(
    (eventId: string) => {
      let deleted: ClassEvent | undefined;
      setData((prev) => {
        deleted = prev.events.find((e) => e.id === eventId);
        return {
          ...prev,
          events: prev.events.filter((e) => e.id !== eventId),
        };
      });
      if (deleted) {
        const restore = deleted;
        showToast('Attendance record removed.', () => {
          setData((curr) => ({ ...curr, events: [restore, ...curr.events] }));
        });
      }
    },
    [showToast]
  );

  const applyOfficialCorrection = useCallback(
    (subjectId: string, newPresent: number, newTotal: number, note?: string) => {
      const nowIso = new Date().toISOString();
      const today = getTodayISO();

      setData((prev) => {
        const subj = prev.subjects.find((s) => s.id === subjectId);
        if (!subj) return prev;

        const currentStats = computeSubjectStats(subj, prev.events);
        const safeTotal = Math.max(0, Math.round(newTotal));
        const safePresent = Math.min(safeTotal, Math.max(0, Math.round(newPresent)));

        const offsets = computeOfficialCorrectionOffsets(
          subjectId,
          prev.events,
          safePresent,
          safeTotal
        );

        const correction: OfficialCorrection = {
          id: makeId('corr'),
          subjectId,
          date: today,
          previousPresent: currentStats.present,
          previousTotal: currentStats.total,
          newPresent: safePresent,
          newTotal: safeTotal,
          note: note?.trim() || 'Official attendance corrected',
          createdAt: nowIso,
        };

        return {
          ...prev,
          subjects: prev.subjects.map((s) =>
            s.id === subjectId
              ? {
                  ...s,
                  anchorOffsetPresent: offsets.anchorOffsetPresent,
                  anchorOffsetTotal: offsets.anchorOffsetTotal,
                  lastOfficialUpdateAt: nowIso,
                }
              : s
          ),
          corrections: [correction, ...prev.corrections],
        };
      });

      showToast('Official attendance updated.');
    },
    [showToast]
  );

  const toggleDarkMode = useCallback((value?: boolean) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        darkMode: typeof value === 'boolean' ? value : !prev.settings.darkMode,
      },
    }));
  }, []);

  const updateReminders = useCallback((patch: Partial<ReminderSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        reminders: { ...prev.settings.reminders, ...patch },
      },
    }));
  }, []);

  const markBackupExported = useCallback(() => {
    const nowIso = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: nowIso },
    }));
  }, []);

  const importBackup = useCallback(
    (rawJson: string) => {
      const parsed = JSON.parse(rawJson);
      const normalized = validateAndNormalizeBackup(parsed);
      setData(normalized);
      setSelectedSubjectId(null);
      setActiveTab('home');
      showToast('Attendly backup restored successfully.');
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    localStore.clear();
    setData((prev) => createEmptyAttendlyData(prev.settings.darkMode));
    setSelectedSubjectId(null);
    setActiveTab('home');
    showToast('All local Attendly data cleared.');
  }, [showToast]);

  return (
    <AttendlyContext.Provider
      value={{
        data,
        activeTab,
        setActiveTab,
        selectedSubjectId,
        setSelectedSubjectId,
        toast,
        dismissToast,
        showToast,
        subjectStatsList,
        overallStats,
        safeLeaveSummary,
        completeOnboarding,
        loadSampleData,
        startFreshOnboarding,
        updateProfile,
        addSubject,
        updateSubject,
        deleteSubject,
        addTimetableSlot,
        updateTimetableSlot,
        deleteTimetableSlot,
        markAttendance,
        splitOnePerDayGroup,
        deleteEvent,
        applyOfficialCorrection,
        toggleDarkMode,
        updateReminders,
        markBackupExported,
        importBackup,
        resetAllData,
      }}
    >
      {children}
    </AttendlyContext.Provider>
  );
};

export function useAttendly(): AttendlyContextValue {
  const ctx = useContext(AttendlyContext);
  if (!ctx) throw new Error('useAttendly must be used inside AttendlyProvider');
  return ctx;
}

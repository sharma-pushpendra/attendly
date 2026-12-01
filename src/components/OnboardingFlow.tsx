import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Edit3,
  Info,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { createEmptyAttendlyData } from '../storage/localStore';
import type {
  AttendlyData,
  CollegeProfile,
  CountingRule,
  DayOfWeek,
  Subject,
  SubjectType,
  TimetableSlot,
} from '../types/attendly';
import {
  ALL_WEEK_DAYS,
  COLLEGE_WEEK_DAYS,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatTime12h,
} from '../utils/dates';
import { AttendlyLogo } from './AttendlyLogo';

interface OnboardingFlowProps {
  initialDarkMode: boolean;
  onComplete: (data: AttendlyData) => void;
  onBackToWelcome: () => void;
}

interface DraftSubject {
  id: string;
  name: string;
  teacherName: string;
  code: string;
  type: SubjectType;
  targetPercentage: number;
  countingRule: CountingRule;
  initialTotal: number;
  initialPresent: number;
}

const RULE_OPTIONS: {
  value: CountingRule;
  title: string;
  description: string;
  example: string;
}[] = [
  {
    value: 'per_period',
    title: 'Every scheduled period counts separately',
    description: 'Each period on your timetable adds 1 official unit.',
    example: 'Example: 2 lectures on Monday = 2 attendance units.',
  },
  {
    value: 'one_per_day',
    title: 'Only one attendance unit per day counts',
    description: 'Even with multiple periods or double-hour labs, only 1 unit counts per day.',
    example: 'Example: 2 consecutive lab periods = 1 attendance unit.',
  },
  {
    value: 'manual',
    title: 'I will decide manually each day',
    description: 'You choose during daily marking whether the class was officially counted.',
    example: 'Example: Tutorials or seminars where attendance is irregular.',
  },
];

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialDarkMode,
  onComplete,
  onBackToWelcome,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1); // 5 = Timetable Preview before finish

  // Step 1: College profile
  const [profile, setProfile] = useState<CollegeProfile>({
    collegeName: '',
    semesterName: '',
    semesterStartDate: '',
    semesterEndDate: '',
    defaultTargetPercentage: 75,
    regularDays: [1, 2, 3, 4, 5, 6],
  });

  // Step 2 & 3: Subjects
  const [subjects, setSubjects] = useState<DraftSubject[]>([]);
  const [subName, setSubName] = useState('');
  const [subTeacher, setSubTeacher] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subType, setSubType] = useState<SubjectType>('Theory');
  const [subTarget, setSubTarget] = useState<number>(75);
  const [subTotal, setSubTotal] = useState<string>('0');
  const [subPresent, setSubPresent] = useState<string>('0');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Step 4: Timetable
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [ttSubjectId, setTtSubjectId] = useState<string>('');
  const [ttDay, setTtDay] = useState<DayOfWeek>(1);
  const [ttStart, setTtStart] = useState<string>('09:00');
  const [ttEnd, setTtEnd] = useState<string>('10:00');
  const [ttRoom, setTtRoom] = useState<string>('');
  const [ttTeacherOverride, setTtTeacherOverride] = useState<string>('');
  const [ttRepeats, setTtRepeats] = useState<boolean>(true);
  const [ttError, setTtError] = useState<string | null>(null);

  const toggleRegularDay = (day: DayOfWeek) => {
    setProfile((prev) => {
      const exists = prev.regularDays.includes(day);
      const next = exists
        ? prev.regularDays.filter((d) => d !== day)
        : [...prev.regularDays, day].sort();
      return { ...prev, regularDays: next.length > 0 ? next : prev.regularDays };
    });
  };

  const resetSubjectForm = (defaultTarget = profile.defaultTargetPercentage) => {
    setSubName('');
    setSubTeacher('');
    setSubCode('');
    setSubType('Theory');
    setSubTarget(defaultTarget);
    setSubTotal('0');
    setSubPresent('0');
    setEditingSubjectId(null);
    setFormError(null);
  };

  const handleSaveSubject = () => {
    const trimmed = subName.trim();
    if (!trimmed) {
      setFormError('Please enter a subject name.');
      return;
    }
    const totalNum = Math.max(0, Math.floor(Number(subTotal) || 0));
    const presentNum = Math.max(0, Math.floor(Number(subPresent) || 0));
    if (presentNum > totalNum) {
      setFormError('Attended classes cannot exceed total counted classes.');
      return;
    }

    if (editingSubjectId) {
      setSubjects((prev) =>
        prev.map((s) =>
          s.id === editingSubjectId
            ? {
                ...s,
                name: trimmed,
                teacherName: subTeacher.trim(),
                code: subCode.trim(),
                type: subType,
                targetPercentage: Math.min(100, Math.max(1, Number(subTarget) || 75)),
                initialTotal: totalNum,
                initialPresent: presentNum,
              }
            : s
        )
      );
    } else {
      const created: DraftSubject = {
        id: makeLocalId('sub'),
        name: trimmed,
        teacherName: subTeacher.trim(),
        code: subCode.trim(),
        type: subType,
        targetPercentage: Math.min(100, Math.max(1, Number(subTarget) || 75)),
        countingRule: subType === 'Lab' ? 'one_per_day' : 'per_period',
        initialTotal: totalNum,
        initialPresent: presentNum,
      };
      setSubjects((prev) => [...prev, created]);
      if (!ttSubjectId) setTtSubjectId(created.id);
    }
    resetSubjectForm(profile.defaultTargetPercentage);
  };

  const startEditSubject = (subj: DraftSubject) => {
    setEditingSubjectId(subj.id);
    setSubName(subj.name);
    setSubTeacher(subj.teacherName);
    setSubCode(subj.code);
    setSubType(subj.type);
    setSubTarget(subj.targetPercentage);
    setSubTotal(String(subj.initialTotal));
    setSubPresent(String(subj.initialPresent));
    setFormError(null);
  };

  const handleAddSlot = () => {
    const targetSubjId = ttSubjectId || subjects[0]?.id;
    if (!targetSubjId) {
      setTtError('Select a subject first.');
      return;
    }
    if (!ttStart || !ttEnd || ttEnd <= ttStart) {
      setTtError('End time must be after start time.');
      return;
    }
    setTtError(null);
    const slot: TimetableSlot = {
      id: makeLocalId('tt'),
      subjectId: targetSubjId,
      dayOfWeek: ttDay,
      startTime: ttStart,
      endTime: ttEnd,
      roomNumber: ttRoom.trim() || undefined,
      teacherOverride: ttTeacherOverride.trim() || undefined,
      repeatsWeekly: ttRepeats,
    };
    setTimetable((prev) => [...prev, slot]);
    setTtRoom('');
    setTtTeacherOverride('');
  };

  const finishSetup = () => {
    const base = createEmptyAttendlyData(initialDarkMode);
    const nowIso = new Date().toISOString();
    const finalSubjects: Subject[] = subjects.map((s) => ({
      id: s.id,
      name: s.name,
      teacherName: s.teacherName,
      code: s.code,
      type: s.type,
      targetPercentage: s.targetPercentage,
      countingRule: s.countingRule,
      anchorOffsetPresent: s.initialPresent,
      anchorOffsetTotal: s.initialTotal,
      lastOfficialUpdateAt: nowIso,
      createdAt: nowIso,
    }));

    const finalData: AttendlyData = {
      ...base,
      profile,
      subjects: finalSubjects,
      timetable,
      settings: {
        ...base.settings,
        onboardingCompleted: true,
        isSampleData: false,
      },
    };
    onComplete(finalData);
  };

  const goNext = () => {
    if (step === 1) {
      setSubTarget(profile.defaultTargetPercentage);
      setStep(2);
      return;
    }
    if (step === 2) {
      if (subjects.length === 0) {
        setFormError('Add at least one subject to continue.');
        return;
      }
      if (!ttSubjectId) setTtSubjectId(subjects[0].id);
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!ttSubjectId && subjects[0]) setTtSubjectId(subjects[0].id);
      setStep(4);
      return;
    }
    if (step === 4) {
      setStep(5);
    }
  };

  const goBack = () => {
    if (step === 1) {
      onBackToWelcome();
    } else {
      setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5);
    }
  };

  const stepDisplay = Math.min(step, 4);

  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0B1120] pb-28 max-w-md mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-[#F6F7FB]/95 dark:bg-[#0B1120]/95 backdrop-blur px-4 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white py-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <AttendlyLogo size={24} />
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Attendly Setup
            </span>
          </div>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 px-2.5 py-1 rounded-full">
            {step === 5 ? 'Preview' : `Step ${stepDisplay} of 4`}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                step >= idx
                  ? 'bg-[#1E2A5E] dark:bg-indigo-500'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="px-4 pt-5 space-y-5 animate-fade-slide-up">
        {/* STEP 1: COLLEGE SETUP */}
        {step === 1 && (
          <>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                College & Semester Setup
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Optional details to personalize Attendly for your term.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5" />
              <p className="text-xs text-indigo-950 dark:text-indigo-200 leading-relaxed">
                You do <strong>not</strong> need to know your semester’s future total
                classes in advance. Attendly calculates attendance strictly from officially
                counted classes conducted so far.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  College Name (Optional)
                </label>
                <input
                  type="text"
                  value={profile.collegeName}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, collegeName: e.target.value }))
                  }
                  placeholder="e.g., NIT Trichy / Delhi University"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Semester Name (Optional)
                </label>
                <input
                  type="text"
                  value={profile.semesterName}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, semesterName: e.target.value }))
                  }
                  placeholder="e.g., B.Tech CSE · Sem 5"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Start Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={profile.semesterStartDate}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, semesterStartDate: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={profile.semesterEndDate}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, semesterEndDate: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Default Required Attendance %
                  </label>
                  <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                    {profile.defaultTargetPercentage}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  value={profile.defaultTargetPercentage}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      defaultTargetPercentage: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#1E2A5E] dark:accent-indigo-500"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>50%</span>
                  <span>75% (Standard)</span>
                  <span>95%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Regular College Days
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_WEEK_DAYS.map((day) => {
                    const active = profile.regularDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleRegularDay(day)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-[#1E2A5E] dark:bg-indigo-600 text-white border-transparent'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {DAY_NAMES_SHORT[day]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}

        {/* STEP 2: ADD SUBJECTS (WITH MID-SEMESTER TOTALS) */}
        {step === 2 && (
          <>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Add Your Subjects
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Starting mid-semester? Enter your current official totals from your
                teacher or portal so Attendly starts accurately.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g., Mathematics"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Teacher (Optional)
                  </label>
                  <input
                    type="text"
                    value={subTeacher}
                    onChange={(e) => setSubTeacher(e.target.value)}
                    placeholder="Prof. Verma"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    placeholder="MA301"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Type
                  </label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value as SubjectType)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Theory">Theory</option>
                    <option value="Lab">Lab</option>
                    <option value="Tutorial">Tutorial</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Required %
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={subTarget}
                    onChange={(e) => setSubTarget(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Current Official Totals So Far (Leave 0 if starting fresh)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Classes Attended
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={subPresent}
                      onChange={(e) => setSubPresent(e.target.value)}
                      placeholder="18"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Total Counted Classes
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={subTotal}
                      onChange={(e) => setSubTotal(e.target.value)}
                      placeholder="24"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {formError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveSubject}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  {editingSubjectId ? 'Save Changes' : 'Add Subject'}
                </button>
                {editingSubjectId && (
                  <button
                    type="button"
                    onClick={() => resetSubjectForm()}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {subjects.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                  Added Subjects ({subjects.length})
                </p>
                {subjects.map((subj) => {
                  const pct =
                    subj.initialTotal > 0
                      ? `${Math.round((subj.initialPresent / subj.initialTotal) * 1000) / 10}%`
                      : 'Fresh start';
                  return (
                    <div
                      key={subj.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {subj.name}
                          </p>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                            {subj.type}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Target {subj.targetPercentage}% · {subj.initialPresent}/
                          {subj.initialTotal} ({pct})
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditSubject(subj)}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label={`Edit ${subj.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
                            setTimetable((prev) =>
                              prev.filter((t) => t.subjectId !== subj.id)
                            );
                          }}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                          aria-label={`Remove ${subj.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* STEP 3: COUNTING RULE PER SUBJECT */}
        {step === 3 && (
          <>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                How Is Attendance Counted?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Choose how official attendance works for each subject. Attendly uses this
                for daily grouping and leave predictions.
              </p>
            </div>

            <div className="space-y-4">
              {subjects.map((subj) => (
                <div
                  key={subj.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                      {subj.name}
                    </h3>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {subj.type}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {RULE_OPTIONS.map((opt) => {
                      const selected = subj.countingRule === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setSubjects((prev) =>
                              prev.map((s) =>
                                s.id === subj.id ? { ...s, countingRule: opt.value } : s
                              )
                            )
                          }
                          className={`w-full text-left p-3 rounded-xl border transition ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {opt.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {opt.example}
                              </p>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                selected
                                  ? 'bg-[#1E2A5E] dark:bg-indigo-500 border-transparent text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {selected && <Check className="w-2.5 h-2.5" />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* STEP 4: WEEKLY TIMETABLE BUILDER */}
        {step === 4 && (
          <>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Weekly Timetable (Mon–Sat)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Add your regular classes. Multiple periods or consecutive labs on the same
                day are supported.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <select
                  value={ttSubjectId}
                  onChange={(e) => setTtSubjectId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Day
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {COLLEGE_WEEK_DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setTtDay(day)}
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${
                        ttDay === day
                          ? 'bg-[#1E2A5E] dark:bg-indigo-600 text-white border-transparent'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {DAY_NAMES_SHORT[day]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={ttStart}
                    onChange={(e) => setTtStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={ttEnd}
                    onChange={(e) => setTtEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Room (Optional)
                  </label>
                  <input
                    type="text"
                    value={ttRoom}
                    onChange={(e) => setTtRoom(e.target.value)}
                    placeholder="LH-204"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Teacher Override
                  </label>
                  <input
                    type="text"
                    value={ttTeacherOverride}
                    onChange={(e) => setTtTeacherOverride(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Repeats weekly
                </span>
                <input
                  type="checkbox"
                  checked={ttRepeats}
                  onChange={(e) => setTtRepeats(e.target.checked)}
                  className="w-4 h-4 accent-[#1E2A5E] dark:accent-indigo-500 rounded"
                />
              </label>

              {ttError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {ttError}
                </p>
              )}

              <button
                type="button"
                onClick={handleAddSlot}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Class to {DAY_NAMES_FULL[ttDay]}
              </button>
            </div>

            {/* Current day added slots */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                {DAY_NAMES_FULL[ttDay]} Classes (
                {timetable.filter((t) => t.dayOfWeek === ttDay).length})
              </p>
              {timetable
                .filter((t) => t.dayOfWeek === ttDay)
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .map((slot) => {
                  const subj = subjects.find((s) => s.id === slot.subjectId);
                  return (
                    <div
                      key={slot.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {subj?.name ?? 'Subject'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          {slot.roomNumber ? ` · ${slot.roomNumber}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setTimetable((prev) => prev.filter((t) => t.id !== slot.id))
                        }
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label="Delete slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
            </div>
          </>
        )}

        {/* STEP 5: WEEKLY TIMETABLE PREVIEW */}
        {step === 5 && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Weekly Timetable Preview
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Review your schedule before opening Attendly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>

            {timetable.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-center">
                <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No timetable slots added yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  You can finish now and add classes anytime from the Timetable tab.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {COLLEGE_WEEK_DAYS.map((day) => {
                  const slots = timetable
                    .filter((t) => t.dayOfWeek === day)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime));
                  if (slots.length === 0) return null;
                  return (
                    <div
                      key={day}
                      className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-800"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-2">
                        {DAY_NAMES_FULL[day]}
                      </p>
                      <div className="space-y-2">
                        {slots.map((slot) => {
                          const subj = subjects.find((s) => s.id === slot.subjectId);
                          return (
                            <div
                              key={slot.id}
                              className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                            >
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {subj?.name}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {formatTime12h(slot.startTime)} –{' '}
                                {formatTime12h(slot.endTime)}
                                {slot.roomNumber ? ` · ${slot.roomNumber}` : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Sticky Navigation CTA */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-4 py-3 z-30">
        <div className="max-w-md mx-auto flex gap-3">
          {step < 5 ? (
            <button
              type="button"
              onClick={goNext}
              className="w-full py-3.5 rounded-2xl bg-[#1E2A5E] dark:bg-indigo-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition"
            >
              {step === 4 ? 'Preview Timetable' : 'Continue'}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finishSetup}
              className="w-full py-3.5 rounded-2xl bg-[#1E2A5E] dark:bg-indigo-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition"
            >
              <Check className="w-4 h-4" />
              Finish & Open Attendly
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

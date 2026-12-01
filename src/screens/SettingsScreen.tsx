import {
  Bell,
  BookOpen,
  Calendar,
  Download,
  Info,
  Moon,
  PartyPopper,
  Plus,
  RotateCcw,
  School,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { AttendlyLogo } from '../components/AttendlyLogo';
import { TactileButton } from '../components/InteractiveUI';
import { buildBackupFilename, serializeBackup } from '../storage/localStore';
import { useAttendly } from '../state/AttendlyContext';
import {
  APP_META,
  type CountingRule,
  type DayOfWeek,
  type SubjectType,
} from '../types/attendly';
import { ALL_WEEK_DAYS, DAY_NAMES_SHORT, getTodayISO } from '../utils/dates';
import {
  loadFXPreferences,
  playSound,
  saveFXPreferences,
  triggerCelebrateFX,
  triggerHaptic,
  triggerSparkleFX,
  type FXPreferences,
} from '../utils/fx';

interface SettingsScreenProps {
  installPromptEvent: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  installPromptEvent,
  onTriggerInstall,
}) => {
  const {
    data,
    updateProfile,
    addSubject,
    deleteSubject,
    setActiveTab,
    setSelectedSubjectId,
    toggleDarkMode,
    updateReminders,
    markBackupExported,
    importBackup,
    resetAllData,
    loadSampleData,
    showToast,
  } = useAttendly();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fxPrefs, setFxPrefs] = useState<FXPreferences>(() => loadFXPreferences());
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubTeacher, setNewSubTeacher] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubType, setNewSubType] = useState<SubjectType>('Theory');
  const [newSubTarget, setNewSubTarget] = useState(
    data.profile.defaultTargetPercentage
  );
  const [newSubRule, setNewSubRule] = useState<CountingRule>('per_period');
  const [newSubPresent, setNewSubPresent] = useState('0');
  const [newSubTotal, setNewSubTotal] = useState('0');

  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const updateFXPref = (patch: Partial<FXPreferences>) => {
    const next = { ...fxPrefs, ...patch };
    saveFXPreferences(next);
    setFxPrefs(next);
    playSound('toggle');
    triggerHaptic(12);
  };

  const handleExportBackup = (e: React.MouseEvent) => {
    const json = serializeBackup(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildBackupFilename(getTodayISO());
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    markBackupExported();
    triggerSparkleFX(e, 'Backup Saved! 💾');
    showToast('Backup exported.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportError(null);
      importBackup(text);
      triggerCelebrateFX(undefined, 'Backup Restored! ✨');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Invalid Attendly backup file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateSubject = (e: React.MouseEvent) => {
    if (!newSubName.trim()) return;
    const t = Math.max(0, Math.floor(Number(newSubTotal) || 0));
    const p = Math.min(t, Math.max(0, Math.floor(Number(newSubPresent) || 0)));
    addSubject({
      name: newSubName.trim(),
      teacherName: newSubTeacher.trim(),
      code: newSubCode.trim(),
      type: newSubType,
      targetPercentage: Math.min(100, Math.max(1, Number(newSubTarget) || 75)),
      countingRule: newSubRule,
      initialPresent: p,
      initialTotal: t,
    });
    setNewSubName('');
    setNewSubTeacher('');
    setNewSubCode('');
    setNewSubPresent('0');
    setNewSubTotal('0');
    setShowAddSubject(false);
    triggerSparkleFX(e, 'Subject Added! 📚');
    showToast('Subject added.');
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    updateReminders({ browserNotificationsEnabled: perm === 'granted' });
    if (perm === 'granted') {
      playSound('success');
      showToast('Attendly reminders enabled.');
    } else {
      showToast('Notification permission not granted.');
    }
  };

  const toggleRegularDay = (day: DayOfWeek) => {
    playSound('tick');
    const exists = data.profile.regularDays.includes(day);
    const next = exists
      ? data.profile.regularDays.filter((d) => d !== day)
      : [...data.profile.regularDays, day].sort();
    if (next.length > 0) updateProfile({ regularDays: next });
  };

  return (
    <div className="space-y-4 pb-8 animate-fade-slide-up">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Customize Attendly, tactile effects, backups, and your semester
        </p>
      </div>

      {/* Install Android PWA card */}
      <section className="rounded-2xl bg-indigo-50/85 dark:bg-indigo-950/40 p-4 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Install Attendly on Android
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              {installPromptEvent
                ? 'Install Attendly to your home screen for offline daily access.'
                : 'In Chrome on Android, tap ⋮ → “Install app” or build APK via Capacitor.'}
            </p>
          </div>
        </div>
        {installPromptEvent && (
          <TactileButton
            type="button"
            shimmer
            onClick={onTriggerInstall}
            className="px-3 py-2 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-xs font-bold shrink-0"
          >
            Install
          </TactileButton>
        )}
      </section>

      {/* Interactive FX & Feel Studio */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Interactive Feel & Effects
            </h2>
          </div>
          <TactileButton
            type="button"
            sound="none"
            rippleColor="rgba(99, 102, 241, 0.3)"
            onClick={(e) => triggerCelebrateFX(e, 'Feel the Magic! ✨')}
            className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold"
          >
            <PartyPopper className="w-3.5 h-3.5" />
            Test FX
          </TactileButton>
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Tactile sound effects (tap, chime, celebration)</span>
            <input
              type="checkbox"
              checked={fxPrefs.soundEnabled}
              onChange={(e) => updateFXPref({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#1E2A5E] dark:accent-indigo-500"
            />
          </label>
          <label className="flex items-center justify-between text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Haptic vibration feedback (Android devices)</span>
            <input
              type="checkbox"
              checked={fxPrefs.hapticsEnabled}
              onChange={(e) => updateFXPref({ hapticsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#1E2A5E] dark:accent-indigo-500"
            />
          </label>
          <label className="flex items-center justify-between text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Confetti, sparkles & floating badges</span>
            <input
              type="checkbox"
              checked={fxPrefs.animationsEnabled}
              onChange={(e) => updateFXPref({ animationsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#1E2A5E] dark:accent-indigo-500"
            />
          </label>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
            {data.settings.darkMode ? (
              <Moon className="w-4 h-4 text-indigo-400" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Dark Mode</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calm low-glare theme for evening study
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            playSound('toggle');
            triggerHaptic(12);
            toggleDarkMode();
          }}
          role="switch"
          aria-checked={data.settings.darkMode}
          className={`tactile-btn w-12 h-7 rounded-full transition-colors p-1 flex items-center ${
            data.settings.darkMode
              ? 'bg-indigo-600 justify-end'
              : 'bg-slate-300 justify-start'
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
        </button>
      </section>

      {/* College & Semester Details */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2">
          <School className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            College & Semester Details
          </h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            College Name
          </label>
          <input
            type="text"
            value={data.profile.collegeName}
            onChange={(e) => updateProfile({ collegeName: e.target.value })}
            placeholder="Optional"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Semester Name
          </label>
          <input
            type="text"
            value={data.profile.semesterName}
            onChange={(e) => updateProfile({ semesterName: e.target.value })}
            placeholder="Optional"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={data.profile.semesterStartDate}
              onChange={(e) => updateProfile({ semesterStartDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={data.profile.semesterEndDate}
              onChange={(e) => updateProfile({ semesterEndDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Default Attendance Target
            </label>
            <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {data.profile.defaultTargetPercentage}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={95}
            value={data.profile.defaultTargetPercentage}
            onChange={(e) =>
              updateProfile({ defaultTargetPercentage: Number(e.target.value) })
            }
            className="w-full accent-[#1E2A5E] dark:accent-indigo-500"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Regular College Days
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_WEEK_DAYS.map((day) => {
              const active = data.profile.regularDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleRegularDay(day)}
                  className={`tactile-btn px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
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
      </section>

      {/* Subjects & Timetable */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Subjects ({data.subjects.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('pop');
              setShowAddSubject((v) => !v);
            }}
            className="tactile-btn text-xs font-bold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Subject
          </button>
        </div>

        {showAddSubject && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 animate-fade-slide-up">
            <input
              type="text"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="Subject name *"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newSubTeacher}
                onChange={(e) => setNewSubTeacher(e.target.value)}
                placeholder="Teacher (opt)"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newSubCode}
                onChange={(e) => setNewSubCode(e.target.value)}
                placeholder="Code (opt)"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSubType}
                onChange={(e) => setNewSubType(e.target.value as SubjectType)}
                className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                <option value="Theory">Theory</option>
                <option value="Lab">Lab</option>
                <option value="Tutorial">Tutorial</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={newSubTarget}
                onChange={(e) => setNewSubTarget(Number(e.target.value))}
                placeholder="Target %"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <select
              value={newSubRule}
              onChange={(e) => setNewSubRule(e.target.value as CountingRule)}
              className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            >
              <option value="per_period">Every scheduled period counts separately</option>
              <option value="one_per_day">Only one unit per day counts</option>
              <option value="manual">Decide manually each day</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={newSubPresent}
                onChange={(e) => setNewSubPresent(e.target.value)}
                placeholder="Present so far"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min={0}
                value={newSubTotal}
                onChange={(e) => setNewSubTotal(e.target.value)}
                placeholder="Total so far"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <TactileButton
              type="button"
              sound="none"
              shimmer
              onClick={handleCreateSubject}
              className="w-full py-2.5 rounded-xl hero-mesh text-white text-xs font-bold"
            >
              Save Subject
            </TactileButton>
          </div>
        )}

        <div className="space-y-1.5">
          {data.subjects.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
            >
              <button
                type="button"
                onClick={() => {
                  playSound('whoosh');
                  setActiveTab('home');
                  setSelectedSubjectId(s.id);
                }}
                className="text-left min-w-0 flex-1"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {s.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {s.type} · Target {s.targetPercentage}%
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('absent');
                  deleteSubject(s.id);
                  showToast(`Removed ${s.name}.`);
                }}
                className="tactile-btn p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                aria-label={`Delete ${s.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <TactileButton
          type="button"
          sound="whoosh"
          rippleColor="rgba(99, 102, 241, 0.2)"
          onClick={() => setActiveTab('timetable')}
          className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
        >
          <Calendar className="w-3.5 h-3.5" />
          Edit Weekly Timetable
        </TactileButton>
      </section>

      {/* Reminders */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Gentle Reminders
          </h2>
        </div>

        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
          <span>After-class reminder (“Mark attendance after class”)</span>
          <input
            type="checkbox"
            checked={data.settings.reminders.afterClassReminder}
            onChange={(e) =>
              updateReminders({ afterClassReminder: e.target.checked })
            }
            className="w-4 h-4 accent-[#1E2A5E]"
          />
        </label>

        {data.settings.reminders.afterClassReminder && (
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pl-2">
            <span>Reminder time</span>
            <input
              type="time"
              value={data.settings.reminders.afterClassTime}
              onChange={(e) => updateReminders({ afterClassTime: e.target.value })}
              className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        )}

        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
          <span>Unmarked classes banner on Home</span>
          <input
            type="checkbox"
            checked={data.settings.reminders.unmarkedReminder}
            onChange={(e) =>
              updateReminders({ unmarkedReminder: e.target.checked })
            }
            className="w-4 h-4 accent-[#1E2A5E]"
          />
        </label>

        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
          <span>Close-to-limit subject alert</span>
          <input
            type="checkbox"
            checked={data.settings.reminders.lowAttendanceAlert}
            onChange={(e) =>
              updateReminders({ lowAttendanceAlert: e.target.checked })
            }
            className="w-4 h-4 accent-[#1E2A5E]"
          />
        </label>

        <TactileButton
          type="button"
          sound="pop"
          onClick={handleEnableNotifications}
          className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
        >
          {data.settings.reminders.browserNotificationsEnabled
            ? 'Device Notifications Permitted'
            : 'Allow Device Notifications'}
        </TactileButton>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Backup & Restore
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your data is stored locally on this device. Export a backup before reinstalling
          or switching phones.
        </p>

        {importError && (
          <p className="text-xs text-red-600 dark:text-red-400 font-medium">
            {importError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <TactileButton
            type="button"
            sound="none"
            shimmer
            onClick={handleExportBackup}
            className="py-2.5 px-3 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            Export Backup
          </TactileButton>
          <TactileButton
            type="button"
            sound="pop"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Backup
          </TactileButton>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportFile}
        />

        {data.settings.lastBackupAt && (
          <p className="text-[11px] text-slate-400">
            Last exported:{' '}
            {new Date(data.settings.lastBackupAt).toLocaleString('en-US', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
        )}
      </section>

      {/* Demo & Reset */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
        <TactileButton
          type="button"
          sound="none"
          rippleColor="rgba(99, 102, 241, 0.25)"
          onClick={(e) => {
            triggerSparkleFX(e, 'Sample Loaded! ✨');
            loadSampleData();
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Load Sample Semester Data
        </TactileButton>

        {!confirmReset ? (
          <TactileButton
            type="button"
            sound="absent"
            rippleColor="rgba(239, 68, 68, 0.2)"
            onClick={() => setConfirmReset(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All Local Data
          </TactileButton>
        ) : (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 space-y-2 animate-fade-slide-up">
            <p className="text-xs font-semibold text-red-800 dark:text-red-200">
              Are you sure? This permanently deletes all subjects, timetable slots, and
              attendance history on this device. Export a backup first if needed.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="tactile-btn flex-1 py-2 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  resetAllData();
                }}
                className="tactile-btn flex-1 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Yes, Reset Everything
              </button>
            </div>
          </div>
        )}
      </section>

      {/* About Attendly */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3">
        <AttendlyLogo size={42} className="rounded-xl shadow-xs" />
        <div className="text-xs">
          <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            {APP_META.name} · v{APP_META.version}
          </p>
          <p className="text-slate-500 dark:text-slate-400">{APP_META.tagline}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
            <Info className="w-3 h-3" />
            Android Package ID: {APP_META.packageId}
          </p>
        </div>
      </section>
    </div>
  );
};

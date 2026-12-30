import {
  Bell,
  BookOpen,
  Calendar,
  Download,
  Moon,
  Plus,
  RotateCcw,
  School,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { AttendlyLogo } from '../components/AttendlyLogo';
import {
  ModernSlider,
  ModernSwitch,
  TactileButton,
} from '../components/InteractiveUI';
import { buildBackupFilename, serializeBackup } from '../storage/localStore';
import { useAttendly } from '../state/AttendlyContext';
import {
  APP_META,
  type CountingRule,
  type DayOfWeek,
  type SubjectType,
} from '../types/attendly';
import {
  requestNotificationAccess,
  sendBrowserNotification,
  syncNativeClassReminders,
} from '../utils/classReminders';
import { ALL_WEEK_DAYS, DAY_NAMES_SHORT, getTodayISO } from '../utils/dates';
import {
  ACCENT_THEMES,
  CANVAS_THEMES,
  loadFXPreferences,
  playSound,
  saveFXPreferences,
  triggerCelebrateFX,
  triggerHaptic,
  type AccentThemeId,
  type CanvasThemeId,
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
    playSound('pop');
    triggerHaptic(10);
  };

  const handleExportBackup = () => {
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
    playSound('success');
    showToast('Backup saved');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportError(null);
      importBackup(text);
      triggerCelebrateFX();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Invalid backup file'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateSubject = () => {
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
    playSound('success');
    showToast('Subject added');
  };

  const handleEnableNotifications = async () => {
    const res = await requestNotificationAccess();
    updateReminders({ browserNotificationsEnabled: res.granted });
    if (res.granted) {
      playSound('success');
      await syncNativeClassReminders(data);
      showToast('Class notifications enabled');
    } else {
      showToast(res.reason ?? 'Notification permission denied');
    }
  };

  const handleTestReminder = async () => {
    playSound('pop');
    const res = await requestNotificationAccess();
    updateReminders({ browserNotificationsEnabled: res.granted });
    if (!res.granted) {
      showToast(res.reason ?? 'Allow notifications to receive alerts');
      return;
    }
    const delay = data.settings.reminders.classStartDelayMinutes ?? 5;
    const sent = await sendBrowserNotification(
      'Mark Attendance · Class Reminder',
      `Class started ${delay} min ago. Tap to mark Present or Absent.`
    );
    showToast(
      sent
        ? res.isNative
          ? 'Test notification arriving in 1 sec!'
          : 'Test notification sent'
        : res.reason ?? 'Could not send notification'
    );
  };

  const toggleRegularDay = (day: DayOfWeek) => {
    playSound('tick');
    triggerHaptic(8);
    const exists = data.profile.regularDays.includes(day);
    const next = exists
      ? data.profile.regularDays.filter((d) => d !== day)
      : [...data.profile.regularDays, day].sort();
    if (next.length > 0) updateProfile({ regularDays: next });
  };

  const classStartEnabled = data.settings.reminders.classStartReminder ?? true;
  const classDelayMin = data.settings.reminders.classStartDelayMinutes ?? 5;

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white px-0.5">
        Settings
      </h1>

      {/* Install prompt (shown only when available) */}
      {installPromptEvent && (
        <section className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Add to home screen
            </p>
          </div>
          <TactileButton
            type="button"
            onClick={onTriggerInstall}
            className="px-3.5 py-2 rounded-xl accent-bg text-xs font-semibold shrink-0"
          >
            Install
          </TactileButton>
        </section>
      )}

      {/* Look, Background & Accent Theme */}
      <section className="glass-card rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {data.settings.darkMode ? (
              <Moon className="w-4 h-4 text-slate-400" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Dark mode
            </span>
          </div>
          <ModernSwitch
            checked={data.settings.darkMode}
            onChange={() => toggleDarkMode()}
            ariaLabel="Dark mode"
          />
        </div>

        {/* Background Canvas Picker */}
        <div className="pt-3 border-t border-slate-900/6 dark:border-white/8">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
            Background
          </p>
          <div className="grid grid-cols-5 gap-2">
            {(Object.keys(CANVAS_THEMES) as CanvasThemeId[]).map((id) => {
              const c = CANVAS_THEMES[id];
              const active = fxPrefs.canvasTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateFXPref({ canvasTheme: id })}
                  className={`tactile-btn flex flex-col items-center gap-1.5 py-2 rounded-xl border text-[10px] font-semibold transition-all ${
                    active
                      ? 'border-slate-900 dark:border-white bg-white/70 dark:bg-white/10 text-slate-900 dark:text-white'
                      : 'border-transparent bg-slate-900/4 dark:bg-white/5 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full border border-black/10 dark:border-white/20 ${
                      active ? 'scale-110' : ''
                    }`}
                    style={{
                      background: data.settings.darkMode
                        ? c.previewDark
                        : c.previewLight,
                    }}
                  />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Picker */}
        <div className="pt-3 border-t border-slate-900/6 dark:border-white/8">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
            Accent color
          </p>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(ACCENT_THEMES) as AccentThemeId[]).map((id) => {
              const t = ACCENT_THEMES[id];
              const active = fxPrefs.accentTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateFXPref({ accentTheme: id })}
                  className={`tactile-btn flex flex-col items-center gap-1.5 py-2 rounded-xl border text-[11px] font-semibold transition-all ${
                    active
                      ? 'border-slate-900 dark:border-white bg-white/70 dark:bg-white/10 text-slate-900 dark:text-white'
                      : 'border-transparent bg-slate-900/4 dark:bg-white/5 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full transition-transform ${
                      active ? 'scale-110' : ''
                    }`}
                    style={{ backgroundColor: t.swatch }}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Per-Class Check-in Notifications (Mon–Fri) */}
      <section className="glass-card rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Class Reminders
            </h2>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full accent-soft-bg">
            Class days only
          </span>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
          <span>Notify after each class starts</span>
          <ModernSwitch
            checked={classStartEnabled}
            onChange={(checked) => updateReminders({ classStartReminder: checked })}
            ariaLabel="Notify after each class starts"
          />
        </div>

        {classStartEnabled && (
          <ModernSlider
            label="Notify after class start"
            value={classDelayMin}
            min={1}
            max={20}
            suffix=" min"
            onChange={(v) => updateReminders({ classStartDelayMinutes: v })}
          />
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <TactileButton
            type="button"
            sound="pop"
            onClick={handleEnableNotifications}
            className="py-2.5 rounded-xl accent-bg text-xs font-semibold"
          >
            {data.settings.reminders.browserNotificationsEnabled
              ? 'Alerts On'
              : 'Enable Alerts'}
          </TactileButton>
          <TactileButton
            type="button"
            sound="none"
            onClick={handleTestReminder}
            className="py-2.5 rounded-xl bg-slate-900/6 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
          >
            Test Alert
          </TactileButton>
        </div>
      </section>

      {/* Semester Details */}
      <section className="glass-card rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center gap-2">
          <School className="w-4 h-4 accent-text" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Semester
          </h2>
        </div>

        <input
          type="text"
          value={data.profile.studentName ?? ''}
          onChange={(e) => updateProfile({ studentName: e.target.value })}
          placeholder="Your name (shown on Home greeting)"
          className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#161618] border border-black/10 dark:border-white/10 text-xs font-medium text-[#202124] dark:text-white focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            value={data.profile.collegeName}
            onChange={(e) => updateProfile({ collegeName: e.target.value })}
            placeholder="College"
            className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-900 dark:text-white focus:outline-none"
          />
          <input
            type="text"
            value={data.profile.semesterName}
            onChange={(e) => updateProfile({ semesterName: e.target.value })}
            placeholder="Semester"
            className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-900 dark:text-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Start
            </label>
            <input
              type="date"
              value={data.profile.semesterStartDate}
              onChange={(e) => updateProfile({ semesterStartDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              End
            </label>
            <input
              type="date"
              value={data.profile.semesterEndDate}
              onChange={(e) => updateProfile({ semesterEndDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <ModernSlider
          label="Default target"
          value={data.profile.defaultTargetPercentage}
          min={50}
          max={95}
          suffix="%"
          onChange={(v) => updateProfile({ defaultTargetPercentage: v })}
        />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">
            College days (Sat & Sun off by default)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_WEEK_DAYS.map((day) => {
              const active = data.profile.regularDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleRegularDay(day)}
                  className={`tactile-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'accent-bg'
                      : 'bg-slate-900/5 dark:bg-white/8 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {DAY_NAMES_SHORT[day]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Subjects */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Subjects ({data.subjects.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('pop');
              setShowAddSubject((v) => !v);
            }}
            className="tactile-btn text-xs font-semibold accent-text inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {showAddSubject && (
          <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5 animate-fade-slide-up">
            <input
              type="text"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="Subject name"
              className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newSubTeacher}
                onChange={(e) => setNewSubTeacher(e.target.value)}
                placeholder="Teacher"
                className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newSubCode}
                onChange={(e) => setNewSubCode(e.target.value)}
                placeholder="Code"
                className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSubType}
                onChange={(e) => setNewSubType(e.target.value as SubjectType)}
                className="w-full px-2.5 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                placeholder="Goal %"
                className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <select
              value={newSubRule}
              onChange={(e) => setNewSubRule(e.target.value as CountingRule)}
              className="w-full px-2.5 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            >
              <option value="per_period">Per period</option>
              <option value="one_per_day">One per day</option>
              <option value="manual">Manual</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={newSubPresent}
                onChange={(e) => setNewSubPresent(e.target.value)}
                placeholder="Present"
                className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min={0}
                value={newSubTotal}
                onChange={(e) => setNewSubTotal(e.target.value)}
                placeholder="Total"
                className="w-full px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <TactileButton
              type="button"
              sound="none"
              onClick={handleCreateSubject}
              className="w-full py-2.5 rounded-xl accent-bg text-xs font-semibold"
            >
              Save
            </TactileButton>
          </div>
        )}

        <div className="space-y-1.5">
          {data.subjects.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-900/4 dark:bg-white/6"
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
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {s.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {s.type} · {s.targetPercentage}%
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('absent');
                  deleteSubject(s.id);
                  showToast(`Removed ${s.name}`);
                }}
                className="tactile-btn p-1.5 text-slate-400 hover:text-orange-600 rounded-lg"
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
          onClick={() => setActiveTab('timetable')}
          className="w-full py-2.5 rounded-xl bg-slate-900/6 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
        >
          <Calendar className="w-3.5 h-3.5" />
          Edit schedule
        </TactileButton>
      </section>

      {/* Backup */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Backup
        </h2>
        {importError && (
          <p className="text-xs text-orange-600 font-medium">{importError}</p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <TactileButton
            type="button"
            sound="none"
            onClick={handleExportBackup}
            className="py-2.5 rounded-xl accent-bg text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </TactileButton>
          <TactileButton
            type="button"
            sound="pop"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 rounded-xl bg-slate-900/6 dark:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </TactileButton>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportFile}
        />
      </section>

      {/* Data Reset */}
      <section className="glass-card rounded-2xl p-4 space-y-2">

        {!confirmReset ? (
          <TactileButton
            type="button"
            sound="absent"
            onClick={() => setConfirmReset(true)}
            className="w-full py-2.5 rounded-xl bg-orange-500/10 text-orange-700 dark:text-orange-300 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset all data
          </TactileButton>
        ) : (
          <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 space-y-2 animate-fade-slide-up">
            <p className="text-xs font-medium text-orange-800 dark:text-orange-200">
              Delete all local data permanently?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="tactile-btn flex-1 py-2 rounded-lg bg-white/80 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  resetAllData();
                }}
                className="tactile-btn flex-1 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Compact About */}
      <div className="flex items-center justify-center gap-2.5 pt-2 pb-1 text-slate-500 dark:text-slate-400">
        <AttendlyLogo size={24} className="rounded-md opacity-85" />
        <span className="text-xs font-medium">
          {APP_META.name} · v{APP_META.version}
        </span>
      </div>
    </div>
  );
};

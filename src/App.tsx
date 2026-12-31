import {
  BellRing,
  CalendarClock,
  Check,
  History,
  Home,
  Moon,
  Settings,
  Sun,
  Umbrella,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AttendlyLogo } from './components/AttendlyLogo';
import { InteractionFXLayer } from './components/InteractionFXLayer';
import {
  MarkAttendanceSheet,
  type MarkSheetTarget,
} from './components/MarkAttendanceSheet';
import { OnboardingFlow } from './components/OnboardingFlow';
import { SplashWelcome } from './components/SplashWelcome';
import { UpdateBanner } from './components/UpdateBanner';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlanLeaveScreen } from './screens/PlanLeaveScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SubjectDetailScreen } from './screens/SubjectDetailScreen';
import { TimetableScreen } from './screens/TimetableScreen';
import {
  AttendlyProvider,
  useAttendly,
  type ActiveTab,
} from './state/AttendlyContext';
import { APP_META } from './types/attendly';
import {
  checkAndFireClassNotification,
  syncNativeClassReminders,
  type ActiveClassPrompt,
} from './utils/classReminders';
import { formatTime12h } from './utils/dates';
import { initOtaUpdater } from './utils/otaUpdater';
import {
  applyAppearancePrefs,
  emitFX,
  getEventPoint,
  loadFXPreferences,
  playSound,
  saveFXPreferences,
  triggerAbsentFX,
  triggerHaptic,
  triggerPresentFX,
  type FXPreferences,
} from './utils/fx';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-[18px] h-[18px]" /> },
  {
    id: 'timetable',
    label: 'Schedule',
    icon: <CalendarClock className="w-[18px] h-[18px]" />,
  },
  {
    id: 'plan_leave',
    label: 'Leave',
    icon: <Umbrella className="w-[18px] h-[18px]" />,
  },
  { id: 'history', label: 'History', icon: <History className="w-[18px] h-[18px]" /> },
  {
    id: 'settings',
    label: 'Settings',
    icon: <Settings className="w-[18px] h-[18px]" />,
  },
];

const AttendlyShell: React.FC = () => {
  const {
    data,
    activeTab,
    setActiveTab,
    selectedSubjectId,
    setSelectedSubjectId,
    toast,
    dismissToast,
    completeOnboarding,
    importBackup,
    toggleDarkMode,
    markAttendance,
  } = useAttendly();

  const [onboardingActive, setOnboardingActive] = useState(false);
  const [markTarget, setMarkTarget] = useState<MarkSheetTarget | null>(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [fxPrefs, setFxPrefs] = useState<FXPreferences>(() => loadFXPreferences());
  const [themeSpin, setThemeSpin] = useState(false);
  const [activePrompt, setActivePrompt] = useState<ActiveClassPrompt | null>(null);
  const [dismissedPromptKey, setDismissedPromptKey] = useState<string | null>(null);

  useEffect(() => {
    applyAppearancePrefs(fxPrefs);
  }, [fxPrefs]);

  // Initialize free self-hosted GitHub OTA auto-updates inside Android APK
  useEffect(() => {
    void initOtaUpdater();
  }, []);

  useEffect(() => {
    const syncPrefs = (e: Event) => {
      const custom = e as CustomEvent<FXPreferences>;
      if (custom.detail) {
        setFxPrefs(custom.detail);
        applyAppearancePrefs(custom.detail);
      }
    };
    window.addEventListener('attendly:fx-prefs', syncPrefs);
    return () => window.removeEventListener('attendly:fx-prefs', syncPrefs);
  }, []);

  // Per-class Mon–Fri reminder loop (checks every 30s + syncs Android LocalNotifications)
  useEffect(() => {
    if (!data.settings.onboardingCompleted) return;
    let cancelled = false;

    const runCheck = async () => {
      const due = await checkAndFireClassNotification(data);
      if (!cancelled) setActivePrompt(due);
    };

    runCheck();
    syncNativeClassReminders(data);

    const timer = window.setInterval(runCheck, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [data]);

  // Proper Android & browser Back navigation: closes sheets -> exits subject detail -> returns to Home
  useEffect(() => {
    const hasInnerState = Boolean(markTarget) || Boolean(selectedSubjectId) || activeTab !== 'home';
    if (hasInnerState) {
      window.history.pushState({ attendlyNav: true }, '');
    }
  }, [markTarget, selectedSubjectId, activeTab]);

  useEffect(() => {
    const handleBack = () => {
      if (markTarget) {
        setMarkTarget(null);
        return true;
      }
      if (selectedSubjectId) {
        setSelectedSubjectId(null);
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    };

    const onPopState = () => {
      handleBack();
    };

    const onCapBack = (e: Event) => {
      if (handleBack()) {
        e.preventDefault();
      }
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('backbutton', onCapBack);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('backbutton', onCapBack);
    };
  }, [markTarget, selectedSubjectId, activeTab, setSelectedSubjectId, setActiveTab]);

  useEffect(() => {
    const handler = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleTriggerInstall = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  };

  const handleToggleSound = () => {
    const next: FXPreferences = {
      ...fxPrefs,
      soundEnabled: !fxPrefs.soundEnabled,
    };
    saveFXPreferences(next);
    setFxPrefs(next);
    triggerHaptic(10);
    if (next.soundEnabled) playSound('pop');
  };

  const handleToggleDark = (e: React.MouseEvent) => {
    const pt = getEventPoint(e);
    setThemeSpin(true);
    window.setTimeout(() => setThemeSpin(false), 380);
    playSound('toggle');
    triggerHaptic(10);
    emitFX({
      type: 'theme_wave',
      x: pt.x,
      y: pt.y,
      color: data.settings.darkMode ? '#D97706' : '#0F766E',
    });
    toggleDarkMode();
  };

  const handleTabSelect = (tabId: ActiveTab) => {
    if (tabId !== activeTab || selectedSubjectId) {
      playSound('tick');
      triggerHaptic(8);
    } else {
      playSound('tap');
    }
    setSelectedSubjectId(null);
    setActiveTab(tabId);
  };

  const handlePromptMark = (
    choice: 'present' | 'absent',
    e: React.MouseEvent
  ) => {
    if (!activePrompt) return;
    const { group, date } = activePrompt;
    if (choice === 'present') triggerPresentFX(e);
    else triggerAbsentFX(e);

    markAttendance({
      date,
      subjectId: group.subject.id,
      timetableSlotId: group.slots[0]?.id,
      groupedSlotIds: group.isGroupedOnePerDay
        ? group.slots.map((s) => s.id)
        : undefined,
      status: choice,
      isOfficiallyCounted: true,
      officialUnitsTotal: 1,
      officialUnitsPresent: choice === 'present' ? 1 : 0,
      existingEventId: group.existingEvent?.id,
    });
    setActivePrompt(null);
  };

  const activeTabIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((i) => i.id === activeTab)
  );

  if (!data.settings.onboardingCompleted) {
    if (onboardingActive) {
      return (
        <>
          <InteractionFXLayer />
          <OnboardingFlow
            initialDarkMode={data.settings.darkMode}
            onComplete={(next) => {
              setOnboardingActive(false);
              completeOnboarding(next);
              playSound('celebrate');
            }}
            onBackToWelcome={() => setOnboardingActive(false)}
          />
        </>
      );
    }

    return (
      <>
        <InteractionFXLayer />
        <SplashWelcome
          onStartSetup={() => setOnboardingActive(true)}
          onImportBackup={importBackup}
        />
      </>
    );
  }

  const promptKey = activePrompt
    ? `${activePrompt.date}:${activePrompt.group.groupKey}`
    : null;
  const showPromptBanner = activePrompt && promptKey !== dismissedPromptKey;

  return (
    <div className="min-h-screen app-canvas text-slate-900 dark:text-slate-100 safe-main-pb overflow-x-clip">
      {/* Ambient Blurred Orbs for Frosted Glass Depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="canvas-orb-1 absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl" />
        <div className="canvas-orb-2 absolute top-[38%] -left-28 w-80 h-80 rounded-full blur-3xl" />
      </div>

      <InteractionFXLayer />

      {/* Frosted Glass Header with Safe-Area Top Inset */}
      <header className="sticky top-0 z-20 safe-top glass-header">
        <div className="max-w-md mx-auto px-4 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <AttendlyLogo size={30} className="rounded-[9px] shrink-0" />
            <div className="min-w-0">
              <p className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                {APP_META.name}
              </p>
              {data.profile.semesterName && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                  {data.profile.semesterName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSound}
              className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center glass-card text-slate-600 dark:text-slate-300"
              aria-label={fxPrefs.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {fxPrefs.soundEnabled ? (
                <Volume2 className="w-[16px] h-[16px] accent-text" />
              ) : (
                <VolumeX className="w-[16px] h-[16px] text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleDark}
              className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center glass-card text-slate-600 dark:text-slate-300"
              aria-label="Toggle theme"
            >
              <span
                className={`block transition-transform duration-300 ${
                  themeSpin ? 'rotate-180 scale-105' : ''
                }`}
              >
                {data.settings.darkMode ? (
                  <Sun className="w-[16px] h-[16px] text-amber-400" />
                ) : (
                  <Moon className="w-[16px] h-[16px] text-slate-700" />
                )}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Auto Update Banner */}
      <div className="relative z-10 max-w-md mx-auto px-4 pt-3 empty:hidden">
        <UpdateBanner />
      </div>

      {/* Live Class Check-In Reminder Banner (fires after class starts on Mon–Fri) */}
      {showPromptBanner && activePrompt && (
        <div className="relative z-10 max-w-md mx-auto px-4 pt-3 animate-fade-slide-up">
          <div className="glass-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {activePrompt.group.subject.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Started {formatTime12h(activePrompt.startedAt)} · Mark attendance
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedPromptKey(promptKey)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Dismiss reminder"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={(e) => handlePromptMark('present', e)}
                className="tactile-btn flex-1 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Present
              </button>
              <button
                type="button"
                onClick={(e) => handlePromptMark('absent', e)}
                className="tactile-btn flex-1 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Absent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 max-w-md mx-auto px-4 pt-4">
        {selectedSubjectId ? (
          <SubjectDetailScreen
            key={selectedSubjectId}
            subjectId={selectedSubjectId}
            onBack={() => {
              playSound('whoosh');
              setSelectedSubjectId(null);
            }}
            onOpenMarkSheet={setMarkTarget}
          />
        ) : (
          <div key={activeTab}>
            {activeTab === 'home' && (
              <HomeScreen onOpenMarkSheet={setMarkTarget} />
            )}
            {activeTab === 'timetable' && <TimetableScreen />}
            {activeTab === 'plan_leave' && <PlanLeaveScreen />}
            {activeTab === 'history' && (
              <HistoryScreen onOpenMarkSheet={setMarkTarget} />
            )}
            {activeTab === 'settings' && (
              <SettingsScreen
                installPromptEvent={installPromptEvent}
                onTriggerInstall={handleTriggerInstall}
              />
            )}
          </div>
        )}
      </main>

      {/* Undo Toast */}
      {toast && (
        <div className="fixed safe-bottom-toast left-0 right-0 z-40 px-4 pointer-events-none">
          <div
            key={toast.id}
            className="max-w-md mx-auto pointer-events-auto relative overflow-hidden bg-slate-900/92 dark:bg-slate-800/92 backdrop-blur-xl text-white px-4 py-3 rounded-2xl shadow-lg flex items-center justify-between gap-3 animate-fade-slide-up"
          >
            <span className="text-xs font-medium">{toast.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undo && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('whoosh');
                    triggerHaptic(10);
                    toast.undo?.();
                    dismissToast();
                  }}
                  className="tactile-btn text-xs font-semibold text-white/95 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15"
                >
                  <Undo2 className="w-3 h-3" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                className="p-1 text-slate-400 hover:text-white transition"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/40 toast-timer-bar" />
          </div>
        </div>
      )}

      {/* Frosted Glass Floating Dock with Smooth Sliding Pill */}
      <nav
        aria-label="Primary Navigation"
        className="fixed safe-bottom-dock left-0 right-0 z-30 px-4 pointer-events-none"
      >
        <div className="relative max-w-md mx-auto pointer-events-auto glass-dock rounded-[24px] p-1.5">
          {!selectedSubjectId && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 bottom-1.5 rounded-[18px] accent-soft-bg transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: `calc((100% - 12px) / 5)`,
                left: '6px',
                transform: `translateX(${activeTabIndex * 100}%)`,
              }}
            />
          )}

          <div className="relative z-[1] grid grid-cols-5">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id && !selectedSubjectId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  className={`tactile-btn flex flex-col items-center justify-center py-2 rounded-[18px] transition-colors duration-200 ${
                    active
                      ? 'accent-text font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] mt-1 leading-none tracking-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Daily Attendance Marking Sheet */}
      <MarkAttendanceSheet
        target={markTarget}
        onClose={() => setMarkTarget(null)}
      />
    </div>
  );
};

export function App() {
  return (
    <AttendlyProvider>
      <AttendlyShell />
    </AttendlyProvider>
  );
}

export default App;

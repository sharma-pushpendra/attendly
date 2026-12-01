import {
  CalendarClock,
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
import React, { useEffect, useRef, useState } from 'react';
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
  emitFX,
  getEventPoint,
  loadFXPreferences,
  playSound,
  saveFXPreferences,
  triggerCelebrateFX,
  triggerHaptic,
  triggerSparkleFX,
  type FXPreferences,
} from './utils/fx';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-[19px] h-[19px]" /> },
  {
    id: 'timetable',
    label: 'Timetable',
    icon: <CalendarClock className="w-[19px] h-[19px]" />,
  },
  {
    id: 'plan_leave',
    label: 'Plan Leave',
    icon: <Umbrella className="w-[19px] h-[19px]" />,
  },
  { id: 'history', label: 'History', icon: <History className="w-[19px] h-[19px]" /> },
  {
    id: 'settings',
    label: 'Settings',
    icon: <Settings className="w-[19px] h-[19px]" />,
  },
];

const EASTER_EGG_LINES = [
  'Attendance Legend! 🏆',
  '75% Club VIP ✨',
  'Bunk Strategist Pro ☂️',
  'Semester Boss Mode 🔥',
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
    loadSampleData,
    importBackup,
    toggleDarkMode,
  } = useAttendly();

  const [onboardingActive, setOnboardingActive] = useState(false);
  const [markTarget, setMarkTarget] = useState<MarkSheetTarget | null>(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Interactive FX UI state
  const [fxPrefs, setFxPrefs] = useState<FXPreferences>(() => loadFXPreferences());
  const [logoBounce, setLogoBounce] = useState(false);
  const [themeSpin, setThemeSpin] = useState(false);
  const [bouncingTab, setBouncingTab] = useState<ActiveTab | null>(null);
  const logoTapCount = useRef(0);
  const logoTapTimer = useRef<number | null>(null);

  useEffect(() => {
    const syncPrefs = (e: Event) => {
      const custom = e as CustomEvent<FXPreferences>;
      if (custom.detail) setFxPrefs(custom.detail);
    };
    window.addEventListener('attendly:fx-prefs', syncPrefs);
    return () => window.removeEventListener('attendly:fx-prefs', syncPrefs);
  }, []);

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

  const handleLogoTap = (e: React.MouseEvent) => {
    setLogoBounce(true);
    window.setTimeout(() => setLogoBounce(false), 380);
    logoTapCount.current += 1;

    if (logoTapTimer.current) window.clearTimeout(logoTapTimer.current);
    logoTapTimer.current = window.setTimeout(() => {
      logoTapCount.current = 0;
    }, 1200);

    if (logoTapCount.current >= 3) {
      logoTapCount.current = 0;
      const line =
        EASTER_EGG_LINES[Math.floor(Math.random() * EASTER_EGG_LINES.length)];
      triggerCelebrateFX(e, line);
    } else {
      triggerSparkleFX(e);
    }
  };

  const handleToggleSound = (e: React.MouseEvent) => {
    const next: FXPreferences = {
      ...fxPrefs,
      soundEnabled: !fxPrefs.soundEnabled,
    };
    saveFXPreferences(next);
    setFxPrefs(next);
    triggerHaptic(12);
    if (next.soundEnabled) {
      playSound('pop');
      const pt = getEventPoint(e);
      emitFX({ type: 'badge', x: pt.x - 10, y: pt.y + 28, text: 'FX Sound ON 🔊', color: '#4F46E5' });
    } else {
      const pt = getEventPoint(e);
      emitFX({ type: 'badge', x: pt.x - 10, y: pt.y + 28, text: 'Sound Muted 🔇', color: '#64748B' });
    }
  };

  const handleToggleDark = (e: React.MouseEvent) => {
    const pt = getEventPoint(e);
    setThemeSpin(true);
    window.setTimeout(() => setThemeSpin(false), 450);
    playSound('toggle');
    triggerHaptic(14);
    emitFX({
      type: 'theme_wave',
      x: pt.x,
      y: pt.y,
      color: data.settings.darkMode ? '#F59E0B' : '#6366F1',
    });
    toggleDarkMode();
  };

  const handleTabSelect = (tabId: ActiveTab, e: React.MouseEvent) => {
    if (tabId !== activeTab || selectedSubjectId) {
      playSound('tick');
      triggerHaptic(10);
      const pt = getEventPoint(e);
      emitFX({ type: 'ripple', x: pt.x, y: pt.y, color: '#6366F1' });
    } else {
      playSound('tap');
    }
    setBouncingTab(tabId);
    window.setTimeout(() => setBouncingTab(null), 360);
    setSelectedSubjectId(null);
    setActiveTab(tabId);
  };

  // First-time launch flow (Splash / Onboarding)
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
              triggerCelebrateFX(undefined, 'Welcome to Attendly! 🎉');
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
          onExploreSample={loadSampleData}
          onImportBackup={importBackup}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FB] dark:bg-[#090E1C] text-slate-900 dark:text-slate-100 pb-28 transition-colors duration-300">
      <InteractionFXLayer />

      {/* Top App Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6FB]/85 dark:bg-[#090E1C]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={handleLogoTap}
            className="flex items-center gap-2.5 min-w-0 text-left group focus:outline-none"
            title="Tap 3 times for a surprise!"
          >
            <div
              className={`transition-transform duration-300 group-hover:scale-105 ${
                logoBounce ? 'animate-spring-pop' : ''
              }`}
            >
              <AttendlyLogo size={34} className="shadow-sm rounded-[10px]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                {APP_META.name}
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-soft" />
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {data.profile.semesterName ||
                  data.profile.collegeName ||
                  APP_META.tagline}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSound}
              className="tactile-btn p-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700"
              aria-label={fxPrefs.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={fxPrefs.soundEnabled ? 'Sound FX: ON' : 'Sound FX: OFF'}
            >
              {fxPrefs.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleDark}
              className="tactile-btn p-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700"
              aria-label="Toggle dark mode"
            >
              <span
                className={`block transition-transform duration-500 ${
                  themeSpin ? 'rotate-180 scale-110' : ''
                }`}
              >
                {data.settings.darkMode ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-700" />
                )}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto px-4 pt-4">
        <UpdateBanner />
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

      {/* Glass Undo Toast with Countdown Bar */}
      {toast && (
        <div className="fixed bottom-24 left-0 right-0 z-40 px-4 pointer-events-none">
          <div
            key={toast.id}
            className="max-w-md mx-auto pointer-events-auto relative overflow-hidden bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-xl text-white px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-3 animate-fade-slide-up border border-white/10"
          >
            <span className="text-xs font-medium">{toast.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undo && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('whoosh');
                    triggerHaptic(12);
                    toast.undo?.();
                    dismissToast();
                  }}
                  className="tactile-btn text-xs font-bold text-indigo-300 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/20"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                className="p-1 text-slate-400 hover:text-white transition"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-indigo-500/70 toast-timer-bar" />
          </div>
        </div>
      )}

      {/* Floating Glass 5-Tab Navigation Dock */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-3 left-0 right-0 z-30 px-3 pointer-events-none"
      >
        <div className="max-w-md mx-auto pointer-events-auto bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/70 rounded-[26px] shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_14px_34px_-8px_rgba(0,0,0,0.65)] grid grid-cols-5 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id && !selectedSubjectId;
            const bouncing = bouncingTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleTabSelect(item.id, e)}
                className={`tactile-btn relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all duration-200 ${
                  active
                    ? 'text-[#1E2A5E] dark:text-indigo-300 font-bold'
                    : 'text-slate-400 dark:text-slate-500 font-medium hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all duration-200 ${
                    active
                      ? 'bg-indigo-100/90 dark:bg-indigo-500/20 shadow-xs -translate-y-0.5'
                      : ''
                  } ${bouncing ? 'animate-spring-pop' : ''}`}
                >
                  {item.icon}
                </div>
                <span className="text-[10px] mt-0.5 leading-none">{item.label}</span>
                {active && (
                  <span className="w-1 h-1 rounded-full bg-[#1E2A5E] dark:bg-indigo-400 mt-1 animate-spring-pop" />
                )}
              </button>
            );
          })}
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

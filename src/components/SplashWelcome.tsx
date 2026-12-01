import { ArrowRight, CalendarCheck2, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { APP_META } from '../types/attendly';
import { triggerCelebrateFX, triggerSparkleFX, triggerTapFX } from '../utils/fx';
import { AttendlyLogo } from './AttendlyLogo';
import { TactileButton } from './InteractiveUI';

interface SplashWelcomeProps {
  onStartSetup: () => void;
  onExploreSample: () => void;
  onImportBackup: (rawJson: string) => void;
}

export const SplashWelcome: React.FC<SplashWelcomeProps> = ({
  onStartSetup,
  onExploreSample,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportError(null);
      triggerCelebrateFX(undefined, 'Backup Restored! ✨');
      onImportBackup(text);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Could not read that backup file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col justify-between bg-[#F4F6FB] dark:bg-[#090E1C] px-5 py-8 max-w-md mx-auto">
      {/* Ambient floating gradient orbs */}
      <div
        className="pointer-events-none absolute -top-20 -right-16 w-60 h-60 rounded-full bg-indigo-400/15 dark:bg-indigo-500/15 blur-3xl animate-float-slow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-1/2 -left-24 w-56 h-56 rounded-full bg-emerald-400/12 dark:bg-emerald-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-[1] pt-4">
        <button
          type="button"
          onClick={(e) => triggerSparkleFX(e, 'Attendly Ready! ✨')}
          className="tactile-btn flex items-center gap-3 mb-8 text-left"
        >
          <AttendlyLogo size={50} className="shadow-md rounded-2xl" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {APP_META.name}
            </h1>
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {APP_META.tagline}
            </p>
          </div>
        </button>

        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight mb-3 animate-fade-slide-up">
          Plan your college attendance without guesswork.
        </h2>
        <p
          className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-7 animate-fade-slide-up"
          style={{ animationDelay: '70ms' }}
        >
          Know how many classes or college days you can safely miss, track daily classes in
          two taps, and stay ahead of your target percentage.
        </p>

        <div className="space-y-3">
          <div
            onClick={(e) => triggerTapFX(e, 'pop')}
            className="interactive-card cursor-pointer flex items-start gap-3 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-xs animate-fade-slide-up"
            style={{ animationDelay: '130ms' }}
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Built for real college rules
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Handles mid-semester start totals, one-unit-per-day subjects, labs,
                cancellations, and replacement periods accurately.
              </p>
            </div>
          </div>

          <div
            onClick={(e) => triggerTapFX(e, 'pop')}
            className="interactive-card cursor-pointer flex items-start gap-3 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-xs animate-fade-slide-up"
            style={{ animationDelay: '200ms' }}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Private, offline-first, no login required
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Everything stays locally on your phone with instant JSON backup export and
                restore anytime.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-[1] pt-8 space-y-3">
        {importError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 animate-shake-gentle">
            {importError}
          </div>
        )}

        <TactileButton
          type="button"
          shimmer
          sound="whoosh"
          onClick={onStartSetup}
          className="w-full py-3.5 px-5 rounded-2xl hero-mesh text-white font-bold text-sm shadow-lg shadow-indigo-900/25"
        >
          Start Setup (3–5 min)
          <ArrowRight className="w-4 h-4" />
        </TactileButton>

        <TactileButton
          type="button"
          sound="none"
          rippleColor="rgba(99, 102, 241, 0.22)"
          onClick={(e) => {
            triggerSparkleFX(e, 'Sample Loaded! ✨');
            onExploreSample();
          }}
          className="w-full py-3.5 px-5 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-bold text-sm border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 shadow-xs"
        >
          <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          Explore with Sample Data
        </TactileButton>

        <TactileButton
          type="button"
          sound="tap"
          rippleColor="rgba(100, 116, 139, 0.18)"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2.5 px-4 rounded-xl text-slate-600 dark:text-slate-400 font-semibold text-xs hover:text-slate-900 dark:hover:text-slate-200"
        >
          <Upload className="w-3.5 h-3.5" />
          Restore Attendly Backup (.json)
        </TactileButton>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};

import type React from 'react';
// Attendly Tactile Audio, Haptic & Theme Engine
// Best-in-class tuned sound & smooth motion built-in — zero extra complexity

export type SoundEffectType =
  | 'tap'
  | 'pop'
  | 'success'
  | 'celebrate'
  | 'absent'
  | 'toggle'
  | 'whoosh'
  | 'tick'
  | 'sparkle';

export type VisualFXType =
  | 'confetti'
  | 'sparkle'
  | 'ripple'
  | 'ember'
  | 'badge'
  | 'theme_wave'
  | 'rainbow';

export type AccentThemeId = 'nebula' | 'ocean' | 'forest' | 'amber' | 'obsidian';
export type CanvasThemeId = 'midnight' | 'aurora' | 'dusk' | 'sage' | 'sand' | 'mist';

export interface FXEventDetail {
  type: VisualFXType;
  x?: number;
  y?: number;
  text?: string;
  color?: string;
  intensity?: 'light' | 'medium' | 'high';
}

export interface FXPreferences {
  soundEnabled: boolean;
  accentTheme: AccentThemeId;
  canvasTheme: CanvasThemeId;
}

export interface AccentThemeSpec {
  id: AccentThemeId;
  label: string;
  swatch: string;
  primary: string;
  primaryDark: string;
  softLight: string;
  softDark: string;
  heroFrom: string;
  heroTo: string;
  heroFromDark: string;
  heroToDark: string;
}

export interface CanvasThemeSpec {
  id: CanvasThemeId;
  label: string;
  previewLight: string;
  previewDark: string;
  bgLight: string;
  bgDark: string;
  orb1Light: string;
  orb2Light: string;
  orb1Dark: string;
  orb2Dark: string;
}

export const ACCENT_THEMES: Record<AccentThemeId, AccentThemeSpec> = {
  nebula: {
    id: 'nebula',
    label: 'Nebula',
    swatch: '#7C3AED',
    primary: '#7C3AED',
    primaryDark: '#A78BFA',
    softLight: 'rgba(124, 58, 237, 0.11)',
    softDark: 'rgba(167, 139, 250, 0.16)',
    heroFrom: '#0F1736',
    heroTo: '#4C1D95',
    heroFromDark: '#0C122B',
    heroToDark: '#2E1E6B',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Ink',
    swatch: '#1E293B',
    primary: '#1E293B',
    primaryDark: '#E2E8F0',
    softLight: 'rgba(30, 41, 59, 0.08)',
    softDark: 'rgba(226, 232, 240, 0.12)',
    heroFrom: '#161B26',
    heroTo: '#293244',
    heroFromDark: '#161B26',
    heroToDark: '#232B3B',
  },
  ocean: {
    id: 'ocean',
    label: 'Ocean',
    swatch: '#0F766E',
    primary: '#0F766E',
    primaryDark: '#2DD4BF',
    softLight: 'rgba(15, 118, 110, 0.11)',
    softDark: 'rgba(45, 212, 191, 0.14)',
    heroFrom: '#0B3A42',
    heroTo: '#0F766E',
    heroFromDark: '#0A282E',
    heroToDark: '#115E59',
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    swatch: '#166534',
    primary: '#166534',
    primaryDark: '#4ADE80',
    softLight: 'rgba(22, 101, 52, 0.1)',
    softDark: 'rgba(74, 222, 128, 0.14)',
    heroFrom: '#103522',
    heroTo: '#166534',
    heroFromDark: '#0C2418',
    heroToDark: '#14532D',
  },
  amber: {
    id: 'amber',
    label: 'Clay',
    swatch: '#B45309',
    primary: '#B45309',
    primaryDark: '#FBBF24',
    softLight: 'rgba(180, 83, 9, 0.11)',
    softDark: 'rgba(251, 191, 36, 0.15)',
    heroFrom: '#451A03',
    heroTo: '#9A3412',
    heroFromDark: '#2B1104',
    heroToDark: '#7C2D12',
  },
};

export const CANVAS_THEMES: Record<CanvasThemeId, CanvasThemeSpec> = {
  midnight: {
    id: 'midnight',
    label: 'Navy',
    previewLight: 'linear-gradient(135deg, #E0E7FF 0%, #CFFAFE 100%)',
    previewDark: 'linear-gradient(135deg, #070B19 0%, #151C3D 100%)',
    bgLight: 'linear-gradient(160deg, #EEF2FF 0%, #F1F5FE 52%, #ECFAFE 100%)',
    bgDark: 'linear-gradient(160deg, #070B19 0%, #0B1228 52%, #0D1630 100%)',
    orb1Light: 'rgba(124, 58, 237, 0.18)',
    orb2Light: 'rgba(6, 182, 212, 0.18)',
    orb1Dark: 'rgba(139, 92, 246, 0.22)',
    orb2Dark: 'rgba(34, 211, 238, 0.16)',
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    previewLight: 'linear-gradient(135deg, #DBEAFE 0%, #D1FAE5 100%)',
    previewDark: 'linear-gradient(135deg, #0F1D2E 0%, #0D2624 100%)',
    bgLight: 'linear-gradient(160deg, #E8F1FC 0%, #ECF7F4 52%, #EEF2FA 100%)',
    bgDark: 'linear-gradient(160deg, #0B1522 0%, #0C1C1F 52%, #0E1320 100%)',
    orb1Light: 'rgba(56, 189, 248, 0.28)',
    orb2Light: 'rgba(52, 211, 153, 0.24)',
    orb1Dark: 'rgba(14, 165, 233, 0.2)',
    orb2Dark: 'rgba(16, 185, 129, 0.16)',
  },
  sand: {
    id: 'sand',
    label: 'Warm',
    previewLight: 'linear-gradient(135deg, #FEF3C7 0%, #FDE6D2 100%)',
    previewDark: 'linear-gradient(135deg, #211915 0%, #191614 100%)',
    bgLight: 'linear-gradient(160deg, #FBF6EE 0%, #F7EFE5 55%, #F3ECE6 100%)',
    bgDark: 'linear-gradient(160deg, #171311 0%, #1C1613 55%, #121010 100%)',
    orb1Light: 'rgba(251, 191, 36, 0.22)',
    orb2Light: 'rgba(244, 114, 182, 0.14)',
    orb1Dark: 'rgba(217, 119, 6, 0.16)',
    orb2Dark: 'rgba(180, 83, 9, 0.12)',
  },
  dusk: {
    id: 'dusk',
    label: 'Dusk',
    previewLight: 'linear-gradient(135deg, #E0E7FF 0%, #FCE7F3 100%)',
    previewDark: 'linear-gradient(135deg, #16182C 0%, #22162A 100%)',
    bgLight: 'linear-gradient(160deg, #EDF0FC 0%, #F4EEFA 55%, #FCEFF6 100%)',
    bgDark: 'linear-gradient(160deg, #101324 0%, #191326 55%, #1A111D 100%)',
    orb1Light: 'rgba(99, 102, 241, 0.22)',
    orb2Light: 'rgba(244, 114, 182, 0.18)',
    orb1Dark: 'rgba(99, 102, 241, 0.2)',
    orb2Dark: 'rgba(192, 132, 252, 0.14)',
  },
  sage: {
    id: 'sage',
    label: 'Sage',
    previewLight: 'linear-gradient(135deg, #DCFCE7 0%, #E0F2FE 100%)',
    previewDark: 'linear-gradient(135deg, #0E1F18 0%, #111D22 100%)',
    bgLight: 'linear-gradient(160deg, #EAF6EE 0%, #EDF6F2 55%, #EBF3F7 100%)',
    bgDark: 'linear-gradient(160deg, #0C1813 0%, #0E1A18 55%, #0D151B 100%)',
    orb1Light: 'rgba(34, 197, 94, 0.2)',
    orb2Light: 'rgba(45, 212, 191, 0.2)',
    orb1Dark: 'rgba(34, 197, 94, 0.15)',
    orb2Dark: 'rgba(20, 184, 166, 0.15)',
  },
  mist: {
    id: 'mist',
    label: 'Mist',
    previewLight: 'linear-gradient(135deg, #F1F5F9 0%, #E2E8F0 100%)',
    previewDark: 'linear-gradient(135deg, #11151E 0%, #1A202E 100%)',
    bgLight: 'linear-gradient(160deg, #F3F5F8 0%, #EDF1F6 55%, #F5F7FA 100%)',
    bgDark: 'linear-gradient(160deg, #0D1017 0%, #121722 55%, #0B0E14 100%)',
    orb1Light: 'rgba(148, 163, 184, 0.22)',
    orb2Light: 'rgba(100, 116, 139, 0.15)',
    orb1Dark: 'rgba(71, 85, 105, 0.22)',
    orb2Dark: 'rgba(51, 65, 85, 0.18)',
  },
};

const FX_PREFS_KEY = 'attendly_fx_prefs_v1';
export const FX_EVENT_NAME = 'attendly:fx';

const DEFAULT_PREFS: FXPreferences = {
  soundEnabled: true,
  accentTheme: 'nebula',
  canvasTheme: 'midnight',
};

let audioCtx: AudioContext | null = null;
let lastSliderTickAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtxClass) return null;
    try {
      audioCtx = new AudioCtxClass();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function loadFXPreferences(): FXPreferences {
  try {
    const raw = window.localStorage.getItem(FX_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<FXPreferences>;
    const validTheme: AccentThemeId =
      parsed.accentTheme && parsed.accentTheme in ACCENT_THEMES
        ? parsed.accentTheme
        : DEFAULT_PREFS.accentTheme;
    const validCanvas: CanvasThemeId =
      parsed.canvasTheme && parsed.canvasTheme in CANVAS_THEMES
        ? parsed.canvasTheme
        : DEFAULT_PREFS.canvasTheme;

    return {
      soundEnabled: parsed.soundEnabled ?? DEFAULT_PREFS.soundEnabled,
      accentTheme: validTheme,
      canvasTheme: validCanvas,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function applyAppearancePrefs(prefs: FXPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accent = ACCENT_THEMES[prefs.accentTheme] ?? ACCENT_THEMES.nebula;
  const canvas = CANVAS_THEMES[prefs.canvasTheme] ?? CANVAS_THEMES.midnight;

  root.dataset.accent = accent.id;
  root.dataset.canvas = canvas.id;

  root.style.setProperty('--accent', accent.primary);
  root.style.setProperty('--accent-dark', accent.primaryDark);
  root.style.setProperty('--accent-soft', accent.softLight);
  root.style.setProperty('--accent-soft-dark', accent.softDark);
  root.style.setProperty('--hero-from', accent.heroFrom);
  root.style.setProperty('--hero-to', accent.heroTo);
  root.style.setProperty('--hero-from-dark', accent.heroFromDark);
  root.style.setProperty('--hero-to-dark', accent.heroToDark);

  root.style.setProperty('--canvas-bg-light', canvas.bgLight);
  root.style.setProperty('--canvas-bg-dark', canvas.bgDark);
  root.style.setProperty('--canvas-orb1-light', canvas.orb1Light);
  root.style.setProperty('--canvas-orb2-light', canvas.orb2Light);
  root.style.setProperty('--canvas-orb1-dark', canvas.orb1Dark);
  root.style.setProperty('--canvas-orb2-dark', canvas.orb2Dark);
}

export function saveFXPreferences(prefs: FXPreferences): void {
  try {
    window.localStorage.setItem(FX_PREFS_KEY, JSON.stringify(prefs));
    applyAppearancePrefs(prefs);
    window.dispatchEvent(new CustomEvent('attendly:fx-prefs', { detail: prefs }));
  } catch {
    // Ignore storage errors
  }
}

export function triggerHaptic(pattern: number | number[] = 10): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported devices
    }
  }
}

function playTone(
  ctx: AudioContext,
  master: AudioNode,
  opts: {
    freq: number;
    endFreq?: number;
    delay?: number;
    duration: number;
    peak: number;
    type?: OscillatorType;
  }
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, start);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + opts.duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(opts.peak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + opts.duration + 0.015);
}

// Single best tuned warm-glass audio profile (built-in)
export function playSound(type: SoundEffectType): void {
  const prefs = loadFXPreferences();
  if (!prefs.soundEnabled) return;

  if (type === 'tick') {
    const nowMs = Date.now();
    if (nowMs - lastSliderTickAt < 38) return;
    lastSliderTickAt = nowMs;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.7;

    const master = ctx.createGain();
    master.gain.value = 0.65;
    filter.connect(master);
    master.connect(ctx.destination);

    if (type === 'tap') {
      playTone(ctx, filter, {
        freq: 410,
        endFreq: 250,
        duration: 0.042,
        peak: 0.13,
      });
      return;
    }

    if (type === 'tick') {
      playTone(ctx, filter, {
        freq: 620,
        endFreq: 460,
        duration: 0.026,
        peak: 0.085,
      });
      return;
    }

    if (type === 'pop') {
      playTone(ctx, filter, {
        freq: 360,
        endFreq: 540,
        duration: 0.062,
        peak: 0.13,
      });
      return;
    }

    if (type === 'toggle') {
      playTone(ctx, filter, {
        freq: 340,
        endFreq: 510,
        duration: 0.055,
        peak: 0.1,
      });
      playTone(ctx, filter, {
        freq: 680,
        delay: 0.03,
        duration: 0.06,
        peak: 0.055,
      });
      return;
    }

    if (type === 'whoosh') {
      playTone(ctx, filter, {
        freq: 220,
        endFreq: 380,
        duration: 0.08,
        peak: 0.08,
      });
      return;
    }

    if (type === 'absent') {
      playTone(ctx, filter, {
        freq: 255,
        endFreq: 192,
        duration: 0.125,
        peak: 0.12,
      });
      playTone(ctx, filter, {
        freq: 204,
        delay: 0.055,
        endFreq: 162,
        duration: 0.11,
        peak: 0.075,
      });
      return;
    }

    if (type === 'success') {
      playTone(ctx, filter, { freq: 392, duration: 0.16, peak: 0.13 });
      playTone(ctx, filter, { freq: 587.33, delay: 0.055, duration: 0.24, peak: 0.12 });
      return;
    }

    if (type === 'sparkle') {
      playTone(ctx, filter, { freq: 523.25, duration: 0.14, peak: 0.09 });
      playTone(ctx, filter, { freq: 783.99, delay: 0.045, duration: 0.2, peak: 0.08 });
      return;
    }

    if (type === 'celebrate') {
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((f, idx) => {
        playTone(ctx, filter, {
          freq: f,
          delay: idx * 0.052,
          duration: 0.27,
          peak: 0.095,
        });
      });
    }
  } catch {
    // Ignore audio errors
  }
}

export function emitFX(detail: FXEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<FXEventDetail>(FX_EVENT_NAME, { detail }));
}

export function getEventPoint(
  e?: React.MouseEvent | React.TouchEvent | MouseEvent
): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 200, y: 300 };
  if (e && 'clientX' in e && typeof e.clientX === 'number' && e.clientX > 0) {
    return { x: e.clientX, y: e.clientY };
  }
  if (e && 'currentTarget' in e && e.currentTarget instanceof HTMLElement) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
}

export function triggerPresentFX(e?: React.MouseEvent, _badgeText?: string): void {
  const { x, y } = getEventPoint(e);
  playSound('success');
  triggerHaptic([10, 22, 12]);
  emitFX({ type: 'ripple', x, y, color: '#0D9488' });
}

export function triggerAbsentFX(e?: React.MouseEvent, _badgeText?: string): void {
  const { x, y } = getEventPoint(e);
  playSound('absent');
  triggerHaptic(18);
  emitFX({ type: 'ripple', x, y, color: '#D97757' });
}

export function triggerCelebrateFX(e?: React.MouseEvent, _badgeText?: string): void {
  const { x, y } = getEventPoint(e);
  playSound('celebrate');
  triggerHaptic([12, 24, 12, 24, 24]);
  emitFX({ type: 'ripple', x, y, color: '#0D9488' });
  emitFX({ type: 'confetti', x, y, intensity: 'light' });
}

export function triggerSparkleFX(e?: React.MouseEvent, _badgeText?: string): void {
  const { x, y } = getEventPoint(e);
  playSound('sparkle');
  triggerHaptic(8);
  emitFX({ type: 'ripple', x, y, color: '#0F766E' });
}

export function triggerTapFX(
  e?: React.MouseEvent,
  sound: SoundEffectType = 'tap'
): void {
  const { x, y } = getEventPoint(e);
  playSound(sound);
  triggerHaptic(8);
  emitFX({ type: 'ripple', x, y });
}

import type React from 'react';
// Tactile Micro-Interaction, Sound & Haptic Engine for Attendly
// Zero external dependencies — pure Web Audio API + Vibration API + CustomEvent bus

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
  hapticsEnabled: boolean;
  animationsEnabled: boolean;
}

const FX_PREFS_KEY = 'attendly_fx_prefs_v1';
export const FX_EVENT_NAME = 'attendly:fx';

const DEFAULT_PREFS: FXPreferences = {
  soundEnabled: true,
  hapticsEnabled: true,
  animationsEnabled: true,
};

let audioCtx: AudioContext | null = null;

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
    return {
      soundEnabled: parsed.soundEnabled ?? DEFAULT_PREFS.soundEnabled,
      hapticsEnabled: parsed.hapticsEnabled ?? DEFAULT_PREFS.hapticsEnabled,
      animationsEnabled:
        parsed.animationsEnabled ?? DEFAULT_PREFS.animationsEnabled,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveFXPreferences(prefs: FXPreferences): void {
  try {
    window.localStorage.setItem(FX_PREFS_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('attendly:fx-prefs', { detail: prefs }));
  } catch {
    // Ignore storage errors
  }
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  const prefs = loadFXPreferences();
  if (!prefs.hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export function playSound(type: SoundEffectType): void {
  const prefs = loadFXPreferences();
  if (!prefs.soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  try {
    if (type === 'tap' || type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'tick' ? 680 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(type === 'tick' ? 420 : 280, now + 0.045);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (type === 'pop' || type === 'toggle') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(type === 'toggle' ? 380 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(type === 'toggle' ? 620 : 760, now + 0.07);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
      return;
    }

    if (type === 'whoosh') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (type === 'absent') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    if (type === 'success') {
      const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.075, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
      return;
    }

    if (type === 'sparkle' || type === 'celebrate') {
      const notes =
        type === 'celebrate'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
          : [783.99, 1046.5, 1318.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        const start = now + idx * 0.05;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.07, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.23);
      });
    }
  } catch {
    // Ignore Web Audio errors
  }
}

export function emitFX(detail: FXEventDetail): void {
  const prefs = loadFXPreferences();
  if (!prefs.animationsEnabled) return;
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

export function triggerPresentFX(
  e?: React.MouseEvent,
  badgeText = '+1 Present! ✨'
): void {
  const { x, y } = getEventPoint(e);
  playSound('success');
  triggerHaptic([14, 35, 22]);
  emitFX({ type: 'confetti', x, y, intensity: 'medium' });
  emitFX({ type: 'badge', x, y: y - 12, text: badgeText, color: '#10B981' });
}

export function triggerAbsentFX(
  e?: React.MouseEvent,
  badgeText = 'Marked Absent'
): void {
  const { x, y } = getEventPoint(e);
  playSound('absent');
  triggerHaptic([24, 30, 18]);
  emitFX({ type: 'ember', x, y, color: '#EF4444' });
  emitFX({ type: 'badge', x, y: y - 12, text: badgeText, color: '#EF4444' });
}

export function triggerCelebrateFX(
  e?: React.MouseEvent,
  badgeText = 'All Clear! 🎉'
): void {
  const { x, y } = getEventPoint(e);
  playSound('celebrate');
  triggerHaptic([15, 28, 15, 28, 35]);
  emitFX({ type: 'rainbow', x, y, intensity: 'high' });
  emitFX({ type: 'badge', x, y: y - 18, text: badgeText, color: '#6366F1' });
}

export function triggerSparkleFX(
  e?: React.MouseEvent,
  badgeText?: string
): void {
  const { x, y } = getEventPoint(e);
  playSound('sparkle');
  triggerHaptic(14);
  emitFX({ type: 'sparkle', x, y, intensity: 'medium' });
  if (badgeText) {
    emitFX({ type: 'badge', x, y: y - 14, text: badgeText, color: '#6366F1' });
  }
}

export function triggerTapFX(
  e?: React.MouseEvent,
  sound: SoundEffectType = 'tap'
): void {
  const { x, y } = getEventPoint(e);
  playSound(sound);
  triggerHaptic(10);
  emitFX({ type: 'ripple', x, y });
}

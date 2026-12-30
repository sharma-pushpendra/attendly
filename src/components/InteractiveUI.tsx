import React, { useEffect, useRef, useState } from 'react';
import {
  playSound,
  triggerHaptic,
  type SoundEffectType,
} from '../utils/fx';

// 1. TactileButton — Crisp press physics, subtle ripple, and filtered sound/haptic
interface TactileButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  sound?: SoundEffectType | 'none';
  haptic?: boolean;
  rippleColor?: string;
  shimmer?: boolean;
}

interface RipplePoint {
  id: number;
  x: number;
  y: number;
  size: number;
}

let rippleCounter = 1;

export const TactileButton: React.FC<TactileButtonProps> = ({
  children,
  className = '',
  onClick,
  sound = 'tap',
  haptic = true,
  rippleColor = 'rgba(255, 255, 255, 0.24)',
  shimmer: _shimmer,
  disabled,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RipplePoint[]>([]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.4;
    const x = e.clientX ? e.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = e.clientY ? e.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
    const id = ++rippleCounter;

    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 460);

    if (sound !== 'none') playSound(sound);
    if (haptic) triggerHaptic(8);

    onClick?.(e);
  };

  return (
    <button
      {...rest}
      disabled={disabled}
      onClick={handleClick}
      className={`tactile-btn relative overflow-hidden select-none ${className}`}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="btn-ripple"
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
            backgroundColor: rippleColor,
          }}
        />
      ))}
      <span className="relative z-[1] inline-flex items-center justify-center gap-1.5 w-full">
        {children}
      </span>
    </button>
  );
};

// 2. ModernSwitch — Crisp iOS/Linear-style spring toggle switch
interface ModernSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}

export const ModernSwitch: React.FC<ModernSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => {
        playSound('toggle');
        triggerHaptic(10);
        onChange(!checked);
      }}
      className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full p-[2.5px] transition-colors duration-200 focus:outline-none ${
        checked ? 'accent-bg' : 'bg-slate-200 dark:bg-slate-700'
      }`}
    >
      <span
        className={`h-[21px] w-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          checked ? 'translate-x-[20px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
};

// 3. ModernSlider — Sleek tactile range slider with filled progress track & tick sound
interface ModernSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  label?: string;
  onChange: (value: number) => void;
}

export const ModernSlider: React.FC<ModernSliderProps> = ({
  value,
  min,
  max,
  step = 1,
  suffix = '',
  label,
  onChange,
}) => {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {label}
          </span>
          <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-md accent-soft-bg">
            {value}
            {suffix}
          </span>
        </div>
      )}
      <div className="relative flex items-center py-1">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const next = Number(e.target.value);
            playSound('tick');
            triggerHaptic(6);
            onChange(next);
          }}
          className="modern-slider"
          style={{
            background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, rgba(148,163,184,0.28) ${pct}%, rgba(148,163,184,0.28) 100%)`,
          }}
        />
      </div>
    </div>
  );
};

// 4. AnimatedCounter — Smooth eased number roll
interface AnimatedCounterProps {
  value: number | null;
  suffix?: string;
  decimals?: number;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  suffix = '',
  decimals = 0,
  className = '',
}) => {
  const [display, setDisplay] = useState<number>(value ?? 0);
  const prevRef = useRef<number>(value ?? 0);

  useEffect(() => {
    if (value === null) return;
    const from = prevRef.current;
    const to = value;
    prevRef.current = to;
    if (from === to) {
      setDisplay(to);
      return;
    }

    const duration = 380;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  if (value === null) {
    return <span className={className}>—</span>;
  }

  const formatted =
    decimals > 0 ? display.toFixed(decimals) : Math.round(display).toString();

  return (
    <span className={`tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
};

// 5. AttendanceRing — Crisp minimal SVG gauge with target notch
interface AttendanceRingProps {
  percentage: number | null;
  target: number;
  size?: number;
  strokeWidth?: number;
  variant?: 'hero' | 'card';
  health?: 'safe' | 'warning' | 'critical' | 'unstarted';
}

export const AttendanceRing: React.FC<AttendanceRingProps> = ({
  percentage,
  target,
  size = 84,
  strokeWidth = 7,
  variant = 'hero',
  health = 'safe',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = percentage === null ? 0 : Math.min(100, Math.max(0, percentage));
  const offset = circumference - (pct / 100) * circumference;

  const targetAngleRad = ((target / 100) * 360 - 90) * (Math.PI / 180);
  const cx = size / 2;
  const cy = size / 2;
  const markerX = cx + radius * Math.cos(targetAngleRad);
  const markerY = cy + radius * Math.sin(targetAngleRad);

  const strokeColor =
    variant === 'hero'
      ? pct >= target
        ? '#C5ED72'
        : pct >= target - 5
          ? '#FCD34D'
          : '#F46149'
      : health === 'critical'
        ? '#F46149'
        : health === 'warning'
          ? '#D97706'
          : health === 'safe'
            ? '#65A30D'
            : '#94A3B8';

  const trackColor =
    variant === 'hero' ? 'rgba(255,255,255,0.14)' : 'rgba(148,163,184,0.2)';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="overflow-visible">
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{
            transition: 'stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1), stroke 260ms ease',
          }}
        />
        <circle
          cx={markerX}
          cy={markerY}
          r={2.8}
          fill={variant === 'hero' ? '#FFFFFF' : '#0F172A'}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedCounter
          value={percentage}
          suffix="%"
          decimals={percentage !== null && !Number.isInteger(percentage) ? 1 : 0}
          className={
            variant === 'hero'
              ? 'font-display text-base font-extrabold tracking-tight text-white leading-none'
              : 'text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none'
          }
        />
      </div>
    </div>
  );
};

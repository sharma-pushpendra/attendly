import React, { useEffect, useRef, useState } from 'react';
import {
  playSound,
  triggerHaptic,
  type SoundEffectType,
} from '../utils/fx';

// 1. TactileButton — Pointer-origin ripple + spring physics + sound/haptic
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
  rippleColor = 'rgba(255, 255, 255, 0.35)',
  shimmer = false,
  disabled,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RipplePoint[]>([]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.45;
    const x = e.clientX ? e.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = e.clientY ? e.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
    const id = ++rippleCounter;

    setRipples((prev) => [...prev.slice(-3), { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);

    if (sound !== 'none') playSound(sound);
    if (haptic) triggerHaptic(10);

    onClick?.(e);
  };

  return (
    <button
      {...rest}
      disabled={disabled}
      onClick={handleClick}
      className={`tactile-btn relative overflow-hidden select-none ${
        shimmer ? 'btn-shimmer' : ''
      } ${className}`}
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

// 2. AnimatedCounter — Smooth spring-eased number rolling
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

    const duration = 420;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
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

// 3. AttendanceRing — Animated SVG circular progress gauge with target notch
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
  size = 92,
  strokeWidth = 8,
  variant = 'hero',
  health = 'safe',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = percentage === null ? 0 : Math.min(100, Math.max(0, percentage));
  const offset = circumference - (pct / 100) * circumference;

  // Target marker angle (starts at -90deg top)
  const targetAngleRad = ((target / 100) * 360 - 90) * (Math.PI / 180);
  const cx = size / 2;
  const cy = size / 2;
  const markerX = cx + radius * Math.cos(targetAngleRad);
  const markerY = cy + radius * Math.sin(targetAngleRad);

  const strokeColor =
    variant === 'hero'
      ? pct >= target
        ? '#34D399'
        : pct >= target - 5
          ? '#FBBF24'
          : '#FB7185'
      : health === 'critical'
        ? '#EF4444'
        : health === 'warning'
          ? '#F59E0B'
          : health === 'safe'
            ? '#10B981'
            : '#94A3B8';

  const trackColor =
    variant === 'hero' ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.22)';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="overflow-visible">
        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {/* Animated Progress Arc */}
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
            transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease',
            filter: `drop-shadow(0 0 6px ${strokeColor}66)`,
          }}
        />
        {/* Target Notch Dot */}
        <circle
          cx={markerX}
          cy={markerY}
          r={3.2}
          fill={variant === 'hero' ? '#FFFFFF' : '#1E2A5E'}
          stroke={variant === 'hero' ? '#1E2A5E' : '#FFFFFF'}
          strokeWidth={1.5}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedCounter
          value={percentage}
          suffix="%"
          decimals={percentage !== null && !Number.isInteger(percentage) ? 1 : 0}
          className={
            variant === 'hero'
              ? 'text-lg font-extrabold tracking-tight text-white leading-none'
              : 'text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none'
          }
        />
        <span
          className={
            variant === 'hero'
              ? 'text-[9px] font-semibold text-indigo-200/90 mt-0.5 uppercase tracking-wider'
              : 'text-[9px] font-semibold text-slate-400 mt-0.5 uppercase tracking-wider'
          }
        >
          {percentage === null ? 'New' : pct >= target ? 'Safe' : 'Alert'}
        </span>
      </div>
    </div>
  );
};

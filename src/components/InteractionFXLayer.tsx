import React, { useEffect, useState } from 'react';
import { FX_EVENT_NAME, type FXEventDetail } from '../utils/fx';

interface ParticleItem {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  size: number;
  color: string;
  shape: 'rect' | 'circle' | 'star' | 'ember';
  duration: number;
}

interface FloatingBadgeItem {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

interface RippleWaveItem {
  id: number;
  x: number;
  y: number;
  color: string;
  large?: boolean;
}

const CONFETTI_COLORS = [
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#EC4899',
  '#38BDF8',
  '#A855F7',
];

const SPARKLE_COLORS = ['#818CF8', '#34D399', '#FBBF24', '#F472B6', '#38BDF8'];

let fxSeq = 1;

export const InteractionFXLayer: React.FC = () => {
  const [particles, setParticles] = useState<ParticleItem[]>([]);
  const [badges, setBadges] = useState<FloatingBadgeItem[]>([]);
  const [waves, setWaves] = useState<RippleWaveItem[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<FXEventDetail>;
      const detail = custom.detail;
      if (!detail) return;

      const x = detail.x ?? window.innerWidth / 2;
      const y = detail.y ?? window.innerHeight * 0.45;

      if (detail.type === 'badge' && detail.text) {
        const id = ++fxSeq;
        setBadges((prev) => [
          ...prev.slice(-6),
          {
            id,
            x: Math.min(window.innerWidth - 90, Math.max(90, x)),
            y: Math.max(60, y),
            text: detail.text!,
            color: detail.color ?? '#6366F1',
          },
        ]);
        window.setTimeout(() => {
          setBadges((prev) => prev.filter((b) => b.id !== id));
        }, 980);
        return;
      }

      if (detail.type === 'ripple' || detail.type === 'theme_wave') {
        const id = ++fxSeq;
        setWaves((prev) => [
          ...prev.slice(-4),
          {
            id,
            x,
            y,
            color: detail.color ?? '#6366F1',
            large: detail.type === 'theme_wave',
          },
        ]);
        window.setTimeout(
          () => {
            setWaves((prev) => prev.filter((w) => w.id !== id));
          },
          detail.type === 'theme_wave' ? 680 : 480
        );
        return;
      }

      // Particle bursts: confetti, rainbow, sparkle, ember
      const count =
        detail.type === 'rainbow'
          ? 28
          : detail.type === 'confetti'
            ? detail.intensity === 'high'
              ? 24
              : 15
            : detail.type === 'sparkle'
              ? 12
              : 10;

      const batch: ParticleItem[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
        const speed =
          detail.type === 'rainbow'
            ? 75 + Math.random() * 115
            : detail.type === 'confetti'
              ? 55 + Math.random() * 85
              : detail.type === 'sparkle'
                ? 42 + Math.random() * 64
                : 35 + Math.random() * 48;

        const dx = Math.cos(angle) * speed;
        const dy =
          Math.sin(angle) * speed -
          (detail.type === 'ember' ? 12 : detail.type === 'sparkle' ? 28 : 42);

        const colorPool =
          detail.type === 'ember'
            ? ['#EF4444', '#F97316', '#FCA5A5']
            : detail.type === 'sparkle'
              ? SPARKLE_COLORS
              : CONFETTI_COLORS;

        batch.push({
          id: ++fxSeq,
          x,
          y,
          dx,
          dy,
          rot: (Math.random() - 0.5) * 420,
          size:
            detail.type === 'sparkle'
              ? 6 + Math.random() * 5
              : 6 + Math.random() * 6,
          color: colorPool[i % colorPool.length],
          shape:
            detail.type === 'sparkle'
              ? 'star'
              : detail.type === 'ember'
                ? 'ember'
                : i % 3 === 0
                  ? 'circle'
                  : 'rect',
          duration: 620 + Math.random() * 340,
        });
      }

      const ids = new Set(batch.map((p) => p.id));
      setParticles((prev) => [...prev.slice(-45), ...batch]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 1050);
    };

    window.addEventListener(FX_EVENT_NAME, handler);
    return () => window.removeEventListener(FX_EVENT_NAME, handler);
  }, []);

  if (particles.length === 0 && badges.length === 0 && waves.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[80] overflow-hidden"
      aria-hidden="true"
    >
      {/* Expanding touch / theme waves */}
      {waves.map((w) => (
        <span
          key={w.id}
          className={w.large ? 'fx-theme-wave' : 'fx-tap-wave'}
          style={{
            left: w.x,
            top: w.y,
            borderColor: w.color,
            backgroundColor: w.large ? `${w.color}22` : 'transparent',
          }}
        />
      ))}

      {/* Particles */}
      {particles.map((p) => (
        <span
          key={p.id}
          className="fx-particle"
          style={
            {
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.shape === 'rect' ? p.size * 0.6 : p.size,
              backgroundColor: p.shape === 'star' ? 'transparent' : p.color,
              color: p.color,
              borderRadius:
                p.shape === 'circle' || p.shape === 'ember' ? '9999px' : '2px',
              '--fx-dx': `${p.dx}px`,
              '--fx-dy': `${p.dy}px`,
              '--fx-rot': `${p.rot}deg`,
              animationDuration: `${p.duration}ms`,
            } as React.CSSProperties
          }
        >
          {p.shape === 'star' ? '✦' : null}
        </span>
      ))}

      {/* Floating Feedback Badges */}
      {badges.map((b) => (
        <span
          key={b.id}
          className="fx-floating-badge"
          style={{
            left: b.x,
            top: b.y,
            backgroundColor: b.color,
          }}
        >
          {b.text}
        </span>
      ))}
    </div>
  );
};

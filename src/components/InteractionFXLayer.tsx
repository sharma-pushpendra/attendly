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
  shape: 'rect' | 'circle';
  duration: number;
}

interface RippleWaveItem {
  id: number;
  x: number;
  y: number;
  color: string;
  large?: boolean;
}

// Restrained, tasteful accent palette for optional celebration bursts
const BURST_COLORS = ['#10B981', '#0F766E', '#64748B', '#F59E0B', '#14B8A6'];

let fxSeq = 1;

export const InteractionFXLayer: React.FC = () => {
  const [particles, setParticles] = useState<ParticleItem[]>([]);
  const [waves, setWaves] = useState<RippleWaveItem[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<FXEventDetail>;
      const detail = custom.detail;
      if (!detail) return;

      const x = detail.x ?? window.innerWidth / 2;
      const y = detail.y ?? window.innerHeight * 0.45;

      // Skip noisy floating text badges for a cleaner, native-app feel
      if (detail.type === 'badge') {
        return;
      }

      if (detail.type === 'ripple' || detail.type === 'theme_wave') {
        const id = ++fxSeq;
        setWaves((prev) => [
          ...prev.slice(-3),
          {
            id,
            x,
            y,
            color: detail.color ?? '#0F766E',
            large: detail.type === 'theme_wave',
          },
        ]);
        window.setTimeout(
          () => {
            setWaves((prev) => prev.filter((w) => w.id !== id));
          },
          detail.type === 'theme_wave' ? 580 : 440
        );
        return;
      }

      // Clean minimal particle burst (subtle celebration burst)
      const count = detail.intensity === 'medium' ? 14 : 9;
      const batch: ParticleItem[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 42 + Math.random() * 58;
        const dx = Math.cos(angle) * speed;
        const dy = Math.sin(angle) * speed - 26;

        batch.push({
          id: ++fxSeq,
          x,
          y,
          dx,
          dy,
          rot: (Math.random() - 0.5) * 240,
          size: 5 + Math.random() * 4,
          color: BURST_COLORS[i % BURST_COLORS.length],
          shape: i % 2 === 0 ? 'circle' : 'rect',
          duration: 520 + Math.random() * 220,
        });
      }

      const ids = new Set(batch.map((p) => p.id));
      setParticles((prev) => [...prev.slice(-28), ...batch]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 820);
    };

    window.addEventListener(FX_EVENT_NAME, handler);
    return () => window.removeEventListener(FX_EVENT_NAME, handler);
  }, []);

  if (particles.length === 0 && waves.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[80] overflow-hidden"
      aria-hidden="true"
    >
      {waves.map((w) => (
        <span
          key={w.id}
          className={w.large ? 'fx-theme-wave' : 'fx-tap-wave'}
          style={{
            left: w.x,
            top: w.y,
            borderColor: w.color,
            backgroundColor: w.large ? `${w.color}14` : 'transparent',
          }}
        />
      ))}

      {particles.map((p) => (
        <span
          key={p.id}
          className="fx-particle"
          style={
            {
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.shape === 'rect' ? p.size * 0.65 : p.size,
              backgroundColor: p.color,
              borderRadius: p.shape === 'circle' ? '9999px' : '2px',
              '--fx-dx': `${p.dx}px`,
              '--fx-dy': `${p.dy}px`,
              '--fx-rot': `${p.rot}deg`,
              animationDuration: `${p.duration}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  SHOW_FIREWORKS,
  clampFireworksDuration,
  DEFAULT_FIREWORKS_DURATION_SEC,
} from '../services/fireworksService';

interface FestivalFireworksProps {
  enabled: boolean;
  durationSeconds?: number;
  ready?: boolean;
  previewNonce?: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  phase: number;
  radius: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
}

// Single-color glowing firefly dots (Red, Yellow, Green)
const FIREFLY_COLORS = ['#ff2e4c', '#ffd93d', '#22ff88'];

// Multi-color burst palette (Red, Yellow, Green, Blue, Pink, Gold)
const BURST_COLORS = ['#ff2e4c', '#ffd93d', '#22ff88', '#38bdf8', '#ff5db1', '#fbbf24'];

export const FestivalFireworks: React.FC<FestivalFireworksProps> = ({
  enabled,
  durationSeconds = DEFAULT_FIREWORKS_DURATION_SEC,
  ready = true,
  previewNonce = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasPlayedOnLoadRef = useRef<boolean>(false);
  const prevEnabledRef = useRef<boolean | null>(null);
  const prevPreviewNonceRef = useRef<number>(previewNonce);
  const [runId, setRunId] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const safeDurationSeconds = clampFireworksDuration(durationSeconds);
  const isActive = SHOW_FIREWORKS && enabled;

  useEffect(() => {
    if (!SHOW_FIREWORKS) {
      setIsPlaying(false);
      return;
    }

    if (!ready) return;

    const prev = prevEnabledRef.current;
    prevEnabledRef.current = isActive;

    const previewTriggered = previewNonce !== prevPreviewNonceRef.current;
    prevPreviewNonceRef.current = previewNonce;

    if (!isActive) {
      setIsPlaying(false);
      return;
    }

    // Play once automatically on page load, when Admin turns ON from OFF, or when Admin saves new time to preview
    if (!hasPlayedOnLoadRef.current || prev === false || previewTriggered) {
      hasPlayedOnLoadRef.current = true;
      setIsPlaying(true);
      setRunId((n) => n + 1);
    }
  }, [isActive, ready, previewNonce]);

  useEffect(() => {
    if (!isPlaying || !isActive || runId === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalShowMs = safeDurationSeconds * 1000;
    const spawnStopMs = Math.max(6000, totalShowMs - 2700);

    let animFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const fireflies: Firefly[] = [];
    const particles: BurstParticle[] = [];

    const spawnFirefly = () => {
      const marginX = Math.max(36, width * 0.14);
      const x = marginX + Math.random() * Math.max(40, width - marginX * 2);
      const y = height - 6;
      const targetY = height * (0.14 + Math.random() * 0.22);
      const color = FIREFLY_COLORS[Math.floor(Math.random() * FIREFLY_COLORS.length)];
      const speed = Math.max(5.5, height * (0.0085 + Math.random() * 0.0035));

      fireflies.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -speed,
        targetY,
        color,
        phase: Math.random() * Math.PI * 2,
        radius: 2.8 + Math.random() * 0.9,
      });
    };

    const burstAt = (x: number, y: number) => {
      const count = width < 640 ? 44 : 56;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
        const speed = 1.6 + Math.random() * 4.2;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
          alpha: 1,
          decay: 0.011 + Math.random() * 0.007,
          size: 1.8 + Math.random() * 1.8,
        });
      }
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let nextSpawnAt = 0;

    // Immediate opening fireflies
    spawnFirefly();
    const openingSecondTimer = setTimeout(() => {
      if (performance.now() - startTime < spawnStopMs) {
        spawnFirefly();
      }
    }, 240);
    nextSpawnAt = 620;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed >= totalShowMs) {
        ctx.clearRect(0, 0, width, height);
        setIsPlaying(false);
        return;
      }

      const dtMs = Math.min(now - lastTime, 50);
      lastTime = now;
      const dt60 = dtMs / 16.6667;

      // Spawn glowing fireflies during the active window
      if (elapsed < spawnStopMs && elapsed >= nextSpawnAt) {
        spawnFirefly();
        if (Math.random() < 0.35 && fireflies.length < 4) {
          spawnFirefly();
        }
        nextSpawnAt = elapsed + 520 + Math.random() * 340;
      }

      ctx.clearRect(0, 0, width, height);

      // Update & draw rising single-color glowing firefly dots (no rocket smoke)
      for (let i = fireflies.length - 1; i >= 0; i--) {
        const f = fireflies[i];
        f.phase += 0.14 * dt60;
        f.x += (f.vx + Math.sin(f.phase) * 0.45) * dt60;
        f.y += f.vy * dt60;

        // Soft outer firefly glow halo
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * 3.1, 0, Math.PI * 2);
        ctx.fill();

        // Bright glowing firefly core
        ctx.globalAlpha = 0.98;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();

        // Hot center dot
        ctx.globalAlpha = 0.85;
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (f.y <= f.targetY) {
          burstAt(f.x, f.y);
          fireflies.splice(i, 1);
        }
      }

      // Update & draw multi-color bursting particles falling slowly and fading away
      const drag = Math.pow(0.962, dt60);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= drag;
        p.vy = p.vy * drag + 0.042 * dt60;
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        p.alpha -= p.decay * dt60;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha * 0.28;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animFrameId = window.requestAnimationFrame(tick);
    };

    animFrameId = window.requestAnimationFrame(tick);

    return () => {
      clearTimeout(openingSecondTimer);
      window.removeEventListener('resize', resize);
      if (animFrameId) window.cancelAnimationFrame(animFrameId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [isPlaying, isActive, runId, safeDurationSeconds]);

  if (!SHOW_FIREWORKS || !isActive || !isPlaying) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[70] no-print"
      style={{ pointerEvents: 'none' }}
    />
  );
};

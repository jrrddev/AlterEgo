'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { PersonaId } from '@/lib/personas';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface PersonaMatrixConfig {
  rgb: [number, number, number];
  label: string;
  shimmerDuration: string;
  decayRate: number;
}

export const PERSONA_MATRIX_CONFIG: Record<PersonaId, PersonaMatrixConfig> = {
  sarcastic_mentor: {
    rgb: [139, 92, 246],
    label: 'Judging',
    shimmerDuration: '2.1s',
    decayRate: 5.5,
  },
  hype_coach: {
    rgb: [249, 115, 22],
    label: 'Locking in',
    shimmerDuration: '1.5s',
    decayRate: 6.8,
  },
  zen_master: {
    rgb: [20, 184, 166],
    label: 'Meditating',
    shimmerDuration: '2.8s',
    decayRate: 3.6,
  },
  noir_detective: {
    rgb: [148, 163, 184],
    label: 'Investigating',
    shimmerDuration: '2.3s',
    decayRate: 4.8,
  },
  paranoid_conspiracist: {
    rgb: [132, 204, 22],
    label: 'Connecting dots',
    shimmerDuration: '1.8s',
    decayRate: 4.2,
  },
  sassy_teen: {
    rgb: [234, 179, 8],
    label: 'Typing',
    shimmerDuration: '1.7s',
    decayRate: 5.2,
  },
  victorian_aristocrat: {
    rgb: [217, 119, 6],
    label: 'Pondering',
    shimmerDuration: '2.5s',
    decayRate: 4.0,
  },
};

// Asymmetric evidence pinboard coordinates in canonical 0..6 space
const CONSPIRACY_PINS: ReadonlyArray<[number, number]> = [
  [1, 1],
  [5, 2],
  [2, 5],
  [5, 5],
  [3, 1],
  [1, 4],
];

function buildPerimeterRing(gridSize: number): ReadonlyArray<[number, number]> {
  const max = gridSize - 1;
  const ring: Array<[number, number]> = [];
  for (let x = 0; x <= max; x++) ring.push([x, 0]);
  for (let y = 1; y <= max; y++) ring.push([max, y]);
  for (let x = max - 1; x >= 0; x--) ring.push([x, max]);
  for (let y = max - 1; y >= 1; y--) ring.push([0, y]);
  return ring;
}

const PERIMETER_RING_5 = buildPerimeterRing(5);
const PERIMETER_RING_7 = buildPerimeterRing(7);

function setCellMax(
  grid: Float32Array,
  gridSize: number,
  x: number,
  y: number,
  value: number
) {
  if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return;
  const idx = y * gridSize + x;
  if (value > grid[idx]) {
    grid[idx] = value;
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function computeTargetGrid(
  personaId: PersonaId,
  gridSize: 5 | 7,
  t: number,
  target: Float32Array
) {
  target.fill(0);
  const scale = 6 / (gridSize - 1);
  const spread = gridSize === 5 ? 1.25 : 1;
  const mid = (gridSize - 1) / 2;

  switch (personaId) {
    case 'sarcastic_mentor': {
      // Raised-brow / upper dome arc sweep with a dryly pulsing center eye
      const cx = 3;
      const cy = 3.6;
      const radius = 2.45;
      const sweepAngle = Math.PI + Math.sin(t * 2.15) * (Math.PI * 0.48);

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const dx = ux - cx;
          const dy = uy - cy;
          const dist = Math.hypot(dx, dy);
          if (uy <= 4 && Math.abs(dist - radius) < 0.85 * spread) {
            const angle = Math.atan2(dy, dx);
            const normAngle = angle < 0 ? angle + Math.PI * 2 : angle;
            const ringDist = Math.abs(normAngle - sweepAngle);
            const archGlow =
              Math.exp(-Math.pow(dist - radius, 2) / (0.28 * spread)) * 0.28;
            const headGlow =
              Math.exp(-Math.pow(ringDist, 2) / (0.24 * spread)) * 0.95;
            setCellMax(target, gridSize, x, y, Math.min(1, archGlow + headGlow));
          }
        }
      }
      const eyePulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4.2));
      setCellMax(target, gridSize, mid, gridSize === 5 ? 3 : 4, eyePulse);
      break;
    }

    case 'hype_coach': {
      // Energetic upward-surging double chevron wave
      const cycle = (t * 2.4) % 1;
      const apexY = 6.4 - cycle * 8.2;
      const k = 2.2 / spread;

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const dx = Math.abs(ux - 3);
          const primaryRow = apexY + dx * 0.85;
          const secondaryRow = apexY + 2.4 + dx * 0.85;

          const d1 = Math.abs(uy - primaryRow);
          const d2 = Math.abs(uy - secondaryRow);

          const v1 = Math.exp(-d1 * d1 * k);
          const v2 = Math.exp(-d2 * d2 * k) * 0.7;
          setCellMax(target, gridSize, x, y, Math.min(1, Math.max(v1, v2)));
        }
      }
      break;
    }

    case 'zen_master': {
      // Serene concentric breathing ripple from center
      const breath = 0.5 - 0.5 * Math.cos(t * 1.45);
      const radius = 0.35 + breath * 2.4;

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const dist = Math.hypot(ux - 3, uy - 3);
          const ring = Math.exp(-Math.pow(dist - radius, 2) / (0.42 * spread));
          const centerCalm = dist < 0.5 ? 0.45 + 0.4 * (1 - breath) : 0;
          setCellMax(target, gridSize, x, y, Math.min(1, Math.max(ring, centerCalm)));
        }
      }
      break;
    }

    case 'noir_detective': {
      // Clockwise perimeter searchlight trace with glowing tail + center clue
      const ring = gridSize === 5 ? PERIMETER_RING_5 : PERIMETER_RING_7;
      const len = ring.length;
      const tailLen = len * 0.31;
      const headRate = (len / 24) * 13.5;
      const head = ((t * headRate) % len + len) % len;

      for (let i = 0; i < len; i++) {
        const behind = (head - i + len) % len;
        if (behind < tailLen) {
          const intensity = Math.pow(1 - behind / tailLen, 1.85);
          const [px, py] = ring[i];
          setCellMax(target, gridSize, px, py, intensity);
        }
      }

      const cluePulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2));
      setCellMax(target, gridSize, mid, mid, cluePulse);
      break;
    }

    case 'paranoid_conspiracist': {
      // Signal spark zipping along an asymmetric conspiracy pin web
      const pinCount = CONSPIRACY_PINS.length;
      const speed = 2.15;
      const progress = t * speed;
      const segIdx = Math.floor(progress) % pinCount;
      const localT = progress - Math.floor(progress);

      const [ax, ay] = CONSPIRACY_PINS[segIdx];
      const [bx, by] = CONSPIRACY_PINS[(segIdx + 1) % pinCount];
      const sparkX = ax + (bx - ax) * localT;
      const sparkY = ay + (by - ay) * localT;

      const invScale = (gridSize - 1) / 6;

      for (let i = 0; i < pinCount; i++) {
        const [px, py] = CONSPIRACY_PINS[i];
        const isEndpoint = i === segIdx || i === (segIdx + 1) % pinCount;
        const gx = Math.round(px * invScale);
        const gy = Math.round(py * invScale);
        setCellMax(target, gridSize, gx, gy, isEndpoint ? 0.52 : 0.22);
      }

      const lineCutoff = 0.8 * spread;
      const sparkCutoff = 1.35 * spread;

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const lineDist = pointToSegmentDist(ux, uy, ax, ay, bx, by);
          if (lineDist < lineCutoff) {
            setCellMax(
              target,
              gridSize,
              x,
              y,
              Math.exp((-lineDist * lineDist * 3.5) / spread) * 0.35
            );
          }
          const sparkDist = Math.hypot(ux - sparkX, uy - sparkY);
          if (sparkDist < sparkCutoff) {
            setCellMax(
              target,
              gridSize,
              x,
              y,
              Math.exp((-sparkDist * sparkDist * 2.1) / spread)
            );
          }
        }
      }
      break;
    }

    case 'sassy_teen': {
      // Snappy figure-8 ribbon with trailing sparkle
      const phase = t * 2.9;
      const px = 3 + 2.55 * Math.sin(phase);
      const py = 3 + 2.55 * Math.sin(phase * 2 + 0.65);

      const tailPhase = phase - 0.55;
      const tx = 3 + 2.55 * Math.sin(tailPhase);
      const ty = 3 + 2.55 * Math.sin(tailPhase * 2 + 0.65);

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const dHead = Math.hypot(ux - px, uy - py);
          const dTail = Math.hypot(ux - tx, uy - ty);
          const vHead = Math.exp((-dHead * dHead * 1.9) / spread);
          const vTail = Math.exp((-dTail * dTail * 2.0) / spread) * 0.55;
          setCellMax(target, gridSize, x, y, Math.min(1, Math.max(vHead, vTail)));
        }
      }
      break;
    }

    case 'victorian_aristocrat': {
      // Symmetrical expanding & contracting Manhattan diamond crest
      const pulse = 0.5 - 0.5 * Math.cos(t * 1.95);
      const diamondRadius = 0.6 + pulse * 2.8;

      for (let y = 0; y < gridSize; y++) {
        const uy = y * scale;
        for (let x = 0; x < gridSize; x++) {
          const ux = x * scale;
          const manhattan = Math.abs(ux - 3) + Math.abs(uy - 3);
          const crest = Math.exp(
            -Math.pow(manhattan - diamondRadius, 2) / (0.55 * spread)
          );
          const isCardinal = x === mid || y === mid;
          const cardinalBoost =
            isCardinal && manhattan <= diamondRadius + 0.6 ? 0.22 : 0;
          const centerPearl = x === mid && y === mid ? 0.65 : 0;
          setCellMax(
            target,
            gridSize,
            x,
            y,
            Math.min(1, Math.max(crest + cardinalBoost, centerPearl))
          );
        }
      }
      break;
    }
  }
}

// Shared singleton animation loop so multiple visible icons share a single rAF
type FrameSubscriber = (now: number) => void;
const subscribers = new Set<FrameSubscriber>();
let sharedRafId: number | null = null;
let visibilityBound = false;

function handleVisibilityChange() {
  if (typeof document === 'undefined') return;
  if (document.hidden && sharedRafId !== null) {
    window.cancelAnimationFrame(sharedRafId);
    sharedRafId = null;
  } else if (!document.hidden && subscribers.size > 0 && sharedRafId === null) {
    sharedRafId = window.requestAnimationFrame(runSharedTick);
  }
}

function runSharedTick(now: number) {
  sharedRafId = null;
  if (subscribers.size === 0 || (typeof document !== 'undefined' && document.hidden)) {
    return;
  }
  for (const cb of subscribers) {
    cb(now);
  }
  if (subscribers.size > 0) {
    sharedRafId = window.requestAnimationFrame(runSharedTick);
  }
}

function subscribeTicker(cb: FrameSubscriber) {
  if (typeof window === 'undefined') return () => {};
  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = true;
  }
  subscribers.add(cb);
  if (sharedRafId === null && (typeof document === 'undefined' || !document.hidden)) {
    sharedRafId = window.requestAnimationFrame(runSharedTick);
  }
  return () => {
    subscribers.delete(cb);
    if (subscribers.size === 0 && sharedRafId !== null) {
      window.cancelAnimationFrame(sharedRafId);
      sharedRafId = null;
    }
  };
}

interface PersonaDotMatrixProps {
  personaId: PersonaId;
  canvasSize: number;
  gridSpan: number;
  dotRadius: number;
  gridSize?: 5 | 7;
  speed?: number;
  intensity?: number;
  className?: string;
  style?: CSSProperties;
}

export function PersonaDotMatrix({
  personaId,
  canvasSize,
  gridSpan,
  dotRadius,
  gridSize,
  speed = 1,
  intensity = 1,
  className,
  style,
}: PersonaDotMatrixProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resolvedGridSize: 5 | 7 = gridSize ?? (canvasSize <= 22 ? 5 : 7);
  const config = PERSONA_MATRIX_CONFIG[personaId];
  const [r, g, b] = config.rgb;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvasSize * dpr);
    canvas.height = Math.round(canvasSize * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cellCount = resolvedGridSize * resolvedGridSize;
    const margin = (canvasSize - gridSpan) / 2;
    const step = gridSpan / (resolvedGridSize - 1);

    const displayGrid = new Float32Array(cellCount);
    const targetGrid = new Float32Array(cellCount);

    const renderFrame = (grid: Float32Array) => {
      ctx.clearRect(0, 0, canvasSize, canvasSize);

      // Base unlit LED dot matrix
      ctx.shadowBlur = 0;
      const baseAlpha = (0.16 * (0.65 + 0.35 * intensity)).toFixed(3);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${baseAlpha})`;
      for (let y = 0; y < resolvedGridSize; y++) {
        for (let x = 0; x < resolvedGridSize; x++) {
          const cx = margin + x * step;
          const cy = margin + y * step;
          ctx.beginPath();
          ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active glowing phosphor LEDs
      for (let y = 0; y < resolvedGridSize; y++) {
        for (let x = 0; x < resolvedGridSize; x++) {
          const rawV = grid[y * resolvedGridSize + x];
          if (rawV <= 0.02) continue;

          const v = Math.min(1, rawV * intensity);
          const cx = margin + x * step;
          const cy = margin + y * step;

          const hot = Math.max(0, (rawV - 0.55) / 0.45);
          const mix = Math.min(0.88, hot * 0.88 * intensity);
          const dr = Math.round(r + (255 - r) * mix);
          const dg = Math.round(g + (255 - g) * mix);
          const db = Math.round(b + (255 - b) * mix);

          ctx.shadowBlur = v * (canvasSize * 0.22);
          ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${Math.min(1, v * 0.95).toFixed(3)})`;
          ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${Math.min(1, 0.2 + v * 0.8).toFixed(3)})`;

          const radius = dotRadius * (1 + v * 0.22);
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.shadowBlur = 0;
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let unsubscribe: (() => void) | null = null;
    let isVisible = true;
    let elapsed = 0;
    let lastNow: number | null = null;

    const tick = (now: number) => {
      const dt = lastNow === null ? 0.016 : Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      elapsed += dt * speed;

      computeTargetGrid(personaId, resolvedGridSize, elapsed, targetGrid);

      const attackFactor = 1 - Math.exp(-dt * 28);
      const decayFactor = Math.exp(-dt * config.decayRate);

      for (let i = 0; i < cellCount; i++) {
        const targetVal = targetGrid[i];
        const currentVal = displayGrid[i];
        if (targetVal > currentVal) {
          displayGrid[i] = currentVal + (targetVal - currentVal) * attackFactor;
        } else {
          displayGrid[i] = Math.max(targetVal, currentVal * decayFactor);
        }
      }

      renderFrame(displayGrid);
    };

    const syncSubscription = () => {
      if (motionQuery.matches) {
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
        computeTargetGrid(personaId, resolvedGridSize, 0.85, displayGrid);
        renderFrame(displayGrid);
        return;
      }

      if (isVisible) {
        if (!unsubscribe) {
          lastNow = null;
          unsubscribe = subscribeTicker(tick);
        }
      } else if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    };

    // Paint an immediate crisp frame before first rAF
    computeTargetGrid(personaId, resolvedGridSize, 0.85, displayGrid);
    renderFrame(displayGrid);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isVisible = entry.isIntersecting;
          syncSubscription();
        },
        { rootMargin: '40px' }
      );
      observer.observe(canvas);
    }

    syncSubscription();
    motionQuery.addEventListener('change', syncSubscription);

    return () => {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      if (observer) {
        observer.disconnect();
      }
      motionQuery.removeEventListener('change', syncSubscription);
    };
  }, [
    personaId,
    canvasSize,
    gridSpan,
    dotRadius,
    resolvedGridSize,
    speed,
    intensity,
    r,
    g,
    b,
    config.decayRate,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('shrink-0 block', className)}
      style={{
        width: canvasSize,
        height: canvasSize,
        ...style,
      }}
    />
  );
}

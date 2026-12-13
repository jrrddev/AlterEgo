'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Persona, PersonaId } from '@/lib/personas';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const GRID_SIZE = 7;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;

export interface PersonaThinkingConfig {
  rgb: [number, number, number];
  label: string;
  shimmerDuration: string;
  decayRate: number;
}

export const PERSONA_THINKING_CONFIG: Record<PersonaId, PersonaThinkingConfig> = {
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

// 24-cell clockwise outer ring of a 7x7 grid
const PERIMETER_RING: ReadonlyArray<[number, number]> = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 5], [0, 4], [0, 3], [0, 2], [0, 1],
];

// Asymmetric evidence pinboard coordinates for Paranoid Theorist
const CONSPIRACY_PINS: ReadonlyArray<[number, number]> = [
  [1, 1],
  [5, 2],
  [2, 5],
  [5, 5],
  [3, 1],
  [1, 4],
];

function setCellMax(grid: Float32Array, x: number, y: number, value: number) {
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
  const idx = y * GRID_SIZE + x;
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

function computeTargetGrid(personaId: PersonaId, t: number, target: Float32Array) {
  target.fill(0);

  switch (personaId) {
    case 'sarcastic_mentor': {
      // Raised-brow / upper dome arc sweep with a dryly pulsing center eye
      const cx = 3;
      const cy = 3.6;
      const radius = 2.45;
      const sweepAngle = Math.PI + Math.sin(t * 2.15) * (Math.PI * 0.48);

      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (y <= 4 && Math.abs(dist - radius) < 0.85) {
            const angle = Math.atan2(dy, dx);
            const normAngle = angle < 0 ? angle + Math.PI * 2 : angle;
            const ringDist = Math.abs(normAngle - sweepAngle);
            const archGlow = Math.exp(-Math.pow(dist - radius, 2) / 0.28) * 0.28;
            const headGlow = Math.exp(-Math.pow(ringDist, 2) / 0.24) * 0.95;
            setCellMax(target, x, y, Math.min(1, archGlow + headGlow));
          }
        }
      }
      const eyePulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4.2));
      setCellMax(target, 3, 4, eyePulse);
      break;
    }

    case 'hype_coach': {
      // Energetic upward-surging double chevron wave
      const cycle = (t * 2.4) % 1;
      const apexY = 6.4 - cycle * 8.2;

      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const dx = Math.abs(x - 3);
          const primaryRow = apexY + dx * 0.85;
          const secondaryRow = apexY + 2.4 + dx * 0.85;

          const d1 = Math.abs(y - primaryRow);
          const d2 = Math.abs(y - secondaryRow);

          const v1 = Math.exp(-d1 * d1 * 2.2);
          const v2 = Math.exp(-d2 * d2 * 2.2) * 0.7;
          setCellMax(target, x, y, Math.min(1, Math.max(v1, v2)));
        }
      }
      break;
    }

    case 'zen_master': {
      // Serene concentric breathing ripple from center
      const breath = 0.5 - 0.5 * Math.cos(t * 1.45);
      const radius = 0.35 + breath * 2.4;

      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const dist = Math.hypot(x - 3, y - 3);
          const ring = Math.exp(-Math.pow(dist - radius, 2) / 0.42);
          const centerCalm = dist < 0.5 ? 0.45 + 0.4 * (1 - breath) : 0;
          setCellMax(target, x, y, Math.min(1, Math.max(ring, centerCalm)));
        }
      }
      break;
    }

    case 'noir_detective': {
      // Clockwise perimeter searchlight trace with glowing tail + center clue
      const len = PERIMETER_RING.length;
      const head = ((t * 13.5) % len + len) % len;

      for (let i = 0; i < len; i++) {
        const behind = (head - i + len) % len;
        if (behind < 7.5) {
          const intensity = Math.pow(1 - behind / 7.5, 1.85);
          const [px, py] = PERIMETER_RING[i];
          setCellMax(target, px, py, intensity);
        }
      }

      const cluePulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2));
      setCellMax(target, 3, 3, cluePulse);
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

      // Ambient pin glow
      for (let i = 0; i < pinCount; i++) {
        const [px, py] = CONSPIRACY_PINS[i];
        const isEndpoint = i === segIdx || i === (segIdx + 1) % pinCount;
        setCellMax(target, px, py, isEndpoint ? 0.52 : 0.22);
      }

      // Faint trace along the active string + hot moving spark
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const lineDist = pointToSegmentDist(x, y, ax, ay, bx, by);
          if (lineDist < 0.8) {
            setCellMax(target, x, y, Math.exp(-lineDist * lineDist * 3.5) * 0.35);
          }
          const sparkDist = Math.hypot(x - sparkX, y - sparkY);
          if (sparkDist < 1.35) {
            setCellMax(target, x, y, Math.exp(-sparkDist * sparkDist * 2.1));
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

      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const dHead = Math.hypot(x - px, y - py);
          const dTail = Math.hypot(x - tx, y - ty);
          const vHead = Math.exp(-dHead * dHead * 1.9);
          const vTail = Math.exp(-dTail * dTail * 2.0) * 0.55;
          setCellMax(target, x, y, Math.min(1, Math.max(vHead, vTail)));
        }
      }
      break;
    }

    case 'victorian_aristocrat': {
      // Symmetrical expanding & contracting Manhattan diamond crest
      const pulse = 0.5 - 0.5 * Math.cos(t * 1.95);
      const diamondRadius = 0.6 + pulse * 2.8;

      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const manhattan = Math.abs(x - 3) + Math.abs(y - 3);
          const crest = Math.exp(-Math.pow(manhattan - diamondRadius, 2) / 0.55);
          const isCardinal = x === 3 || y === 3;
          const cardinalBoost = isCardinal && manhattan <= diamondRadius + 0.6 ? 0.22 : 0;
          const centerPearl = x === 3 && y === 3 ? 0.65 : 0;
          setCellMax(target, x, y, Math.min(1, Math.max(crest + cardinalBoost, centerPearl)));
        }
      }
      break;
    }
  }
}

const SIZE_SPECS = {
  sm: {
    canvasSize: 28,
    gridSpan: 20,
    dotRadius: 1.1,
    pillClass: 'gap-2.5 py-1.5 pl-2 pr-4',
    textClass: 'text-xs font-medium tracking-tight',
  },
  md: {
    canvasSize: 36,
    gridSpan: 26,
    dotRadius: 1.35,
    pillClass: 'gap-3.5 py-2 pl-2.5 pr-5',
    textClass: 'text-sm font-medium tracking-tight',
  },
} as const;

interface PersonaThinkingIndicatorProps {
  persona: Persona;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function PersonaThinkingIndicator({
  persona,
  label,
  size = 'md',
  className,
}: PersonaThinkingIndicatorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const config = PERSONA_THINKING_CONFIG[persona.id];
  const displayLabel = label ?? config.label;
  const spec = SIZE_SPECS[size];
  const [r, g, b] = config.rgb;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { canvasSize, gridSpan, dotRadius } = spec;

    canvas.width = canvasSize * dpr;
    canvas.height = canvasSize * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const margin = (canvasSize - gridSpan) / 2;
    const step = gridSpan / (GRID_SIZE - 1);

    const displayGrid = new Float32Array(CELL_COUNT);
    const targetGrid = new Float32Array(CELL_COUNT);

    const renderFrame = (grid: Float32Array) => {
      ctx.clearRect(0, 0, canvasSize, canvasSize);

      // Base unlit LED dot matrix
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.17)`;
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const cx = margin + x * step;
          const cy = margin + y * step;
          ctx.beginPath();
          ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active glowing phosphor LEDs
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const v = grid[y * GRID_SIZE + x];
          if (v <= 0.02) continue;

          const cx = margin + x * step;
          const cy = margin + y * step;

          // Blend toward white-hot core at peak intensity
          const hot = Math.max(0, (v - 0.55) / 0.45);
          const mix = Math.min(0.88, hot * 0.88);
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
    let rafId: number | null = null;
    let startTime = 0;
    let lastTime = 0;

    const startLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      if (motionQuery.matches) {
        computeTargetGrid(persona.id, 0.75, displayGrid);
        renderFrame(displayGrid);
        return;
      }

      startTime = performance.now();
      lastTime = startTime;

      const tick = (now: number) => {
        const elapsed = (now - startTime) / 1000;
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        computeTargetGrid(persona.id, elapsed, targetGrid);

        const attackFactor = 1 - Math.exp(-dt * 28);
        const decayFactor = Math.exp(-dt * config.decayRate);

        for (let i = 0; i < CELL_COUNT; i++) {
          const targetVal = targetGrid[i];
          const currentVal = displayGrid[i];
          if (targetVal > currentVal) {
            displayGrid[i] = currentVal + (targetVal - currentVal) * attackFactor;
          } else {
            displayGrid[i] = Math.max(targetVal, currentVal * decayFactor);
          }
        }

        renderFrame(displayGrid);
        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    };

    startLoop();
    motionQuery.addEventListener('change', startLoop);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      motionQuery.removeEventListener('change', startLoop);
    };
  }, [persona.id, r, g, b, config.decayRate, spec]);

  const pillStyle: CSSProperties = {
    background:
      'linear-gradient(180deg, rgba(20, 20, 25, 0.96) 0%, rgba(10, 10, 13, 0.98) 100%)',
    borderColor: `rgba(${r}, ${g}, ${b}, 0.22)`,
    boxShadow: `0 8px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)`,
  };

  const textStyle = {
    '--shimmer-tint': `rgba(${Math.min(255, r + 45)}, ${Math.min(255, g + 45)}, ${Math.min(255, b + 45)}, 0.85)`,
    '--shimmer-duration': config.shimmerDuration,
  } as CSSProperties;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${persona.name} is ${displayLabel.toLowerCase()}`}
      className={cn(
        'inline-flex items-center rounded-full border backdrop-blur-md select-none transition-colors duration-300',
        spec.pillClass,
        className
      )}
      style={pillStyle}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          width: spec.canvasSize,
          height: spec.canvasSize,
        }}
        className="shrink-0"
      />
      <span
        className={cn('thinking-shimmer-text leading-none', spec.textClass)}
        style={textStyle}
      >
        {displayLabel}
      </span>
    </div>
  );
}

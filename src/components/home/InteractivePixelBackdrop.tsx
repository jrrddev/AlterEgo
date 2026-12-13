'use client';

import { useEffect, useRef } from 'react';
import type { PersonaId } from '@/lib/personas';

interface InteractivePixelBackdropProps {
  rgb: [number, number, number];
  personaId: PersonaId;
}

interface RippleWave {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
  strength: number;
}

const GRID_SPACING = 28;
const POINTER_RADIUS = 132;
const POINTER_RADIUS_SQ = POINTER_RADIUS * POINTER_RADIUS;

export function InteractivePixelBackdrop({
  rgb,
  personaId,
}: InteractivePixelBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRgbRef = useRef<[number, number, number]>(rgb);
  const currentRgbRef = useRef<[number, number, number]>([...rgb]);
  const ripplesRef = useRef<RippleWave[]>([]);
  const mountedPersonaRef = useRef<PersonaId | null>(null);

  useEffect(() => {
    targetRgbRef.current = rgb;
  }, [rgb]);

  useEffect(() => {
    if (mountedPersonaRef.current === null) {
      mountedPersonaRef.current = personaId;
      return;
    }
    if (mountedPersonaRef.current !== personaId) {
      mountedPersonaRef.current = personaId;
      const w = typeof window !== 'undefined' ? window.innerWidth : 1200;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      ripplesRef.current.push({
        x: w * 0.5,
        y: h * 0.35,
        startTime: performance.now(),
        duration: 1.05,
        maxRadius: Math.hypot(w, h) * 0.85,
        strength: 0.72,
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }
    }
  }, [personaId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;
    let energy = new Float32Array(0);

    const pointer = {
      x: -9999,
      y: -9999,
      prevX: -9999,
      prevY: -9999,
      active: false,
      lastMoveTime: 0,
    };

    const rebuildGrid = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / GRID_SPACING) + 1;
      rows = Math.ceil(height / GRID_SPACING) + 1;
      offsetX = ((width - (cols - 1) * GRID_SPACING) / 2) % GRID_SPACING;
      offsetY = ((height - (rows - 1) * GRID_SPACING) / 2) % GRID_SPACING;
      if (offsetX < 0) offsetX += GRID_SPACING;
      if (offsetY < 0) offsetY += GRID_SPACING;

      energy = new Float32Array(cols * rows);
    };

    const drawStaticBackdrop = () => {
      const [tr, tg, tb] = targetRgbRef.current;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, 0.13)`;
      ctx.beginPath();
      for (let row = 0; row < rows; row++) {
        const cy = offsetY + row * GRID_SPACING;
        for (let col = 0; col < cols; col++) {
          const cx = offsetX + col * GRID_SPACING;
          ctx.moveTo(cx + 1.1, cy);
          ctx.arc(cx, cy, 1.1, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };

    rebuildGrid();

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId: number | null = null;
    let lastNow = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointer.prevX = pointer.active ? pointer.x : e.clientX;
      pointer.prevY = pointer.active ? pointer.y : e.clientY;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.lastMoveTime = performance.now();
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (motionQuery.matches) return;
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        startTime: performance.now(),
        duration: 0.8,
        maxRadius: 340,
        strength: 0.95,
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }
    };

    const onResize = () => {
      rebuildGrid();
      if (motionQuery.matches) {
        drawStaticBackdrop();
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || motionQuery.matches) return;

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      // Smoothly lerp RGB toward active persona
      const cur = currentRgbRef.current;
      const tgt = targetRgbRef.current;
      const colorFactor = 1 - Math.exp(-dt * 6);
      cur[0] += (tgt[0] - cur[0]) * colorFactor;
      cur[1] += (tgt[1] - cur[1]) * colorFactor;
      cur[2] += (tgt[2] - cur[2]) * colorFactor;

      const r = Math.round(cur[0]);
      const g = Math.round(cur[1]);
      const b = Math.round(cur[2]);

      // Prune finished ripples
      const activeRipples = ripplesRef.current.filter(
        (rip) => (now - rip.startTime) / 1000 < rip.duration
      );
      ripplesRef.current = activeRipples;

      const decayFactor = Math.exp(-dt * 2.8);
      const isPointerRecent = pointer.active && now - pointer.lastMoveTime < 2200;
      const timeSec = now / 1000;

      // Energize dots near pointer
      if (isPointerRecent) {
        const minCol = Math.max(0, Math.floor((pointer.x - POINTER_RADIUS - offsetX) / GRID_SPACING));
        const maxCol = Math.min(cols - 1, Math.ceil((pointer.x + POINTER_RADIUS - offsetX) / GRID_SPACING));
        const minRow = Math.max(0, Math.floor((pointer.y - POINTER_RADIUS - offsetY) / GRID_SPACING));
        const maxRow = Math.min(rows - 1, Math.ceil((pointer.y + POINTER_RADIUS - offsetY) / GRID_SPACING));

        for (let row = minRow; row <= maxRow; row++) {
          const cy = offsetY + row * GRID_SPACING;
          const dy = cy - pointer.y;
          for (let col = minCol; col <= maxCol; col++) {
            const cx = offsetX + col * GRID_SPACING;
            const dx = cx - pointer.x;
            const distSq = dx * dx + dy * dy;
            if (distSq < POINTER_RADIUS_SQ) {
              const norm = 1 - distSq / POINTER_RADIUS_SQ;
              const boost = norm * norm * 0.92;
              const idx = row * cols + col;
              if (boost > energy[idx]) {
                energy[idx] = boost;
              }
            }
          }
        }
      }

      // Energize dots along active click/persona ripples
      for (let i = 0; i < activeRipples.length; i++) {
        const rip = activeRipples[i];
        const p = (now - rip.startTime) / 1000 / rip.duration;
        const radius = p * rip.maxRadius;
        const fade = (1 - p) * rip.strength;
        const band = 56;

        const minCol = Math.max(0, Math.floor((rip.x - radius - band - offsetX) / GRID_SPACING));
        const maxCol = Math.min(cols - 1, Math.ceil((rip.x + radius + band - offsetX) / GRID_SPACING));
        const minRow = Math.max(0, Math.floor((rip.y - radius - band - offsetY) / GRID_SPACING));
        const maxRow = Math.min(rows - 1, Math.ceil((rip.y + radius + band - offsetY) / GRID_SPACING));

        for (let row = minRow; row <= maxRow; row++) {
          const cy = offsetY + row * GRID_SPACING;
          for (let col = minCol; col <= maxCol; col++) {
            const cx = offsetX + col * GRID_SPACING;
            const dist = Math.hypot(cx - rip.x, cy - rip.y);
            const delta = Math.abs(dist - radius);
            if (delta < band) {
              const ringVal = Math.exp(-(delta * delta) / 900) * fade;
              const idx = row * cols + col;
              if (ringVal > energy[idx]) {
                energy[idx] = ringVal;
              }
            }
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Batch all base/unlit dots in a single path for high performance
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.beginPath();
      for (let row = 0; row < rows; row++) {
        const cy = offsetY + row * GRID_SPACING;
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col;
          energy[idx] *= decayFactor;
          if (energy[idx] <= 0.025) {
            const cx = offsetX + col * GRID_SPACING;
            ctx.moveTo(cx + 1.0, cy);
            ctx.arc(cx, cy, 1.0, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      // Subtle ambient breathing pixels + energized phosphor dots
      for (let row = 0; row < rows; row++) {
        const cy = offsetY + row * GRID_SPACING;
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col;
          let v = energy[idx];

          // Sparse deterministic ambient shimmer on ~4% of cells
          const hash = ((col * 73856093) ^ (row * 19349663)) & 31;
          if (hash === 0) {
            const ambient =
              0.12 * Math.max(0, Math.sin(timeSec * 1.15 + col * 0.7 + row * 1.1));
            if (ambient > v) v = ambient;
          }

          if (v <= 0.025) continue;

          const cx = offsetX + col * GRID_SPACING;
          const clamped = Math.min(1, v);
          const hot = Math.max(0, (clamped - 0.55) / 0.45);
          const mix = Math.min(0.85, hot * 0.85);
          const dr = Math.round(r + (255 - r) * mix);
          const dg = Math.round(g + (255 - g) * mix);
          const db = Math.round(b + (255 - b) * mix);

          ctx.shadowBlur = clamped * 11;
          ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(clamped * 0.9).toFixed(3)})`;
          ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${(0.18 + clamped * 0.78).toFixed(3)})`;

          const radius = 1.0 + clamped * 0.95;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.shadowBlur = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (motionQuery.matches) {
        drawStaticBackdrop();
        return;
      }
      if (!document.hidden) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      syncLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery.addEventListener('change', syncLoop);

    syncLoop();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', syncLoop);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}

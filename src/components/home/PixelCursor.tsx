'use client';

import { useEffect, useRef } from 'react';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import type { PersonaId } from '@/lib/personas';

interface PixelCursorProps {
  defaultRgb: [number, number, number];
  onActiveChange?: (active: boolean) => void;
}

const TRAIL_COUNT = 5;

export function PixelCursor({ defaultRgb, onActiveChange }: PixelCursorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const reticleRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const trailRefs = useRef<Array<HTMLDivElement | null>>([]);
  const defaultRgbRef = useRef<[number, number, number]>(defaultRgb);
  const hoverRgbRef = useRef<[number, number, number] | null>(null);
  const onActiveChangeRef = useRef(onActiveChange);

  useEffect(() => {
    defaultRgbRef.current = defaultRgb;
  }, [defaultRgb]);

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange;
  }, [onActiveChange]);

  useEffect(() => {
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!finePointerQuery.matches || motionQuery.matches) {
      onActiveChangeRef.current?.(false);
      return;
    }

    const state = {
      hasMoved: false,
      visible: false,
      isText: false,
      isInteractive: false,
      isPressed: false,
      targetX: -100,
      targetY: -100,
      ringX: -100,
      ringY: -100,
      ringSize: 28,
      ringRot: 0,
      curRgb: [...defaultRgbRef.current] as [number, number, number],
      trail: Array.from({ length: TRAIL_COUNT }, () => ({ x: -100, y: -100 })),
      burstProgress: 1,
      burstX: -100,
      burstY: -100,
    };

    let rafId: number | null = null;
    let lastNow = performance.now();

    const inspectTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        state.isInteractive = false;
        state.isText = false;
        hoverRgbRef.current = null;
        return;
      }

      const textEl = target.closest(
        'input, textarea, select, [contenteditable="true"]'
      );
      state.isText = Boolean(textEl);

      const interactiveEl = target.closest(
        'a, button, [role="button"], [data-cursor="interactive"]'
      );
      state.isInteractive = Boolean(interactiveEl);

      const personaEl = target.closest('[data-cursor-persona]');
      const personaAttr = personaEl?.getAttribute('data-cursor-persona') as
        | PersonaId
        | null;
      if (personaAttr && personaAttr in PERSONA_MATRIX_CONFIG) {
        hoverRgbRef.current = PERSONA_MATRIX_CONFIG[personaAttr].rgb;
      } else {
        hoverRgbRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;

      if (!state.hasMoved) {
        state.hasMoved = true;
        state.targetX = e.clientX;
        state.targetY = e.clientY;
        state.ringX = e.clientX;
        state.ringY = e.clientY;
        for (const bead of state.trail) {
          bead.x = e.clientX;
          bead.y = e.clientY;
        }
        onActiveChangeRef.current?.(true);
      }

      state.visible = true;
      state.targetX = e.clientX;
      state.targetY = e.clientY;
      inspectTarget(e.target);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      state.isPressed = true;
      state.burstProgress = 0;
      state.burstX = e.clientX;
      state.burstY = e.clientY;
      inspectTarget(e.target);
    };

    const onPointerUp = () => {
      state.isPressed = false;
    };

    const onPointerLeave = () => {
      state.visible = false;
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || !finePointerQuery.matches || motionQuery.matches) {
        return;
      }

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const rootEl = rootRef.current;
      const coreEl = coreRef.current;
      const reticleEl = reticleRef.current;
      const burstEl = burstRef.current;

      if (rootEl && coreEl && reticleEl) {
        const shouldShow = state.hasMoved && state.visible && !state.isText;
        rootEl.style.opacity = shouldShow ? '1' : '0';

        // Smooth RGB morph toward hovered persona or active default
        const tgtRgb = hoverRgbRef.current ?? defaultRgbRef.current;
        const cFactor = 1 - Math.exp(-dt * 12);
        state.curRgb[0] += (tgtRgb[0] - state.curRgb[0]) * cFactor;
        state.curRgb[1] += (tgtRgb[1] - state.curRgb[1]) * cFactor;
        state.curRgb[2] += (tgtRgb[2] - state.curRgb[2]) * cFactor;

        const r = Math.round(state.curRgb[0]);
        const g = Math.round(state.curRgb[1]);
        const b = Math.round(state.curRgb[2]);
        const rgbCss = `${r}, ${g}, ${b}`;
        rootEl.style.setProperty('--cursor-rgb', rgbCss);

        // Zero-lag center pixel
        const coreScale = state.isPressed ? 0.78 : state.isInteractive ? 1.25 : 1;
        coreEl.style.transform = `translate3d(${state.targetX}px, ${state.targetY}px, 0) translate(-50%, -50%) scale(${coreScale.toFixed(3)})`;

        // Spring-lerped pixel bracket reticle
        const ringFollow = 1 - Math.exp(-dt * 18);
        state.ringX += (state.targetX - state.ringX) * ringFollow;
        state.ringY += (state.targetY - state.ringY) * ringFollow;

        const desiredSize = state.isPressed
          ? 20
          : state.isInteractive
            ? 38
            : 26;
        const desiredRot = state.isInteractive ? 45 : 0;

        state.ringSize += (desiredSize - state.ringSize) * ringFollow;
        state.ringRot += (desiredRot - state.ringRot) * (1 - Math.exp(-dt * 14));

        reticleEl.style.width = `${state.ringSize.toFixed(1)}px`;
        reticleEl.style.height = `${state.ringSize.toFixed(1)}px`;
        reticleEl.style.transform = `translate3d(${state.ringX}px, ${state.ringY}px, 0) translate(-50%, -50%) rotate(${state.ringRot.toFixed(1)}deg)`;
        reticleEl.style.opacity = state.isInteractive ? '0.95' : '0.68';

        // Phosphor trail beads
        let prevX = state.targetX;
        let prevY = state.targetY;
        const trailFollow = 1 - Math.exp(-dt * 24);
        for (let i = 0; i < TRAIL_COUNT; i++) {
          const bead = state.trail[i];
          bead.x += (prevX - bead.x) * trailFollow;
          bead.y += (prevY - bead.y) * trailFollow;
          prevX = bead.x;
          prevY = bead.y;

          const beadEl = trailRefs.current[i];
          if (beadEl) {
            const distFromHead = Math.hypot(
              state.targetX - bead.x,
              state.targetY - bead.y
            );
            const motionOpacity = Math.min(0.65, distFromHead / 26);
            const fade = (1 - i / TRAIL_COUNT) * motionOpacity;
            const scale = 1 - i * 0.14;
            beadEl.style.opacity = fade.toFixed(3);
            beadEl.style.transform = `translate3d(${bead.x}px, ${bead.y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
          }
        }

        // Click burst pulse
        if (burstEl) {
          if (state.burstProgress < 1) {
            state.burstProgress = Math.min(1, state.burstProgress + dt * 3.1);
            const p = state.burstProgress;
            const size = 12 + p * 44;
            const opacity = (1 - p) * 0.85;
            burstEl.style.width = `${size.toFixed(1)}px`;
            burstEl.style.height = `${size.toFixed(1)}px`;
            burstEl.style.opacity = opacity.toFixed(3);
            burstEl.style.transform = `translate3d(${state.burstX}px, ${state.burstY}px, 0) translate(-50%, -50%)`;
          } else {
            burstEl.style.opacity = '0';
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (
        !finePointerQuery.matches ||
        motionQuery.matches ||
        document.hidden
      ) {
        if (!finePointerQuery.matches || motionQuery.matches) {
          onActiveChangeRef.current?.(false);
        }
        return;
      }
      lastNow = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', syncLoop);
    finePointerQuery.addEventListener('change', syncLoop);
    motionQuery.addEventListener('change', syncLoop);

    syncLoop();

    return () => {
      onActiveChangeRef.current?.(false);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', syncLoop);
      finePointerQuery.removeEventListener('change', syncLoop);
      motionQuery.removeEventListener('change', syncLoop);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] opacity-0 transition-opacity duration-200"
      style={
        {
          '--cursor-rgb': `${defaultRgb[0]}, ${defaultRgb[1]}, ${defaultRgb[2]}`,
        } as React.CSSProperties
      }
    >
      {/* Phosphor pixel trail beads */}
      {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
        <div
          key={i}
          ref={(el) => {
            trailRefs.current[i] = el;
          }}
          className="fixed top-0 left-0 w-1.5 h-1.5 rounded-[2px] opacity-0 will-change-transform"
          style={{
            backgroundColor: 'rgba(var(--cursor-rgb), 0.9)',
            boxShadow: '0 0 8px rgba(var(--cursor-rgb), 0.7)',
          }}
        />
      ))}

      {/* Click ripple burst */}
      <div
        ref={burstRef}
        className="fixed top-0 left-0 rounded-lg border opacity-0 will-change-transform"
        style={{
          borderColor: 'rgba(var(--cursor-rgb), 0.95)',
          boxShadow: '0 0 14px rgba(var(--cursor-rgb), 0.65)',
        }}
      />

      {/* 4-corner LED bracket reticle */}
      <div
        ref={reticleRef}
        className="fixed top-0 left-0 will-change-transform"
        style={{ width: 26, height: 26 }}
      >
        <span
          className="absolute top-0 left-0 w-1.5 h-1.5 border-t-2 border-l-2 rounded-tl-[2px]"
          style={{ borderColor: 'rgba(var(--cursor-rgb), 0.95)' }}
        />
        <span
          className="absolute top-0 right-0 w-1.5 h-1.5 border-t-2 border-r-2 rounded-tr-[2px]"
          style={{ borderColor: 'rgba(var(--cursor-rgb), 0.95)' }}
        />
        <span
          className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b-2 border-l-2 rounded-bl-[2px]"
          style={{ borderColor: 'rgba(var(--cursor-rgb), 0.95)' }}
        />
        <span
          className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b-2 border-r-2 rounded-br-[2px]"
          style={{ borderColor: 'rgba(var(--cursor-rgb), 0.95)' }}
        />
      </div>

      {/* Zero-lag center LED pixel */}
      <div
        ref={coreRef}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-[2px] bg-white will-change-transform"
        style={{
          boxShadow:
            '0 0 10px rgba(var(--cursor-rgb), 1), 0 0 3px rgba(255, 255, 255, 0.95)',
        }}
      />
    </div>
  );
}

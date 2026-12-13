'use client';

import { useCallback, type PointerEvent as ReactPointerEvent } from 'react';

export function usePixelSpotlight<T extends HTMLElement>() {
  const onPointerMove = useCallback((e: ReactPointerEvent<T>) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--px', `${x}px`);
    el.style.setProperty('--py', `${y}px`);
    el.style.setProperty('--spot-opacity', '1');
  }, []);

  const onPointerLeave = useCallback((e: ReactPointerEvent<T>) => {
    e.currentTarget.style.setProperty('--spot-opacity', '0');
  }, []);

  return { onPointerMove, onPointerLeave };
}

interface PixelCardOverlayProps {
  rgb: [number, number, number];
  active?: boolean;
}

export function PixelCardOverlay({ rgb, active = false }: PixelCardOverlayProps) {
  const [r, g, b] = rgb;
  const cornerOpacity = active ? 0.95 : 0.3;

  return (
    <>
      {/* Cursor-masked glowing micro dot-matrix layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity, 0)',
          backgroundImage: `radial-gradient(rgba(${r}, ${g}, ${b}, 0.42) 1.15px, transparent 1.15px)`,
          backgroundSize: '12px 12px',
          maskImage:
            'radial-gradient(170px circle at var(--px, 50%) var(--py, 50%), black 0%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(170px circle at var(--px, 50%) var(--py, 50%), black 0%, transparent 100%)',
        }}
      />

      {/* Soft persona-tinted cursor spotlight halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity, 0)',
          background: `radial-gradient(240px circle at var(--px, 50%) var(--py, 50%), rgba(${r}, ${g}, ${b}, 0.14), transparent 72%)`,
        }}
      />

      {/* Four crisp corner LED pins */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 left-2.5 w-[3px] h-[3px] rounded-[1px] transition-all duration-300 group-hover:opacity-100"
        style={{
          backgroundColor: `rgb(${r}, ${g}, ${b})`,
          opacity: cornerOpacity,
          boxShadow: active ? `0 0 8px rgba(${r}, ${g}, ${b}, 0.9)` : undefined,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-2.5 w-[3px] h-[3px] rounded-[1px] transition-all duration-300 group-hover:opacity-100"
        style={{
          backgroundColor: `rgb(${r}, ${g}, ${b})`,
          opacity: cornerOpacity,
          boxShadow: active ? `0 0 8px rgba(${r}, ${g}, ${b}, 0.9)` : undefined,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 left-2.5 w-[3px] h-[3px] rounded-[1px] transition-all duration-300 group-hover:opacity-100"
        style={{
          backgroundColor: `rgb(${r}, ${g}, ${b})`,
          opacity: cornerOpacity,
          boxShadow: active ? `0 0 8px rgba(${r}, ${g}, ${b}, 0.9)` : undefined,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 right-2.5 w-[3px] h-[3px] rounded-[1px] transition-all duration-300 group-hover:opacity-100"
        style={{
          backgroundColor: `rgb(${r}, ${g}, ${b})`,
          opacity: cornerOpacity,
          boxShadow: active ? `0 0 8px rgba(${r}, ${g}, ${b}, 0.9)` : undefined,
        }}
      />
    </>
  );
}

'use client';

import type { CSSProperties } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Persona } from '@/lib/personas';
import {
  PERSONA_MATRIX_CONFIG,
  PersonaDotMatrix,
  type PersonaMatrixConfig,
} from '@/components/PersonaDotMatrix';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type PersonaThinkingConfig = PersonaMatrixConfig;
export const PERSONA_THINKING_CONFIG = PERSONA_MATRIX_CONFIG;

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
  const config = PERSONA_MATRIX_CONFIG[persona.id];
  const displayLabel = label ?? config.label;
  const spec = SIZE_SPECS[size];
  const [r, g, b] = config.rgb;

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
      <PersonaDotMatrix
        personaId={persona.id}
        canvasSize={spec.canvasSize}
        gridSpan={spec.gridSpan}
        dotRadius={spec.dotRadius}
        gridSize={7}
        speed={1.15}
        intensity={1}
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

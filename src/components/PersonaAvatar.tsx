'use client';

import type { CSSProperties } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Persona, PersonaId } from '@/lib/personas';
import {
  PERSONA_MATRIX_CONFIG,
  PersonaDotMatrix,
} from '@/components/PersonaDotMatrix';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PersonaSigilProps {
  personaId: PersonaId;
  size?: number;
  intensity?: number;
  speed?: number;
  className?: string;
  style?: CSSProperties;
}

export function PersonaSigil({
  personaId,
  size = 20,
  intensity = 1,
  speed = 0.9,
  className,
  style,
}: PersonaSigilProps) {
  const canvasSize = Math.max(16, size);
  const gridSize: 5 | 7 = canvasSize <= 22 ? 5 : 7;
  const gridSpan = Math.max(10, canvasSize - 4);
  const dotRadius =
    gridSize === 5
      ? Math.max(0.9, canvasSize * 0.062)
      : Math.max(0.85, canvasSize * 0.036);

  return (
    <PersonaDotMatrix
      personaId={personaId}
      canvasSize={canvasSize}
      gridSpan={gridSpan}
      dotRadius={dotRadius}
      gridSize={gridSize}
      speed={speed}
      intensity={intensity}
      className={className}
      style={style}
    />
  );
}

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type AvatarShape = 'circle' | 'rounded';
type AvatarVariant = 'tinted' | 'surface' | 'subtle';

interface MatrixSpec {
  canvasSize: number;
  gridSpan: number;
  dotRadius: number;
  gridSize: 5 | 7;
}

const SIZE_CONFIG: Record<
  AvatarSize,
  { box: string; circle: MatrixSpec; rounded: MatrixSpec }
> = {
  xs: {
    box: 'w-7 h-7',
    circle: { canvasSize: 20, gridSpan: 13, dotRadius: 0.95, gridSize: 5 },
    rounded: { canvasSize: 22, gridSpan: 15, dotRadius: 1.0, gridSize: 5 },
  },
  sm: {
    box: 'w-8 h-8',
    circle: { canvasSize: 24, gridSpan: 16, dotRadius: 0.85, gridSize: 7 },
    rounded: { canvasSize: 26, gridSpan: 18, dotRadius: 0.95, gridSize: 7 },
  },
  md: {
    box: 'w-10 h-10',
    circle: { canvasSize: 30, gridSpan: 20, dotRadius: 1.05, gridSize: 7 },
    rounded: { canvasSize: 32, gridSpan: 23, dotRadius: 1.15, gridSize: 7 },
  },
  lg: {
    box: 'w-11 h-11',
    circle: { canvasSize: 32, gridSpan: 22, dotRadius: 1.1, gridSize: 7 },
    rounded: { canvasSize: 36, gridSpan: 26, dotRadius: 1.3, gridSize: 7 },
  },
  xl: {
    box: 'w-16 h-16',
    circle: { canvasSize: 48, gridSpan: 34, dotRadius: 1.7, gridSize: 7 },
    rounded: { canvasSize: 52, gridSpan: 38, dotRadius: 1.9, gridSize: 7 },
  },
};

const VARIANT_MATRIX_PARAMS: Record<
  AvatarVariant,
  { intensity: number; speed: number }
> = {
  tinted: { intensity: 1, speed: 0.9 },
  surface: { intensity: 0.92, speed: 0.85 },
  subtle: { intensity: 0.68, speed: 0.72 },
};

interface PersonaAvatarProps {
  persona: Persona;
  size?: AvatarSize;
  shape?: AvatarShape;
  variant?: AvatarVariant;
  className?: string;
}

export function PersonaAvatar({
  persona,
  size = 'md',
  shape = 'circle',
  variant = 'tinted',
  className,
}: PersonaAvatarProps) {
  const sizeSpec = SIZE_CONFIG[size];
  const matrixSpec = shape === 'circle' ? sizeSpec.circle : sizeSpec.rounded;
  const matrixParams = VARIANT_MATRIX_PARAMS[variant];
  const [r, g, b] = PERSONA_MATRIX_CONFIG[persona.id].rgb;

  const radiusClass =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'xl'
        ? 'rounded-2xl'
        : 'rounded-xl';

  const variantStyle: CSSProperties =
    variant === 'tinted'
      ? {
          background:
            'linear-gradient(180deg, rgba(18, 18, 24, 0.96) 0%, rgba(9, 9, 12, 0.98) 100%)',
          borderColor: `rgba(${r}, ${g}, ${b}, 0.45)`,
          boxShadow: `0 0 18px rgba(${r}, ${g}, ${b}, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.08)`,
        }
      : variant === 'surface'
        ? {
            backgroundColor: 'rgba(12, 12, 16, 0.96)',
            borderColor: `rgba(${r}, ${g}, ${b}, 0.32)`,
            boxShadow: `0 0 14px rgba(${r}, ${g}, ${b}, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.05)`,
          }
        : {
            backgroundColor: 'rgba(14, 14, 18, 0.88)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
          };

  return (
    <div
      className={cn(
        'flex items-center justify-center shrink-0 border overflow-hidden transition-all duration-300',
        sizeSpec.box,
        radiusClass,
        className
      )}
      style={variantStyle}
    >
      <PersonaDotMatrix
        personaId={persona.id}
        canvasSize={matrixSpec.canvasSize}
        gridSpan={matrixSpec.gridSpan}
        dotRadius={matrixSpec.dotRadius}
        gridSize={matrixSpec.gridSize}
        speed={matrixParams.speed}
        intensity={matrixParams.intensity}
      />
    </div>
  );
}

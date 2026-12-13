'use client';

import { useId } from 'react';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import type { PersonaId } from '@/lib/personas';

interface AlterEgoLogoProps {
  size?: number;
  personaId?: PersonaId;
  className?: string;
  ariaLabel?: string;
}

const EGO_DOTS: ReadonlyArray<readonly [number, number]> = [
  [32, 14],
  [23, 23],
  [32, 23],
  [14, 32],
  [23, 41],
];

const ALTER_DOTS: ReadonlyArray<readonly [number, number]> = [
  [41, 23],
  [50, 32],
  [32, 41],
  [41, 41],
  [32, 50],
];

const UNLIT_EGO_DOTS: ReadonlyArray<readonly [number, number]> = [
  [14, 14],
  [23, 14],
  [14, 23],
  [23, 32],
  [14, 41],
  [14, 50],
  [23, 50],
];

const UNLIT_ALTER_DOTS: ReadonlyArray<readonly [number, number]> = [
  [41, 14],
  [50, 14],
  [50, 23],
  [41, 32],
  [50, 41],
  [41, 50],
  [50, 50],
];

export function AlterEgoLogo({
  size = 36,
  personaId = 'sarcastic_mentor',
  className,
  ariaLabel = 'AlterEgo Logo',
}: AlterEgoLogoProps) {
  const uid = useId().replace(/:/g, '');
  const [r, g, b] = PERSONA_MATRIX_CONFIG[personaId].rgb;

  // White-hot core tinting matching PersonaDotMatrix phosphor bloom
  const hr = Math.round(r + (255 - r) * 0.62);
  const hg = Math.round(g + (255 - g) * 0.62);
  const hb = Math.round(b + (255 - b) * 0.62);

  const mr = Math.round(r + (255 - r) * 0.28);
  const mg = Math.round(g + (255 - g) * 0.28);
  const mb = Math.round(b + (255 - b) * 0.28);

  const chassisGradId = `${uid}-chassis`;
  const borderGradId = `${uid}-border`;
  const sheenGradId = `${uid}-sheen`;
  const egoWashId = `${uid}-ego-wash`;
  const alterWashId = `${uid}-alter-wash`;
  const egoHaloId = `${uid}-ego-halo`;
  const alterHaloId = `${uid}-alter-halo`;
  const alterCoreId = `${uid}-alter-core`;
  const nexusBloomId = `${uid}-nexus-bloom`;
  const nexusCoreId = `${uid}-nexus-core`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className={className}
      style={{
        filter: `drop-shadow(0 4px 12px rgba(${r}, ${g}, ${b}, 0.22))`,
      }}
    >
      <defs>
        <linearGradient
          id={chassisGradId}
          x1="32"
          y1="1"
          x2="32"
          y2="63"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#18181f" />
          <stop offset="52%" stopColor="#0e0e13" />
          <stop offset="100%" stopColor="#08080b" />
        </linearGradient>

        <linearGradient
          id={borderGradId}
          x1="4"
          y1="4"
          x2="60"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.24)" />
          <stop offset="50%" stopColor="rgba(255, 255, 255, 0.08)" />
          <stop offset="100%" stopColor={`rgba(${r}, ${g}, ${b}, 0.58)`} />
        </linearGradient>

        <linearGradient
          id={sheenGradId}
          x1="32"
          y1="1"
          x2="32"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.1)" />
          <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
        </linearGradient>

        <radialGradient
          id={egoWashId}
          cx="22"
          cy="22"
          r="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.08)" />
          <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
        </radialGradient>

        <radialGradient
          id={alterWashId}
          cx="40"
          cy="38"
          r="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={`rgba(${r}, ${g}, ${b}, 0.22)`} />
          <stop offset="58%" stopColor={`rgba(${r}, ${g}, ${b}, 0.06)`} />
          <stop offset="100%" stopColor={`rgba(${r}, ${g}, ${b}, 0)`} />
        </radialGradient>

        <radialGradient id={egoHaloId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.44)" />
          <stop offset="48%" stopColor="rgba(228, 228, 240, 0.14)" />
          <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
        </radialGradient>

        <radialGradient id={alterHaloId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={`rgba(${mr}, ${mg}, ${mb}, 0.65)`} />
          <stop offset="45%" stopColor={`rgba(${r}, ${g}, ${b}, 0.24)`} />
          <stop offset="100%" stopColor={`rgba(${r}, ${g}, ${b}, 0)`} />
        </radialGradient>

        <radialGradient id={alterCoreId} cx="0.38" cy="0.35" r="0.65">
          <stop offset="0%" stopColor={`rgb(${hr}, ${hg}, ${hb})`} />
          <stop offset="60%" stopColor={`rgb(${mr}, ${mg}, ${mb})`} />
          <stop offset="100%" stopColor={`rgb(${r}, ${g}, ${b})`} />
        </radialGradient>

        <radialGradient id={nexusBloomId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={`rgba(${hr}, ${hg}, ${hb}, 0.85)`} />
          <stop offset="38%" stopColor={`rgba(${r}, ${g}, ${b}, 0.42)`} />
          <stop offset="72%" stopColor={`rgba(${r}, ${g}, ${b}, 0.12)`} />
          <stop offset="100%" stopColor={`rgba(${r}, ${g}, ${b}, 0)`} />
        </radialGradient>

        <radialGradient id={nexusCoreId} cx="0.4" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor={`rgb(${hr}, ${hg}, ${hb})`} />
          <stop offset="100%" stopColor={`rgb(${mr}, ${mg}, ${mb})`} />
        </radialGradient>
      </defs>

      {/* Opaque Obsidian Hardware Chassis */}
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill={`url(#${chassisGradId})`}
      />

      {/* Ambient Surface Gleam & Persona Wash */}
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill={`url(#${egoWashId})`}
      />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill={`url(#${alterWashId})`}
      />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill={`url(#${sheenGradId})`}
      />

      {/* Crisp Inset Hairline Border */}
      <rect
        x="1.625"
        y="1.625"
        width="60.75"
        height="60.75"
        rx="14.375"
        stroke={`url(#${borderGradId})`}
        strokeWidth="1.25"
      />

      {/* Unlit 5x5 LED Substrate */}
      {UNLIT_EGO_DOTS.map(([cx, cy]) => (
        <circle
          key={`ue-${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="1.95"
          fill="rgba(255, 255, 255, 0.1)"
        />
      ))}
      {UNLIT_ALTER_DOTS.map(([cx, cy]) => (
        <circle
          key={`ua-${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="1.95"
          fill={`rgba(${r}, ${g}, ${b}, 0.2)`}
        />
      ))}

      {/* Subtle Split-Diamond Bridge Trace */}
      <path
        d="M32 14 L14 32 L32 50 L50 32 Z M32 14 L32 50 M14 32 L32 32 L50 32"
        stroke={`rgba(${mr}, ${mg}, ${mb}, 0.14)`}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Ego Facet: 5 Ice-White Phosphor LEDs */}
      {EGO_DOTS.map(([cx, cy]) => (
        <g key={`ego-${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="6.4" fill={`url(#${egoHaloId})`} />
          <circle cx={cx} cy={cy} r="2.75" fill="#f8fafc" />
          <circle cx={cx - 0.55} cy={cy - 0.55} r="1.05" fill="#ffffff" />
        </g>
      ))}

      {/* Alter Facet: 5 Adaptive Persona Phosphor LEDs */}
      {ALTER_DOTS.map(([cx, cy]) => (
        <g key={`alt-${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="6.8" fill={`url(#${alterHaloId})`} />
          <circle cx={cx} cy={cy} r="2.8" fill={`url(#${alterCoreId})`} />
        </g>
      ))}

      {/* Central Nexus Core */}
      <circle cx="32" cy="32" r="10.5" fill={`url(#${nexusBloomId})`} />
      <circle cx="32" cy="32" r="3.35" fill={`url(#${nexusCoreId})`} />
    </svg>
  );
}

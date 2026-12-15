# AlterEgo Design System & Workflow (`design.md`)

> **Living design specification for AlterEgo AI** — *"Modern obsidian hardware meets luminous LED dot-matrix personality."*
> Keep this document in sync whenever you introduce new color tokens, typography, routes, personas, or interactive UI components.

---

## 1. Design Philosophy & Aesthetic Direction

AlterEgo is an interactive, persona-driven AI chat website built with a **modern Obsidian LED Pixel** aesthetic—sleek and effortless for everyday users rather than cluttered retro arcade:

- **Obsidian Hardware Surfaces**: Grounded in deep obsidian (`#09090b`) and dark smoked hardware panels (`.pixel-panel`) with `1px` crisp hairline borders, subtle top-edge inner highlights (`inset 0 1px 0 rgba(255, 255, 255, 0.06)`), and restrained glass blur.
- **Luminous Dot-Matrix Identity**: Every persona is represented by a living `5×5` or `7×7` glowing phosphor LED matrix (`PersonaDotMatrix`) rather than static icons. Active LEDs brighten toward a white-hot core with exponential phosphor decay and colored bloom.
- **Tactile Cursor & Grid Interactivity**: On desktop, the homepage pairs an interactive full-viewport LED dot grid (`InteractivePixelBackdrop`), a custom 4-corner pixel reticle cursor (`PixelCursor`) that previews hovered persona colors, and cursor-tracked micro-dot spotlights (`PixelCardOverlay`) across interactive cards.
- **User-First Clarity**: Everyday plain-English copy, responsive keyboard/touch parity, and zero-clutter layout centering (`max-w-6xl` on marketing pages; `max-w-3xl` inside the `/chat` workspace).

---

## 2. Color Palette & Tokens

### Core Surface & Text Palette
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--color-background` | `#09090b` | Root obsidian canvas |
| `--color-surface-elevated` | `#111115` | Elevated hardware cards, dropdown menus, console frames |
| `--color-surface` | `rgba(24, 24, 27, 0.65)` | Glassmorphic message bubbles and translucent overlays |
| `--color-surface-hover` | `rgba(39, 39, 42, 0.85)` | Interactive hover surface |
| `--color-surface-border` | `rgba(255, 255, 255, 0.10)` | Hairline borders and dividers |
| `--color-foreground` | `#fafafa` | Primary headings and high-emphasis text |
| `text-zinc-400` | `#a1a1aa` | Supporting descriptions and subtitles |
| `text-zinc-500` | `#71717a` | Secondary hints and metadata |

### Semantic Accents
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-primary-500` (Default) | `#8b5cf6` | Active persona primary accent, focus rings, LED glow |
| `--color-primary-600` (Default) | `#7c3aed` | Primary CTA fill and gradient anchor |
| `--color-success` | `#10b981` | Active server LED indicator, healthy quota |
| `--color-warning` | `#f59e0b` | Approaching message limit |
| `--color-danger` | `#ef4444` | Error payloads, destructive actions, exhausted limit |

### Adaptive Persona LED Spectrum (`src/lib/personas.ts` & `src/components/PersonaDotMatrix.tsx`)
Every persona dynamically shifts `--color-primary-500`, `--color-primary-600`, the homepage LED backdrop, cursor glow, avatar matrix, and thinking pill:

| Persona | LED Matrix Pattern | Thinking Label | Primary RGB / Hex | Temp | Voice Pace |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **Sarcastic Mentor** | Raised-brow dome sweep | `Judging` | `139, 92, 246` (`#8b5cf6`) | `0.8` | `1.0x Balanced` |
| **Motivational Speaker** | Upward double-chevron wave | `Locking in` | `249, 115, 22` (`#f97316`) | `0.9` | `1.2x Energized` |
| **Zen Master** | Concentric breathing ripple | `Meditating` | `20, 184, 166` (`#14b8a6`) | `0.3` | `0.8x Meditative` |
| **Noir Detective** | Perimeter searchlight trace | `Investigating` | `148, 163, 184` (`#6b7280`) | `0.5` | `1.0x Gravel` |
| **Paranoid Theorist** | 6-pin evidence web spark | `Connecting dots` | `132, 204, 22` (`#84cc16`) | `0.7` | `1.0x Urgent` |
| **Sassy Teen** | Figure-8 ribbon sparkle | `Typing` | `234, 179, 8` (`#eab308`) | `0.9` | `1.0x Deadpan` |
| **Victorian Lord** | Symmetrical diamond crest | `Pondering` | `217, 119, 6` (`#b45309`) | `0.6` | `1.0x Refined` |

---

## 3. Typography & Hierarchy

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **UI & Editorial Sans (`--font-outfit`)**: `Outfit` — clean geometric sans for headlines, navigation, cards, and chat messages.
- **Dot-Matrix Pixel Display (`--font-doto` / `.font-pixel-dots`)**: `Doto` (`ROND: 100`) — rounded LED dot-matrix display font used sparingly for hero accents, section eyebrows, `01`–`07` keycaps, telemetry numbers, and live status readouts so body text remains effortlessly readable.
- **Technical Monospace (`--font-jetbrains-mono`)**: `JetBrains Mono` — used for keyboard shortcut hints, voice pace tags, server status badges, and version tags.

---

## 4. Interactive & Pixel Component Patterns

### Homepage Cursor & Ambient System (`src/components/home/`)
- **Interactive Pixel Backdrop (`InteractivePixelBackdrop.tsx`)**: Fixed `28px` canvas LED matrix that lights up around pointer movement, launches circular shockwave ripples on click, sweeps color across the grid when switching personas, and pauses automatically when hidden.
- **Custom Pixel Cursor (`PixelCursor.tsx`)**: Active only on fine-pointer desktop devices (`(hover: hover) and (pointer: fine)` + `prefers-reduced-motion: no-preference`) after the first mouse move. Combines a zero-lag center pixel, a spring-lerped 4-corner bracket reticle (rotating `45°` over links/buttons), a 5-bead phosphor trail, a click pulse ring, and automatic color morphing when hovering `[data-cursor-persona]` elements. Fades out over text inputs.
- **Spotlight Cards (`PixelSpotlight.tsx`)**: `usePixelSpotlight` updates `--px`, `--py`, and `--spot-opacity` CSS variables directly (zero React re-renders) to reveal a cursor-masked `12px` micro dot grid and corner LED pins (`PixelCardOverlay`).
- **Keyboard Shortcuts**: Pressing `1`–`7` on the homepage switches personas directly (ignored while focused inside inputs).

### Shared LED Matrix & Thinking System (`src/components/`)
- **Brand Mark (`AlterEgoLogo.tsx`)**: Universal monochrome Split-Ego geometric emblem (`#FAFAFA` solid left `Ego` semicircle + shifted hollow right `Alter` semicircular shell on a `64×64` grid), kept consistent across all persona themes alongside static `icon.svg`, `apple-icon.png`, `alterego-logo.svg`, and `AlterEgoLogo.webp` assets.
- **Shared Engine (`PersonaDotMatrix.tsx`)**: Powers all `PersonaAvatar`, `PersonaSigil`, and `PersonaThinkingIndicator` instances from a single shared `requestAnimationFrame` loop with `IntersectionObserver` viewport culling and `visibilitychange` pausing.
- **Thinking Pill (`PersonaThinkingIndicator.tsx`)**: Combines a `7×7` LED matrix with `.thinking-shimmer-text` in a compact dark pill (`Judging`, `Locking in`, `Meditating`, etc.).
- **Obsidian Panels (`.pixel-panel` / `.glass-panel`)**: Dark gradient surfaces with `1px` hairline borders (`rounded-2xl` / `rounded-3xl`) and subtle top-edge highlights.

### Accessibility & Reduced Motion
- Under `prefers-reduced-motion: reduce`, the custom cursor stays disabled, LED matrices and the backdrop paint a single static frame, equalizer bars rest cleanly, and shimmering text falls back to crisp solid contrast.
- Touch devices automatically retain native pointer behavior while keeping tap ripples and interactive card controls.

---

## 5. Route Architecture & User Workflow

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Modern interactive pixel homepage: live LED backdrop, custom cursor, interactive Hero Console (with thinking replay + voice listen), 7-persona matrix, interactive Bento demos, workflow steps, and CTA. |
| `/chat` | Authenticated | Main AlterEgo chat workspace (`ChatClientUI`), persistent per-persona history (up to 20 messages), animated LED avatars & thinking pills, TTS speech output, and server switching. |
| `/login` | Public | Credential login page routing admins to `/admin` and standard users to `/chat`. |
| `/admin` | Admin only | User creation, quota resets, inline max quota adjustments, per-user settings management, chat history clearing, and account deletion. |
| `/changelog` | Public | Parsed timeline of `changelog.md` releases. |
| `/api/chat` | Authenticated | Server-side proxy routing requests to `Server 1` or `Server 2` with quota enforcement. |

---

## 6. Developer & Design Workflow Checklist

Before merging UI changes or adding new features:

1. **Check Next.js 16 Docs First**: Per `AGENTS.md`, verify App Router / Server vs. Client Component APIs in `node_modules/next/dist/docs/` before modifying layouts, routing, or metadata.
2. **Use Semantic Tokens & Shared Primitives**: Reuse `.pixel-panel`, `.font-pixel-dots`, `PersonaDotMatrix`, `PersonaAvatar`, and `PixelCardOverlay` instead of duplicating canvas loops or one-off surfaces.
3. **Adding a New Persona**:
   - Register it in `src/lib/personas.ts`, `src/components/PersonaDotMatrix.tsx` (`PERSONA_MATRIX_CONFIG` + pattern), and `src/components/home/personaShowcaseData.ts`.
4. **Contrast, Touch & Reduced Motion**:
   - Never hide the native cursor unless `(hover: hover) and (pointer: fine)` and `prefers-reduced-motion: no-preference` match and a real mouse move occurred.
   - Maintain clear text contrast over obsidian surfaces (`>= 4.5:1` for body copy).
5. **Pre-Ship Verification**:
   - Run `npm run lint` and `npm run build` after final edits to catch TypeScript, ESLint, or Next.js prerendering issues.
6. **Update `changelog.md`**: Log every user-facing change at the top of `changelog.md` using short, plain-English bullets (no technical jargon, file names, or AI model names).

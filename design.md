# AlterEgo Design System & Workflow (`design.md`)

> **Living design specification for AlterEgo AI** — *"Defy typical AI conversations with adaptive personalities."*
> Keep this document in sync whenever you introduce new color tokens, typography, routes, personas, or UI components.

---

## 1. Design Philosophy & Aesthetic Direction

AlterEgo is an expressive, persona-driven AI chat platform. Its visual identity balances **precision dark-mode minimalism** with **adaptive personality accents**:

- **Obsidian Canvas, Adaptive Soul**: The base interface remains grounded in deep obsidian (`#09090b`) and smoked zinc surfaces so long-form reading stays comfortable, while interactive accents (`--color-primary-500`, `--color-primary-600`) morph dynamically to match the active AI persona.
- **Restrained Glassmorphism**: Translucent panels (`backdrop-blur`) are used for floating navigation bars, chat simulators, and cards—always anchored by crisp `1px` hairline borders (`rgba(255, 255, 255, 0.08–0.12)`) rather than heavy drop shadows.
- **Tactile AI Telemetry**: Small monospace badges (`font-mono`) communicate real system attributes—model temperature, active server (`Server 1` / `Server 2`), voice modulation rate, and quota limits—giving the UI a refined AI-native craft.
- **Zero-Clutter Hierarchy**: Generous breathing room, clear focal points, and scannable Bento cards on marketing pages; distraction-free conversation centering (`max-w-3xl`) inside the chat workspace.

---

## 2. Color Palette & Tokens

### Core Surface & Text Palette
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--color-background` | `#09090b` | Root canvas background (Obsidian Zinc 950) |
| `--color-surface-elevated` | `#111115` | Solid elevated cards, dropdown menus, simulator chrome |
| `--color-surface` | `rgba(24, 24, 27, 0.65)` | Glassmorphic cards, chat bubbles, navbar |
| `--color-surface-hover` | `rgba(39, 39, 42, 0.85)` | Interactive hover surface |
| `--color-surface-border` | `rgba(255, 255, 255, 0.10)` | Hairline borders and dividers |
| `--color-foreground` | `#fafafa` | Primary headings and high-emphasis body copy |
| `text-zinc-400` / `white/65` | `#a1a1aa` | Supporting copy, descriptions, subtitles |
| `text-zinc-500` / `white/45` | `#71717a` | Metadata, timestamps, secondary labels |

### Default Brand & Semantic Accents
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-primary-500` (Default) | `#8b5cf6` | Primary brand violet, focus rings, active glow |
| `--color-primary-600` (Default) | `#7c3aed` | Primary CTA button fill, gradient anchor |
| `--color-accent-cyan` | `#22d3ee` | Secondary tech/telemetry highlight (server status, AI stream indicator) |
| `--color-success` | `#10b981` | Online server indicator, healthy quota |
| `--color-warning` | `#f59e0b` | Approaching message limit |
| `--color-danger` | `#ef4444` | Error payloads, destructive actions, exhausted limit |

### Adaptive Persona Spectrum (`src/lib/personas.ts`)
Every persona dynamically overrides `--color-primary-500` and `--color-primary-600` across the workspace and homepage interactive preview:

| Persona | Avatar | Primary (`500`) | Secondary (`600`) | Temp | Voice Cadence |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Sarcastic Mentor** | 😏 | `#8b5cf6` (Violet) | `#7c3aed` | `0.8` | `1.0x` pitch / `1.0x` rate |
| **Motivational Speaker** | 🔥 | `#f97316` (Orange) | `#ea580c` | `0.9` | `1.2x` pitch / `1.2x` rate |
| **Zen Master** | 🧘 | `#14b8a6` (Teal) | `#0d9488` | `0.3` | `0.8x` pitch / `0.8x` rate |
| **Noir Detective** | 🕵️‍♂️ | `#6b7280` (Slate) | `#4b5563` | `0.5` | `1.0x` pitch / `1.0x` rate |
| **Paranoid Theorist** | 👽 | `#84cc16` (Lime) | `#65a30d` | `0.7` | `1.0x` pitch / `1.0x` rate |
| **Sassy Teen** | 🙄 | `#eab308` (Amber) | `#ca8a04` | `0.9` | `1.0x` pitch / `1.0x` rate |
| **Victorian Lord** | 🧐 | `#b45309` (Bronze) | `#92400e` | `0.6` | `1.0x` pitch / `1.0x` rate |

---

## 3. Typography & Hierarchy

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **Display & UI Sans (`--font-outfit`)**: `Outfit` — geometric, modern, friendly yet sharp.
  - Hero Headline: `text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]`
  - Section Heading: `text-2xl sm:text-3xl font-bold tracking-tight`
  - Card Title: `text-lg font-semibold tracking-tight`
  - Body Copy: `text-sm sm:text-base leading-relaxed text-zinc-400`
- **Technical Monospace (`--font-mono`)**: `JetBrains Mono` — used for model IDs, temperature badges (`temp 0.8`), server labels, keyboard hints, and version tags.

---

## 4. Layout, Spacing & Component Patterns

### Page Grid & Containers
- **Homepage Sections**: `max-w-6xl mx-auto px-4 sm:px-6 lg:px-8` with `py-16 md:py-24` section cadence.
- **Chat Workspace**: Full-viewport (`h-screen`) split layout with `w-80` collapsible glass sidebar and centered `max-w-3xl` message stream.
- **Auth & Focused Pages**: Centered `max-w-md` or `max-w-2xl` glass container over subtle ambient background glow.

### Elevation & Surface Rules
- **Glass Panel (`.glass-panel`)**: `bg-surface` + `backdrop-blur-md` + `border border-white/10`.
- **Interactive Cards**: `rounded-2xl`, subtle border brightening on hover (`hover:border-white/20`), and optional top-edge inner highlight (`inset 0 1px 0 rgba(255,255,255,0.06)`).
- **Buttons**:
  - *Primary*: Solid or subtle gradient with active `--color-primary-500` / `--color-primary-600`, `rounded-xl`, `font-medium`, crisp focus ring.
  - *Secondary / Ghost*: `bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-200 rounded-xl`.

### Motion Guidelines
- Keep animations fast and purposeful (`150ms–350ms`, `cubic-bezier(0.16, 1, 0.3, 1)`).
- Theme transitions between personas use `transition-colors duration-500` to feel atmospheric without delaying clicks.
- **Persona Thinking & Avatar LED Matrix (`src/components/PersonaDotMatrix.tsx`, `src/components/PersonaAvatar.tsx`, `src/components/PersonaThinkingIndicator.tsx`)**: All persona avatars, inline sigils, and thinking pills share a unified animated 5×5 / 7×7 glowing LED dot-matrix visual language with phosphor persistence, driven by a shared singleton animation loop with viewport culling and `prefers-reduced-motion` support. Each persona has a distinct procedural pattern, color glow, tempo, and shimmering thinking label (`Judging`, `Locking in`, `Meditating`, `Investigating`, `Connecting dots`, `Typing`, `Pondering`).
- Respect `prefers-reduced-motion` when adding decorative pulse or float animations.

---

## 5. Route Architecture & User Workflow

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Modern AI product homepage: hero + interactive persona chat simulator, 7-persona matrix, Bento feature grid, multi-server workflow, and footer. |
| `/chat` | Authenticated | Main AlterEgo chat workspace (`ChatClientUI`), persistent per-persona Supabase history (up to 20 messages), TTS speech output, and server switching. |
| `/login` | Public | Credential login page; routes admins to `/admin` and standard users to `/chat`. |
| `/admin` | Admin only | User creation, message quota management, and account deletion. |
| `/changelog` | Public | Parsed timeline of `changelog.md` releases. |
| `/api/chat` | Authenticated | Server-side proxy routing requests to OpenRouter (`server_1`) or Gemini (`server_2`) with quota enforcement. |

---

## 6. Developer & Design Workflow Checklist

Before merging UI changes or adding new features:

1. **Check Next.js 16 Docs First**: Per `AGENTS.md`, verify App Router / Server vs. Client Component APIs in `node_modules/next/dist/docs/` before modifying layouts, routing, or metadata.
2. **Use Semantic Tokens**: Reference `bg-background`, `text-foreground`, `.glass-panel`, and `--color-primary-500` / `--color-primary-600` instead of hardcoding one-off background hex values.
3. **Adding a New Persona**:
   - Register it in `src/lib/personas.ts` with `id`, `name`, `avatar`, `temperature`, `primaryColor`, `secondaryColor`, and `systemPrompt`.
   - Add a matching preview prompt/response snippet in `src/components/home/HeroChatPreview.tsx` so the homepage simulator stays in sync.
4. **Contrast & Accessibility**:
   - Ensure interactive text maintains clear contrast over dark glass surfaces (`>= 4.5:1` for body text).
   - Provide `aria-label` or `title` on icon-only controls and visible `:focus-visible` outlines.
5. **Responsive Parity**:
   - Verify mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) layouts—especially sticky navbars, Bento grids, and the interactive chat preview.
6. **Pre-Ship Verification**:
   - Run `npm run lint` and `npm run build` after final edits to catch TypeScript, ESLint, or Next.js prerendering issues.
7. **Update `changelog.md`**: Log every user-facing change at the top of `changelog.md` using simple, non-technical language (avoid file paths, code jargon, or AI model names).

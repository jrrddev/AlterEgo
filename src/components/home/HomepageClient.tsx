'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { personas, personaList, Persona, PersonaId } from '@/lib/personas';
import { modelList } from '@/lib/models';
import { HomeNavbar } from './HomeNavbar';
import { HeroChatPreview } from './HeroChatPreview';
import { personaPreviewMeta } from './personaShowcaseData';
import { InteractivePixelBackdrop } from './InteractivePixelBackdrop';
import { PixelCursor } from './PixelCursor';
import { PixelCardOverlay, usePixelSpotlight } from './PixelSpotlight';
import { GithubIcon } from '@/components/GithubIcon';
import { AlterEgoLogo } from '@/components/AlterEgoLogo';
import { PersonaAvatar } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { PersonaThinkingIndicator } from '@/components/PersonaThinkingIndicator';
import {
  ArrowRight,
  AudioWaveform,
  Cpu,
  History,
  Layers,
  MessageSquare,
  MousePointerClick,
  Palette,
  Server,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HomepageClientProps {
  isAuthenticated: boolean;
  userRole: 'admin' | 'user' | null;
}

interface SpotlightPanelProps {
  rgb: [number, number, number];
  active?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

function SpotlightPanel({
  rgb,
  active = false,
  className = '',
  style,
  children,
}: SpotlightPanelProps) {
  const spotlight = usePixelSpotlight<HTMLDivElement>();
  return (
    <div
      onPointerMove={spotlight.onPointerMove}
      onPointerLeave={spotlight.onPointerLeave}
      className={`group relative overflow-hidden min-w-0 ${className}`}
      style={style}
    >
      <PixelCardOverlay rgb={rgb} active={active} />
      <div className="relative z-10 h-full min-w-0">{children}</div>
    </div>
  );
}

interface PersonaMatrixCardProps {
  persona: Persona;
  index: number;
  isSelected: boolean;
  onSelect: (id: PersonaId) => void;
}

function PersonaMatrixCard({
  persona,
  index,
  isSelected,
  onSelect,
}: PersonaMatrixCardProps) {
  const spotlight = usePixelSpotlight<HTMLButtonElement>();
  const matrixConfig = PERSONA_MATRIX_CONFIG[persona.id];
  const meta = personaPreviewMeta[persona.id];
  const [r, g, b] = matrixConfig.rgb;

  return (
    <button
      type="button"
      data-cursor-persona={persona.id}
      onPointerMove={spotlight.onPointerMove}
      onPointerLeave={spotlight.onPointerLeave}
      onClick={() => onSelect(persona.id)}
      className="group min-w-0 w-full text-left p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-3 sm:gap-5 cursor-pointer relative overflow-hidden pixel-panel"
      style={
        isSelected
          ? {
              background: `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0.14) 0%, rgba(10, 10, 14, 0.96) 100%)`,
              borderColor: `rgba(${r}, ${g}, ${b}, 0.58)`,
              boxShadow: `0 16px 38px -16px rgba(${r}, ${g}, ${b}, 0.5), inset 0 1px 0 rgba(255,255,255,0.08)`,
            }
          : undefined
      }
    >
      <PixelCardOverlay rgb={matrixConfig.rgb} active={isSelected} />

      <div className="relative z-10 space-y-3 sm:space-y-4 w-full">
        <div className="flex items-start justify-between gap-2">
          <PersonaAvatar
            persona={persona}
            size="lg"
            shape="rounded"
            variant="tinted"
            className="group-hover:scale-105"
          />
          <span
            className="font-pixel-dots text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded-md border bg-black/45 transition-colors"
            style={
              isSelected
                ? {
                    borderColor: `rgba(${r}, ${g}, ${b}, 0.5)`,
                    color: `rgb(${r}, ${g}, ${b})`,
                  }
                : {
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                    color: 'rgba(161, 161, 170, 0.8)',
                  }
            }
          >
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <div>
          <h3 className="text-[13.5px] sm:text-base font-semibold text-white leading-snug">
            {persona.name}
          </h3>
          <p className="text-[11.5px] sm:text-sm text-zinc-400 mt-1 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
            {meta.tagline}
          </p>
        </div>
      </div>

      <div className="relative z-10 pt-2.5 sm:pt-3 border-t border-white/10 w-full flex items-center justify-between gap-2 text-[10.5px] sm:text-[11px] text-zinc-400">
        <span className="inline-flex items-center gap-1.5 truncate">
          <span
            className="w-1.5 h-1.5 rounded-[1px] shrink-0"
            style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
          />
          <span className="truncate">{matrixConfig.label}</span>
        </span>
        <span className="hidden sm:inline font-mono text-[10px] text-zinc-500 shrink-0">
          {meta.voiceProfile}
        </span>
      </div>
    </button>
  );
}

const EQ_HEIGHTS = [42, 76, 55, 92, 64, 84, 48, 70, 58];

export function HomepageClient({
  isAuthenticated,
  userRole,
}: HomepageClientProps) {
  const [activePersonaId, setActivePersonaId] =
    useState<PersonaId>('sarcastic_mentor');
  const [cursorActive, setCursorActive] = useState(false);
  const [demoServerIndex, setDemoServerIndex] = useState(0);
  const [eqPlaying, setEqPlaying] = useState(true);

  const activePersona = personas[activePersonaId];
  const activeConfig = PERSONA_MATRIX_CONFIG[activePersonaId];
  const activeMeta = personaPreviewMeta[activePersonaId];
  const activeRgb = activeConfig.rgb;
  const [r, g, b] = activeRgb;

  const openChatSpotlight = usePixelSpotlight<HTMLAnchorElement>();

  // Quick 1-7 keyboard switcher across the homepage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= personaList.length) {
        setActivePersonaId(personaList[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const eqDuration =
    activeMeta.rate >= 1.15 ? '0.62s' : activeMeta.rate <= 0.85 ? '1.35s' : '0.92s';

  return (
    <div
      data-pixel-cursor={cursorActive ? 'active' : undefined}
      className="pixel-cursor-scope min-h-screen flex flex-col bg-background text-foreground relative overflow-x-clip w-full max-w-full transition-colors duration-700"
      style={
        {
          '--color-primary-500': activePersona.primaryColor,
          '--color-primary-600': activePersona.secondaryColor,
        } as React.CSSProperties
      }
    >
      {/* Interactive Full-Viewport LED Dot Matrix Canvas */}
      <InteractivePixelBackdrop rgb={activeRgb} personaId={activePersonaId} />

      {/* Custom Pixel Reticle Cursor (Fine Pointer Desktop) */}
      <PixelCursor defaultRgb={activeRgb} onActiveChange={setCursorActive} />

      {/* Subtle Ambient Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div
          className="absolute -top-44 left-1/2 -translate-x-1/2 w-[420px] sm:w-[780px] h-[300px] sm:h-[480px] rounded-full blur-[150px] opacity-15 transition-colors duration-700"
          style={{ backgroundColor: activePersona.primaryColor }}
        />
        <div
          className="absolute top-[42%] -right-40 w-[280px] sm:w-[440px] h-[280px] sm:h-[440px] rounded-full blur-[150px] opacity-10 transition-colors duration-700"
          style={{ backgroundColor: activePersona.secondaryColor }}
        />
      </div>

      <HomeNavbar
        isAuthenticated={isAuthenticated}
        userRole={userRole}
        activePersonaId={activePersonaId}
      />

      <main className="relative z-10 flex-1 min-w-0 w-full">
        {/* HERO SECTION */}
        <section className="relative border-b border-white/5">
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16 md:pt-20 md:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-5 min-w-0 space-y-4 sm:space-y-6">
                <div
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border bg-black/60 backdrop-blur-md text-xs text-zinc-300 transition-colors duration-500"
                  style={{ borderColor: `rgba(${r}, ${g}, ${b}, 0.3)` }}
                >
                  <span
                    className="w-2 h-2 rounded-[2px]"
                    style={{
                      backgroundColor: `rgb(${r}, ${g}, ${b})`,
                      boxShadow: `0 0 10px rgba(${r}, ${g}, ${b}, 0.95)`,
                    }}
                  />
                  <span className="font-pixel-dots tracking-wider uppercase text-[11px] text-white/90">
                    {personaList.length} Live AI Personalities
                  </span>
                </div>

                <h1 className="text-[1.875rem] min-[375px]:text-[2.05rem] leading-[1.12] sm:text-5xl lg:text-[3.35rem] sm:leading-[1.07] font-bold tracking-tight text-white break-words">
                  AI conversations with{' '}
                  <span
                    className="font-pixel-dots inline bg-clip-text text-transparent transition-all duration-500"
                    style={{
                      backgroundImage: `linear-gradient(135deg, #ffffff 12%, rgb(${r}, ${g}, ${b}) 92%)`,
                      filter: `drop-shadow(0 0 20px rgba(${r}, ${g}, ${b}, 0.35))`,
                    }}
                  >
                    adaptive personality.
                  </span>
                </h1>

                <p className="text-[15px] sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                  Switch between seven distinct AI personalities in one click.
                  Each one transforms the glow, thinking style, and voice to
                  match its vibe, backed by reliable servers.
                </p>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                  <Link
                    href={isAuthenticated ? '/chat' : '/login'}
                    className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white transition-all duration-300 shadow-lg hover:brightness-110"
                    style={{
                      backgroundColor: activePersona.secondaryColor,
                      boxShadow: `0 10px 30px -8px rgba(${r}, ${g}, ${b}, 0.65)`,
                    }}
                  >
                    {isAuthenticated ? 'Open Chat Workspace' : 'Start Chatting'}
                    <ArrowRight size={16} />
                  </Link>

                  <a
                    href="#personas"
                    className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
                  >
                    Explore Personas
                  </a>
                </div>

                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <MousePointerClick
                    size={14}
                    className="shrink-0"
                    style={{ color: `rgb(${r}, ${g}, ${b})` }}
                  />
                  <span className="md:hidden">
                    Tap anywhere to ripple the grid · Switch personas below
                  </span>
                  <span className="hidden md:inline">
                    Move your cursor or click anywhere to light the grid · Press{' '}
                    <span className="font-mono text-zinc-300">1–7</span> to switch
                  </span>
                </div>

                {/* Pixel Telemetry Strip */}
                <div className="pt-4 grid grid-cols-3 gap-2 sm:gap-3 border-t border-white/10 sm:max-w-md">
                  <div className="min-w-0">
                    <div
                      className="font-pixel-dots text-xl sm:text-2xl font-bold text-white transition-colors"
                      style={{ textShadow: `0 0 18px rgba(${r}, ${g}, ${b}, 0.45)` }}
                    >
                      0{personaList.length}
                    </div>
                    <div className="text-[11px] sm:text-xs text-zinc-500 whitespace-nowrap">
                      AI Personas
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-pixel-dots text-xl sm:text-2xl font-bold text-white">
                      0{modelList.length}x
                    </div>
                    <div className="text-[11px] sm:text-xs text-zinc-500 whitespace-nowrap">
                      Chat Servers
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-pixel-dots text-xl sm:text-2xl font-bold text-white">
                      TTS
                    </div>
                    <div className="text-[11px] sm:text-xs text-zinc-500 whitespace-nowrap">
                      Spoken Replies
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Interactive Simulator */}
              <div className="lg:col-span-7 min-w-0 w-full">
                <HeroChatPreview
                  activePersonaId={activePersonaId}
                  onSelectPersona={setActivePersonaId}
                  isAuthenticated={isAuthenticated}
                />
              </div>
            </div>
          </div>
        </section>

        {/* PERSONA MATRIX SECTION */}
        <section
          id="personas"
          className="scroll-mt-14 sm:scroll-mt-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-24"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-7 sm:mb-10 md:mb-12">
            <div className="space-y-2 max-w-2xl">
              <div
                className="font-pixel-dots text-xs uppercase tracking-widest"
                style={{ color: `rgb(${r}, ${g}, ${b})` }}
              >
                Meet the Personas
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Seven unique personalities. Pick one to change the vibe.
              </h2>
            </div>
            <p className="text-sm text-zinc-400 max-w-sm">
              <span className="md:hidden">
                Tap any card to shift the glow and voice across the page.
              </span>
              <span className="hidden md:inline">
                Hover a card to preview its LED glow, or click to shift the whole
                site.
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {personaList.map((persona, index) => (
              <PersonaMatrixCard
                key={persona.id}
                persona={persona}
                index={index}
                isSelected={persona.id === activePersonaId}
                onSelect={setActivePersonaId}
              />
            ))}

            {/* 8th Card: Workspace Shortcut */}
            <Link
              href={isAuthenticated ? '/chat' : '/login'}
              onPointerMove={openChatSpotlight.onPointerMove}
              onPointerLeave={openChatSpotlight.onPointerLeave}
              className="group min-w-0 w-full relative overflow-hidden p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-dashed border-white/15 bg-black/50 hover:bg-white/[0.04] hover:border-white/30 transition-all duration-300 flex flex-col justify-between gap-3 sm:gap-4"
            >
              <PixelCardOverlay rgb={activeRgb} />

              <div className="relative z-10 space-y-2.5 sm:space-y-3">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/80 group-hover:text-white transition-colors">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-[13.5px] sm:text-base font-semibold text-white leading-snug">
                    Open Full Chat
                  </h3>
                  <p className="text-[11.5px] sm:text-sm text-zinc-400 mt-1 leading-snug sm:leading-relaxed line-clamp-3 sm:line-clamp-none">
                    Enjoy saved chat history for each persona, spoken replies,
                    and easy server switching.
                  </p>
                </div>
              </div>
              <div className="relative z-10 pt-2.5 sm:pt-3 border-t border-white/10 flex items-center justify-between text-[11px] sm:text-xs font-semibold text-white/80 group-hover:text-white">
                <span>{isAuthenticated ? 'Open Chat' : 'Sign in to chat'}</span>
                <ArrowRight
                  size={14}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </Link>
          </div>
        </section>

        {/* INTERACTIVE BENTO FEATURES SECTION */}
        <section
          id="features"
          className="scroll-mt-14 sm:scroll-mt-16 border-t border-white/5 bg-black/25 backdrop-blur-[2px]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-24">
            <div className="max-w-2xl space-y-2 mb-7 sm:mb-10 md:mb-12">
              <div
                className="font-pixel-dots text-xs uppercase tracking-widest"
                style={{ color: `rgb(${r}, ${g}, ${b})` }}
              >
                Interactive Features
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Built for fun, responsive AI chats.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {/* Feature 1 (Wide): Live LED Swatch Switcher */}
              <SpotlightPanel
                rgb={activeRgb}
                className="md:col-span-2 rounded-2xl pixel-panel p-5 sm:p-7"
              >
                <div className="flex flex-col justify-between h-full gap-6">
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                      <Palette size={20} />
                    </div>
                    <h3 className="text-lg sm:text-xl font-semibold text-white">
                      Matching Pixel Color Themes
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
                      Every persona shifts the backdrop grid, cursor glow, and
                      animated icons right away. Tap or click any glowing LED
                      below to test it live.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {personaList.map((persona) => {
                      const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                      const selected = persona.id === activePersonaId;
                      return (
                        <button
                          key={persona.id}
                          type="button"
                          data-cursor-persona={persona.id}
                          onClick={() => setActivePersonaId(persona.id)}
                          aria-label={`Switch theme to ${persona.name}`}
                          className="inline-flex items-center gap-2 px-2.5 py-2 sm:px-3 sm:py-1.5 rounded-full border text-[11.5px] sm:text-xs font-medium transition-all cursor-pointer"
                          style={
                            selected
                              ? {
                                  backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.18)`,
                                  borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.6)`,
                                  color: '#ffffff',
                                  boxShadow: `0 0 16px -4px rgba(${pr}, ${pg}, ${pb}, 0.6)`,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.03)',
                                  borderColor: 'rgba(255,255,255,0.08)',
                                  color: '#a1a1aa',
                                }
                          }
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-[2px]"
                            style={{
                              backgroundColor: `rgb(${pr}, ${pg}, ${pb})`,
                              boxShadow: `0 0 8px rgba(${pr}, ${pg}, ${pb}, 0.9)`,
                            }}
                          />
                          <span>{persona.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </SpotlightPanel>

              {/* Feature 2: Spoken Voice Replies + Interactive LED Equalizer */}
              <SpotlightPanel
                rgb={activeRgb}
                className="rounded-2xl pixel-panel p-5 sm:p-7"
              >
                <div className="flex flex-col justify-between h-full gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                        <AudioWaveform size={20} />
                      </div>
                      <button
                        type="button"
                        aria-pressed={eqPlaying}
                        onClick={() => setEqPlaying((p) => !p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-zinc-300 transition-colors cursor-pointer"
                      >
                        {eqPlaying ? <Volume2 size={12} /> : <VolumeX size={12} />}
                        <span>{eqPlaying ? 'Active' : 'Paused'}</span>
                      </button>
                    </div>
                    <h3 className="text-lg sm:text-xl font-semibold text-white">
                      Spoken Voice Replies
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Hear replies read aloud with a pace and tone tuned for{' '}
                      <span className="text-zinc-200">{activePersona.name}</span>{' '}
                      ({activeMeta.voiceProfile}).
                    </p>
                  </div>

                  <div className="rounded-xl bg-black/50 border border-white/10 px-4 py-3 flex items-end justify-between gap-1.5 h-16">
                    {EQ_HEIGHTS.map((heightPct, idx) => (
                      <div
                        key={idx}
                        className={`flex-1 rounded-sm transition-opacity ${eqPlaying ? 'led-eq-bar' : ''}`}
                        style={
                          {
                            height: `${heightPct}%`,
                            backgroundColor: `rgb(${r}, ${g}, ${b})`,
                            boxShadow: eqPlaying
                              ? `0 0 10px rgba(${r}, ${g}, ${b}, 0.65)`
                              : undefined,
                            opacity: eqPlaying ? 0.95 : 0.28,
                            transform: eqPlaying ? undefined : 'scaleY(0.35)',
                            '--eq-duration': eqDuration,
                            '--eq-delay': `${idx * 0.09}s`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </div>
                </div>
              </SpotlightPanel>

              {/* Feature 3: Instant Backup Servers */}
              <SpotlightPanel
                rgb={activeRgb}
                className="rounded-2xl pixel-panel p-5 sm:p-7"
              >
                <div className="flex flex-col justify-between h-full gap-5">
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                      <Server size={20} />
                    </div>
                    <h3 className="text-lg sm:text-xl font-semibold text-white">
                      Reliable Backup Servers
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Switch between servers in one click whenever one slows down
                      or hits a limit. Your choice saves automatically.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {modelList.map((server, idx) => {
                      const active = idx === demoServerIndex;
                      return (
                        <button
                          key={server.id}
                          type="button"
                          onClick={() => setDemoServerIndex(idx)}
                          className="w-full flex items-center justify-between px-3 py-2.5 sm:py-2 rounded-xl border text-xs transition-all cursor-pointer"
                          style={
                            active
                              ? {
                                  backgroundColor: `rgba(${r}, ${g}, ${b}, 0.14)`,
                                  borderColor: `rgba(${r}, ${g}, ${b}, 0.45)`,
                                  color: '#ffffff',
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.03)',
                                  borderColor: 'rgba(255,255,255,0.08)',
                                  color: '#a1a1aa',
                                }
                          }
                        >
                          <span className="font-medium truncate">
                            {server.name}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] shrink-0">
                            <span
                              className="w-2 h-2 rounded-[2px]"
                              style={{
                                backgroundColor: active
                                  ? '#10b981'
                                  : 'rgba(161,161,170,0.4)',
                                boxShadow: active
                                  ? '0 0 8px rgba(16, 185, 129, 0.9)'
                                  : undefined,
                              }}
                            />
                            {active ? 'ACTIVE' : 'STANDBY'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </SpotlightPanel>

              {/* Feature 4 (Wide): Custom Thinking & Saved History */}
              <SpotlightPanel
                rgb={activeRgb}
                className="md:col-span-2 rounded-2xl pixel-panel p-5 sm:p-7"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 h-full">
                  <div className="space-y-3 max-w-md">
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                      <ShieldCheck size={20} />
                    </div>
                    <h3 className="text-lg sm:text-xl font-semibold text-white">
                      Custom Thinking &amp; Separate History
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Every persona shows its own animated dot-matrix thinking
                      pulse before replying and keeps its own saved chat history
                      with fair daily limits.
                    </p>
                  </div>

                  <div className="w-full md:w-auto md:min-w-[215px] max-w-full overflow-hidden shrink-0 rounded-2xl bg-black/60 border border-white/10 p-4 flex flex-col items-start gap-2.5">
                    <span className="font-pixel-dots text-[10px] uppercase tracking-widest text-zinc-400">
                      Live Thinking Preview
                    </span>
                    <PersonaThinkingIndicator
                      persona={activePersona}
                      size="md"
                    />
                  </div>
                </div>
              </SpotlightPanel>
            </div>
          </div>
        </section>

        {/* WORKFLOW SECTION */}
        <section
          id="workflow"
          className="scroll-mt-14 sm:scroll-mt-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-24"
        >
          <div className="max-w-2xl space-y-2 mb-7 sm:mb-10 md:mb-12">
            <div
              className="font-pixel-dots text-xs uppercase tracking-widest"
              style={{ color: `rgb(${r}, ${g}, ${b})` }}
            >
              How It Works
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Easy to use on desktop and mobile.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
            {[
              {
                step: '01',
                icon: Layers,
                title: 'Pick your AlterEgo',
                desc: 'Choose a persona that fits your mood, like a mentor, hype coach, or zen guide.',
              },
              {
                step: '02',
                icon: Cpu,
                title: 'Choose a server',
                desc: 'Pick a server and start chatting. Each persona saves its own chat history.',
              },
              {
                step: '03',
                icon: MessageSquare,
                title: 'Read or listen',
                desc: 'Get quick, in-character replies you can read or hear spoken aloud.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <SpotlightPanel
                  key={item.step}
                  rgb={activeRgb}
                  className="rounded-2xl pixel-panel p-4 sm:p-6"
                >
                  <div className="space-y-2.5 sm:space-y-4">
                    <div className="flex items-center justify-between">
                      <span
                        className="font-pixel-dots text-xl sm:text-2xl font-bold transition-colors"
                        style={{
                          color: `rgb(${r}, ${g}, ${b})`,
                          textShadow: `0 0 16px rgba(${r}, ${g}, ${b}, 0.45)`,
                        }}
                      >
                        {item.step}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-200">
                        <Icon size={17} />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </SpotlightPanel>
              );
            })}
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 md:pb-20">
          <SpotlightPanel
            rgb={activeRgb}
            active
            className="rounded-2xl sm:rounded-3xl pixel-panel p-5 sm:p-10 md:p-12"
            style={{
              background: `radial-gradient(circle at top right, rgba(${r}, ${g}, ${b}, 0.16), rgba(11, 11, 15, 0.96) 58%)`,
              borderColor: `rgba(${r}, ${g}, ${b}, 0.25)`,
            }}
          >
            <div className="max-w-2xl space-y-4">
              <div
                className="font-pixel-dots text-xs uppercase tracking-widest"
                style={{ color: `rgb(${r}, ${g}, ${b})` }}
              >
                Ready to Start
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
                Try a more expressive AI chat experience.
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Sign in with your AlterEgo account for saved chats, spoken
                replies, and backup servers, or ask the developer for a test
                account.
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
                <Link
                  href={isAuthenticated ? '/chat' : '/login'}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all shadow-lg hover:brightness-110"
                  style={{
                    backgroundColor: activePersona.secondaryColor,
                    boxShadow: `0 10px 28px -8px rgba(${r}, ${g}, ${b}, 0.65)`,
                  }}
                >
                  {isAuthenticated ? 'Open Chat' : 'Sign In Now'}
                  <ArrowRight size={16} />
                </Link>
                <a
                  href="https://jrrd.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
                >
                  Request Test Account
                </a>
                <Link
                  href="/changelog"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium text-zinc-400 hover:text-white transition-colors"
                >
                  <History size={15} /> Changelog
                </Link>
              </div>
            </div>
          </SpotlightPanel>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/10 bg-black/50 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-2 max-w-md">
            <div className="flex items-center gap-2.5">
              <AlterEgoLogo
                size={24}
                className="w-6 h-6 shrink-0"
              />
              <span className="font-semibold text-white">AlterEgo AI</span>
              <span className="text-xs font-mono text-zinc-500">
                MIT License
              </span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Personal experimental project provided as-is. Avoid sharing
              sensitive personal data when using shared test accounts.
            </p>
          </div>

          <div className="w-full md:w-auto pt-5 border-t border-white/10 md:pt-0 md:border-0 flex flex-col items-start md:items-end gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
              <Link
                href="/chat"
                className="py-1 hover:text-white transition-colors"
              >
                Chat Workspace
              </Link>
              <Link
                href="/login"
                className="py-1 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/changelog"
                className="py-1 hover:text-white transition-colors"
              >
                Changelog
              </Link>
              <Link
                href="/privacy"
                className="py-1 hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="py-1 hover:text-white transition-colors"
              >
                Terms of Service
              </Link>
              <a
                href="https://jrrd.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1 hover:text-white transition-colors"
              >
                jrrd.dev
              </a>
              <a
                href="https://github.com/jrrddev/AlterEgo"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1 inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <GithubIcon size={14} /> GitHub
              </a>
            </div>

            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="jrrd labs"
              className="inline-flex items-center opacity-80 hover:opacity-100 transition-opacity"
            >
              <Image
                src="/jrrd-labs-logo.png"
                alt="jrrd labs"
                width={103}
                height={27}
                className="h-6 w-auto"
              />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

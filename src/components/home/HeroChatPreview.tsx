'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  personas,
  personaList,
  PersonaId,
} from '@/lib/personas';
import { personaPreviewMeta, promptScenarios } from './personaShowcaseData';
import { AI_VOICE_UNLOCKED } from '@/lib/personaVoices';
import { speechService } from '@/lib/speech';
import { PersonaAvatar, PersonaSigil } from '@/components/PersonaAvatar';
import { PersonaThinkingIndicator } from '@/components/PersonaThinkingIndicator';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import {
  PixelCardOverlay,
  usePixelSpotlight,
} from '@/components/home/PixelSpotlight';
import {
  ArrowUpRight,
  ChevronDown,
  Loader2,
  RotateCcw,
  Send,
  Square,
  User,
  Volume2,
  X,
} from 'lucide-react';

interface HeroChatPreviewProps {
  activePersonaId: PersonaId;
  onSelectPersona: (id: PersonaId) => void;
  isAuthenticated: boolean;
}

export function HeroChatPreview({
  activePersonaId,
  onSelectPersona,
  isAuthenticated,
}: HeroChatPreviewProps) {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [replayCount, setReplayCount] = useState(0);
  const [mobilePickerOpen, setMobilePickerOpen] = useState(false);
  const currentKey = `${activePersonaId}-${scenarioIndex}-${replayCount}`;
  const [revealedKey, setRevealedKey] = useState(currentKey);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const isThinking = revealedKey !== currentKey;
  const isSpeaking = speakingKey === currentKey;
  const isLoadingAudio = loadingKey === currentKey;

  const spotlight = usePixelSpotlight<HTMLDivElement>();

  const handleSelectPersona = (id: PersonaId) => {
    onSelectPersona(id);
    setMobilePickerOpen(false);
  };

  useEffect(() => {
    if (revealedKey === currentKey) return;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const delay = prefersReducedMotion ? 0 : 950;
    const timer = window.setTimeout(() => setRevealedKey(currentKey), delay);
    return () => window.clearTimeout(timer);
  }, [currentKey, revealedKey]);

  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, [currentKey]);

  const activePersona = personas[activePersonaId];
  const activeIndex = personaList.findIndex((p) => p.id === activePersonaId);
  const matrixConfig = PERSONA_MATRIX_CONFIG[activePersonaId];
  const [r, g, b] = matrixConfig.rgb;
  const scenario = promptScenarios[scenarioIndex];
  const replyText = scenario.replies[activePersonaId];

  const handleToggleSpeak = () => {
    if (isSpeaking || isLoadingAudio) {
      speechService.stop();
      setLoadingKey(null);
      setSpeakingKey(null);
      return;
    }

    const requestKey = currentKey;
    speechService.speak(replyText, {
      personaId: activePersonaId,
      mode: AI_VOICE_UNLOCKED ? 'ai' : 'browser',
      ignoreMute: true,
      onLoadingChange: (loading) => {
        setLoadingKey((curr) => (loading ? requestKey : curr === requestKey ? null : curr));
      },
      onStart: () => {
        setLoadingKey((curr) => (curr === requestKey ? null : curr));
        setSpeakingKey(requestKey);
      },
      onEnd: () => {
        setLoadingKey((curr) => (curr === requestKey ? null : curr));
        setSpeakingKey((curr) => (curr === requestKey ? null : curr));
      },
    });
  };

  return (
    <div
      onPointerMove={spotlight.onPointerMove}
      onPointerLeave={spotlight.onPointerLeave}
      className="group relative w-full max-w-full min-w-0 rounded-2xl pixel-panel overflow-hidden transition-all duration-500"
      style={{
        borderColor: `rgba(${r}, ${g}, ${b}, 0.28)`,
        boxShadow: `0 22px 60px -18px rgba(0, 0, 0, 0.8), 0 0 42px -18px rgba(${r}, ${g}, ${b}, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)`,
      }}
    >
      <PixelCardOverlay rgb={matrixConfig.rgb} active />

      {/* Top LED Accent Bar */}
      <div
        className="h-0.5 w-full transition-colors duration-500 relative z-10"
        style={{
          background: `linear-gradient(90deg, transparent, rgb(${r}, ${g}, ${b}), transparent)`,
        }}
      />

      <div className="relative z-10 flex flex-col sm:flex-row min-w-0">
        {/* Desktop / Tablet Left Persona Sidebar */}
        <aside
          aria-label="Persona switcher"
          className="hidden sm:flex sm:flex-col sm:w-[184px] xl:w-[196px] shrink-0 border-r border-white/10 bg-black/35"
        >
          <div className="px-3 py-3 border-b border-white/10 flex items-center justify-between">
            <span className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-400">
              Personas
            </span>
            <span className="font-mono text-[10px] text-zinc-500">1–7</span>
          </div>

          <div className="p-2 space-y-1 flex-1">
            {personaList.map((persona, idx) => {
              const isActive = persona.id === activePersonaId;
              const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
              return (
                <button
                  key={persona.id}
                  type="button"
                  data-cursor-persona={persona.id}
                  onClick={() => onSelectPersona(persona.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-left transition-all duration-300 border cursor-pointer ${
                    isActive
                      ? ''
                      : 'bg-transparent border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 hover:border-white/10'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.16)`,
                          borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.45)`,
                          color: '#fafafa',
                          boxShadow: `0 0 14px -4px rgba(${pr}, ${pg}, ${pb}, 0.5), inset 2px 0 0 rgba(${pr}, ${pg}, ${pb}, 0.9)`,
                        }
                      : undefined
                  }
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <PersonaSigil
                      personaId={persona.id}
                      size={16}
                      intensity={isActive ? 1 : 0.65}
                      speed={isActive ? 0.95 : 0.7}
                    />
                    <span className="truncate">{persona.name}</span>
                  </span>
                  <span
                    className="font-mono text-[10px] shrink-0"
                    style={{
                      color: isActive
                        ? `rgb(${pr}, ${pg}, ${pb})`
                        : 'rgba(161, 161, 170, 0.45)',
                    }}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Main Chat Pane */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Console Header */}
          <div className="min-w-0 flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-white/10 bg-white/[0.02]">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <PersonaAvatar
                persona={activePersona}
                size="sm"
                shape="circle"
                variant="tinted"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {activePersona.name}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-[1px]"
                    style={{
                      backgroundColor: `rgb(${r}, ${g}, ${b})`,
                      boxShadow: `0 0 8px rgba(${r}, ${g}, ${b}, 0.9)`,
                    }}
                  />
                  <span className="font-pixel-dots uppercase tracking-wider text-[10px]">
                    {isThinking ? matrixConfig.label : 'ONLINE'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setReplayCount((c) => c + 1)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-[34px] rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                title="Replay thinking animation"
                aria-label="Replay thinking animation"
              >
                <RotateCcw size={13} />
                <span className="hidden xl:inline">Replay</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSpeak}
                disabled={isThinking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white disabled:opacity-45 transition-colors cursor-pointer"
                title={
                  isLoadingAudio
                    ? 'Cancel voice loading'
                    : isSpeaking
                      ? 'Stop voice preview'
                      : 'Listen to reply'
                }
                aria-label={
                  isLoadingAudio
                    ? 'Cancel voice loading'
                    : isSpeaking
                      ? 'Stop voice preview'
                      : 'Listen to reply'
                }
              >
                {isLoadingAudio ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : isSpeaking ? (
                  <Square size={11} />
                ) : (
                  <Volume2 size={13} />
                )}
                <span>
                  {isLoadingAudio ? 'Loading...' : isSpeaking ? 'Stop' : 'Listen'}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile-Only 7-Key LED Persona Dock */}
          <div className="sm:hidden border-b border-white/10 bg-black/35 px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-400">
                  Personas
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  0{activeIndex + 1}/0{personaList.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMobilePickerOpen((prev) => !prev)}
                aria-expanded={mobilePickerOpen}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-300 transition-colors cursor-pointer"
              >
                <span>{mobilePickerOpen ? 'Close' : 'All'}</span>
                {mobilePickerOpen ? <X size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {personaList.map((persona) => {
                const isActive = persona.id === activePersonaId;
                const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    aria-label={persona.name}
                    aria-pressed={isActive}
                    title={persona.name}
                    onClick={() => handleSelectPersona(persona.id)}
                    className={`relative h-11 flex items-center justify-center rounded-xl border transition-all duration-300 cursor-pointer active:scale-95 ${
                      isActive ? '' : 'bg-white/[0.03] border-white/[0.07]'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.18)`,
                            borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.5)`,
                            boxShadow: `0 0 14px -4px rgba(${pr}, ${pg}, ${pb}, 0.55)`,
                          }
                        : undefined
                    }
                  >
                    <PersonaSigil
                      personaId={persona.id}
                      size={18}
                      intensity={isActive ? 1 : 0.65}
                      speed={isActive ? 0.95 : 0.7}
                    />
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 left-1/2 -translate-x-1/2 w-3.5 h-0.5 rounded-full"
                        style={{
                          backgroundColor: `rgb(${pr}, ${pg}, ${pb})`,
                          boxShadow: `0 0 6px rgba(${pr}, ${pg}, ${pb}, 0.9)`,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat Stream */}
          <div className="relative flex-1 min-w-0 p-3.5 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 bg-gradient-to-b from-transparent to-black/30">
            {/* Mobile In-Card Named Persona Picker Overlay */}
            {mobilePickerOpen && (
              <div className="sm:hidden absolute inset-0 z-20 bg-[#0b0b10]/95 backdrop-blur-md p-3.5 flex flex-col animate-fade-in">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10 shrink-0">
                  <span className="text-xs font-semibold text-white">
                    Choose a persona
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobilePickerOpen(false)}
                    aria-label="Close persona list"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white/[0.05] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
                  {personaList.map((persona) => {
                    const isActive = persona.id === activePersonaId;
                    const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => handleSelectPersona(persona.id)}
                        className={`min-h-[48px] w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isActive
                            ? ''
                            : 'bg-white/[0.03] border-white/[0.07] text-zinc-300 hover:bg-white/[0.06]'
                        }`}
                        style={
                          isActive
                            ? {
                                backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.16)`,
                                borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.48)`,
                                boxShadow: `0 0 16px -6px rgba(${pr}, ${pg}, ${pb}, 0.5)`,
                              }
                            : undefined
                        }
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PersonaSigil
                            personaId={persona.id}
                            size={18}
                            intensity={isActive ? 1 : 0.72}
                            speed={isActive ? 0.95 : 0.75}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {persona.name}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {personaPreviewMeta[persona.id].tagline}
                            </div>
                          </div>
                        </div>
                        {isActive && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: `rgb(${pr}, ${pg}, ${pb})`,
                              boxShadow: `0 0 8px rgba(${pr}, ${pg}, ${pb}, 0.9)`,
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="h-[276px] sm:h-[248px] lg:h-[282px] xl:h-[252px] overflow-y-auto pr-1 space-y-3.5 sm:space-y-4">
              {/* User Message */}
              <div className="flex justify-end">
                <div className="flex items-start gap-2 sm:gap-2.5 max-w-[92%] sm:max-w-[85%] min-w-0 flex-row-reverse">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-colors duration-500"
                    style={{
                      backgroundColor: `rgba(${r}, ${g}, ${b}, 0.14)`,
                      borderColor: `rgba(${r}, ${g}, ${b}, 0.35)`,
                      color: `rgb(${r}, ${g}, ${b})`,
                    }}
                  >
                    <User size={14} />
                  </div>
                  <div
                    className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl rounded-tr-sm text-[13.5px] sm:text-sm text-zinc-100 border transition-colors duration-500 break-words"
                    style={{
                      backgroundColor: `rgba(${r}, ${g}, ${b}, 0.1)`,
                      borderColor: `rgba(${r}, ${g}, ${b}, 0.25)`,
                    }}
                  >
                    {scenario.userMessage}
                  </div>
                </div>
              </div>

              {/* Assistant Message */}
              <div className="flex justify-start">
                <div className="flex items-start gap-2 sm:gap-2.5 max-w-[96%] sm:max-w-[92%] min-w-0">
                  <PersonaAvatar
                    persona={activePersona}
                    size="xs"
                    shape="circle"
                    variant="surface"
                  />
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 px-0.5">
                      <span className="text-[11px] font-medium text-zinc-400">
                        {activePersona.name}
                      </span>
                    </div>
                    {isThinking ? (
                      <PersonaThinkingIndicator persona={activePersona} size="sm" />
                    ) : (
                      <div
                        key={currentKey}
                        className="glass-panel px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl rounded-tl-sm text-[13.5px] sm:text-sm text-zinc-200 leading-relaxed animate-slide-up break-words"
                      >
                        {replyText}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Topic Presets + Composer Action */}
            <div className="pt-3 border-t border-white/10 space-y-3 min-w-0 shrink-0">
              <div className="space-y-2 min-w-0">
                <div className="text-[11px] font-medium text-zinc-500">
                  Pick a topic
                </div>
                <div className="w-full max-w-full min-w-0 flex flex-wrap items-center gap-1.5">
                  {promptScenarios.map((item, idx) => {
                    const active = idx === scenarioIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setScenarioIndex(idx)}
                        className={`shrink-0 min-h-[34px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-xs sm:text-[11px] transition-colors border cursor-pointer ${
                          active
                            ? ''
                            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.07]'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: `rgba(${r}, ${g}, ${b}, 0.16)`,
                                borderColor: `rgba(${r}, ${g}, ${b}, 0.42)`,
                                color: '#ffffff',
                              }
                            : undefined
                        }
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Link
                href={isAuthenticated ? '/chat' : '/login'}
                className="group/composer min-w-0 min-h-[48px] flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-white/20 px-3.5 py-2.5 transition-all active:scale-[0.99] cursor-pointer"
              >
                <span className="min-w-0 flex-1 text-xs sm:text-sm text-zinc-400 group-hover/composer:text-zinc-200 truncate transition-colors">
                  Ask {activePersona.name}...
                </span>
                <span
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold text-white transition-all shadow-md group-hover/composer:brightness-110"
                  style={{
                    backgroundColor: activePersona.secondaryColor,
                  }}
                >
                  <span>{isAuthenticated ? 'Open Chat' : 'Launch'}</span>
                  {isAuthenticated ? (
                    <ArrowUpRight size={14} />
                  ) : (
                    <Send size={13} />
                  )}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

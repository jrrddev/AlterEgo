'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  personas,
  personaList,
  PersonaId,
} from '@/lib/personas';
import { personaPreviewMeta, promptScenarios } from './personaShowcaseData';
import { PersonaAvatar, PersonaSigil } from '@/components/PersonaAvatar';
import { PersonaThinkingIndicator } from '@/components/PersonaThinkingIndicator';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import {
  PixelCardOverlay,
  usePixelSpotlight,
} from '@/components/home/PixelSpotlight';
import {
  ArrowUpRight,
  RotateCcw,
  Send,
  Square,
  User,
  Volume2,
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
  const currentKey = `${activePersonaId}-${scenarioIndex}-${replayCount}`;
  const [revealedKey, setRevealedKey] = useState(currentKey);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const isThinking = revealedKey !== currentKey;
  const isSpeaking = speakingKey === currentKey;

  const spotlight = usePixelSpotlight<HTMLDivElement>();
  const personaStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = personaStripRef.current;
    if (!container) return;
    const pill = container.querySelector<HTMLElement>(
      `[data-persona-pill="${activePersonaId}"]`
    );
    if (!pill) return;
    const targetLeft = Math.max(
      0,
      pill.offsetLeft - (container.clientWidth - pill.offsetWidth) / 2
    );
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, [activePersonaId]);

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
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [currentKey]);

  const activePersona = personas[activePersonaId];
  const matrixConfig = PERSONA_MATRIX_CONFIG[activePersonaId];
  const meta = personaPreviewMeta[activePersonaId];
  const [r, g, b] = matrixConfig.rgb;
  const scenario = promptScenarios[scenarioIndex];
  const replyText = scenario.replies[activePersonaId];

  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    if (isSpeaking) {
      synth.cancel();
      setSpeakingKey(null);
      return;
    }

    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(replyText);
    utterance.pitch = meta.pitch;
    utterance.rate = meta.rate;
    const voices = synth.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang === 'en-US' && v.name.includes('Google')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.onend = () => setSpeakingKey(null);
    utterance.onerror = () => setSpeakingKey(null);
    setSpeakingKey(currentKey);
    synth.speak(utterance);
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                title="Replay thinking animation"
                aria-label="Replay thinking animation"
              >
                <RotateCcw size={12} />
                <span className="hidden xl:inline">Replay</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSpeak}
                disabled={isThinking}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white disabled:opacity-45 transition-colors cursor-pointer"
                title={isSpeaking ? 'Stop voice preview' : 'Listen to reply'}
                aria-label={isSpeaking ? 'Stop voice preview' : 'Listen to reply'}
              >
                {isSpeaking ? <Square size={11} /> : <Volume2 size={12} />}
                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
            </div>
          </div>

          {/* Mobile-Only Persona Pill Switcher */}
          <div className="sm:hidden relative min-w-0 max-w-full overflow-hidden border-b border-white/5 bg-black/30">
            <div
              ref={personaStripRef}
              className="w-full max-w-full px-3.5 pr-8 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x"
            >
              {personaList.map((persona) => {
                const isActive = persona.id === activePersonaId;
                const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    data-persona-pill={persona.id}
                    data-cursor-persona={persona.id}
                    onClick={() => onSelectPersona(persona.id)}
                    className="shrink-0 snap-start inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-300 border cursor-pointer"
                    style={
                      isActive
                        ? {
                            backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.16)`,
                            borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.45)`,
                            color: '#fafafa',
                            boxShadow: `0 0 14px -4px rgba(${pr}, ${pg}, ${pb}, 0.5)`,
                          }
                        : {
                            backgroundColor: 'rgba(255,255,255,0.03)',
                            borderColor: 'rgba(255,255,255,0.06)',
                            color: '#a1a1aa',
                          }
                    }
                  >
                    <PersonaSigil
                      personaId={persona.id}
                      size={16}
                      intensity={isActive ? 1 : 0.68}
                      speed={isActive ? 0.95 : 0.7}
                    />
                    <span>{persona.name}</span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0a0a0e]/95 to-transparent"
            />
          </div>

          {/* Chat Stream */}
          <div className="flex-1 min-w-0 p-3.5 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 bg-gradient-to-b from-transparent to-black/30">
            <div className="h-[268px] sm:h-[248px] lg:h-[282px] xl:h-[252px] overflow-y-auto pr-1 space-y-3.5 sm:space-y-4">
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
                <div className="w-full max-w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible">
                  {promptScenarios.map((item, idx) => {
                    const active = idx === scenarioIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setScenarioIndex(idx)}
                        className={`shrink-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-xs sm:text-[11px] transition-colors border cursor-pointer ${
                          active
                            ? 'bg-white/15 border-white/25 text-white'
                            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.07]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Link
                href={isAuthenticated ? '/chat' : '/login'}
                className="group/composer min-w-0 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-white/20 px-3.5 py-2.5 transition-colors cursor-pointer"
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

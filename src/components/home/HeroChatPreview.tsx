'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  personas,
  personaList,
  PersonaId,
} from '@/lib/personas';
import { promptScenarios } from './personaShowcaseData';
import { PersonaAvatar, PersonaSigil } from '@/components/PersonaAvatar';
import { PersonaThinkingIndicator } from '@/components/PersonaThinkingIndicator';
import {
  ArrowUpRight,
  Send,
  Sparkles,
  User,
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
  const currentKey = `${activePersonaId}-${scenarioIndex}`;
  const [revealedKey, setRevealedKey] = useState(currentKey);
  const isThinking = revealedKey !== currentKey;

  useEffect(() => {
    if (revealedKey === currentKey) return;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const delay = prefersReducedMotion ? 0 : 950;
    const timer = window.setTimeout(() => setRevealedKey(currentKey), delay);
    return () => window.clearTimeout(timer);
  }, [currentKey, revealedKey]);

  const activePersona = personas[activePersonaId];
  const scenario = promptScenarios[scenarioIndex];
  const replyText = scenario.replies[activePersonaId];

  return (
    <div className="relative rounded-2xl border border-white/10 bg-[#111115]/90 backdrop-blur-xl shadow-2xl overflow-hidden transition-all duration-500">
      {/* Subtle top edge accent */}
      <div
        className="h-0.5 w-full transition-colors duration-500"
        style={{
          background: `linear-gradient(90deg, transparent, ${activePersona.primaryColor}, transparent)`,
        }}
      />

      {/* Simulator Chrome Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-2.5">
          <PersonaAvatar
            persona={activePersona}
            size="sm"
            shape="circle"
            variant="tinted"
          />
          <span className="text-sm font-semibold text-white">
            {activePersona.name}
          </span>
        </div>
      </div>

      {/* Persona Pill Switcher */}
      <div className="px-4 py-2.5 border-b border-white/5 bg-black/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {personaList.map((persona) => {
          const isActive = persona.id === activePersonaId;
          return (
            <button
              key={persona.id}
              type="button"
              onClick={() => onSelectPersona(persona.id)}
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 border cursor-pointer"
              style={
                isActive
                  ? {
                      backgroundColor: `${persona.primaryColor}22`,
                      borderColor: `${persona.primaryColor}66`,
                      color: '#fafafa',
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

      {/* Chat Stream */}
      <div className="p-4 sm:p-5 space-y-4 min-h-[250px] flex flex-col justify-between bg-gradient-to-b from-transparent to-black/20">
        <div className="space-y-4">
          {/* User Message */}
          <div className="flex justify-end">
            <div className="flex items-start gap-2.5 max-w-[85%] flex-row-reverse">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-colors duration-500"
                style={{
                  backgroundColor: `${activePersona.primaryColor}20`,
                  borderColor: `${activePersona.primaryColor}40`,
                  color: activePersona.primaryColor,
                }}
              >
                <User size={14} />
              </div>
              <div
                className="px-3.5 py-2.5 rounded-2xl rounded-tr-sm text-sm text-zinc-100 border transition-colors duration-500"
                style={{
                  backgroundColor: `${activePersona.primaryColor}15`,
                  borderColor: `${activePersona.primaryColor}30`,
                }}
              >
                {scenario.userMessage}
              </div>
            </div>
          </div>

          {/* Assistant Message */}
          <div className="flex justify-start">
            <div className="flex items-start gap-2.5 max-w-[92%]">
              <PersonaAvatar
                persona={activePersona}
                size="xs"
                shape="circle"
                variant="surface"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 px-0.5">
                  <span className="text-[11px] font-medium text-zinc-400">
                    {activePersona.name}
                  </span>
                </div>
                {isThinking ? (
                  <PersonaThinkingIndicator persona={activePersona} size="sm" />
                ) : (
                  <div
                    key={`${activePersonaId}-${scenario.id}`}
                    className="glass-panel px-4 py-3 rounded-2xl rounded-tl-sm text-sm text-zinc-200 leading-relaxed animate-slide-up"
                  >
                    {replyText}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Prompt Presets + Composer Action */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 inline-flex items-center gap-1 mr-1">
              <Sparkles size={11} /> Try prompt:
            </span>
            {promptScenarios.map((item, idx) => {
              const active = idx === scenarioIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioIndex(idx)}
                  className={`px-2.5 py-1 rounded-full text-[11px] transition-colors border cursor-pointer ${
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

          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5">
            <span className="text-xs sm:text-sm text-zinc-400 truncate">
              Chat with {activePersona.name} in the full app...
            </span>
            <Link
              href={isAuthenticated ? '/chat' : '/login'}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all shadow-md"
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
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

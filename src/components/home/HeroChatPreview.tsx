'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  personas,
  personaList,
  PersonaId,
} from '@/lib/personas';
import { modelList } from '@/lib/models';
import { speechService } from '@/lib/speech';
import {
  personaPreviewMeta,
  promptScenarios,
} from './personaShowcaseData';
import {
  ArrowUpRight,
  Cpu,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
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
  const [selectedServerId, setSelectedServerId] = useState(modelList[0].id);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const activePersona = personas[activePersonaId];
  const meta = personaPreviewMeta[activePersonaId];
  const scenario = promptScenarios[scenarioIndex];
  const replyText = scenario.replies[activePersonaId];
  const activeModel =
    modelList.find((m) => m.id === selectedServerId) ?? modelList[0];

  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, []);

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      speechService.stop();
      setIsSpeaking(false);
      return;
    }

    if (speechService.getMutedState()) {
      speechService.toggleMute();
    }
    setIsSpeaking(true);
    speechService.speak(replyText, {
      pitch: meta.pitch,
      rate: meta.rate,
    });
  };

  const handlePersonaClick = (id: PersonaId) => {
    if (isSpeaking) {
      speechService.stop();
      setIsSpeaking(false);
    }
    onSelectPersona(id);
  };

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
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-base border transition-all duration-500"
            style={{
              backgroundColor: `${activePersona.primaryColor}20`,
              borderColor: `${activePersona.primaryColor}55`,
              boxShadow: `0 0 18px ${activePersona.primaryColor}33`,
            }}
          >
            {activePersona.avatar}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">
                {activePersona.name}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border transition-colors duration-500"
                style={{
                  color: activePersona.primaryColor,
                  backgroundColor: `${activePersona.primaryColor}14`,
                  borderColor: `${activePersona.primaryColor}35`,
                }}
              >
                temp {activePersona.temperature.toFixed(1)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Voice: {meta.voiceProfile}
            </p>
          </div>
        </div>

        {/* Server Switcher & Voice Preview */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSelectedServerId(
                selectedServerId === modelList[0].id
                  ? modelList[1].id
                  : modelList[0].id
              )
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-zinc-300 transition-colors cursor-pointer"
            title="Switch simulated AI server"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <Cpu size={12} className="text-zinc-400" />
            <span>{activeModel.name}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSpeech}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            title={isSpeaking ? 'Stop voice preview' : 'Listen to persona voice'}
            aria-label={isSpeaking ? 'Stop voice preview' : 'Listen to persona voice'}
          >
            {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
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
              onClick={() => handlePersonaClick(persona.id)}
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
              <span>{persona.avatar}</span>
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
          <div
            key={`${activePersonaId}-${scenario.id}`}
            className="flex justify-start animate-slide-up"
          >
            <div className="flex items-start gap-2.5 max-w-[92%]">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-sm border transition-all duration-500"
                style={{
                  backgroundColor: 'rgba(24,24,27,0.9)',
                  borderColor: `${activePersona.primaryColor}55`,
                  boxShadow: `0 0 14px ${activePersona.primaryColor}30`,
                }}
              >
                {activePersona.avatar}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 px-0.5">
                  <span className="text-[11px] font-medium text-zinc-400">
                    {activePersona.name}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    via {activeModel.modelString.split('/').pop()}
                  </span>
                </div>
                <div className="glass-panel px-4 py-3 rounded-2xl rounded-tl-sm text-sm text-zinc-200 leading-relaxed">
                  {replyText}
                </div>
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
                  onClick={() => {
                    if (isSpeaking) {
                      speechService.stop();
                      setIsSpeaking(false);
                    }
                    setScenarioIndex(idx);
                  }}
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
              Message {activePersona.name} in full workspace...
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

'use client';

import { Persona, personaList, PersonaId } from '@/lib/personas';
import { PersonaSigil } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';

interface PersonaSelectorProps {
  selectedPersona: Persona;
  onSelect: (personaId: PersonaId) => void;
}

export function PersonaSelector({ selectedPersona, onSelect }: PersonaSelectorProps) {
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-500">
          Personas
        </h2>
        <span className="hidden md:inline font-mono text-[10px] text-zinc-600">
          Alt 1–{personaList.length}
        </span>
      </div>

      <div className="space-y-1">
        {personaList.map((persona, idx) => {
          const isSelected = selectedPersona.id === persona.id;
          const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;

          return (
            <button
              key={persona.id}
              type="button"
              onClick={() => onSelect(persona.id)}
              aria-pressed={isSelected}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13.5px] font-medium text-left border transition-colors cursor-pointer ${
                isSelected
                  ? ''
                  : 'bg-transparent border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              }`}
              style={
                isSelected
                  ? {
                      backgroundColor: `rgba(${pr}, ${pg}, ${pb}, 0.14)`,
                      borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.4)`,
                      color: '#fafafa',
                      boxShadow: `inset 2px 0 0 rgba(${pr}, ${pg}, ${pb}, 0.9)`,
                    }
                  : undefined
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <PersonaSigil
                  personaId={persona.id}
                  size={18}
                  intensity={isSelected ? 1 : 0.65}
                  speed={isSelected ? 0.95 : 0.7}
                />
                <span className="truncate">{persona.name}</span>
              </span>
              <span
                className={`font-mono text-[10px] shrink-0 ${
                  isSelected ? '' : 'text-zinc-600'
                }`}
                style={isSelected ? { color: `rgb(${pr}, ${pg}, ${pb})` } : undefined}
              >
                {idx + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

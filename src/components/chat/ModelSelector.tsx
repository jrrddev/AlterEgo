'use client';

import { modelList } from '@/lib/models';

interface ModelSelectorProps {
  selectedModelId: string;
  onSelect: (modelId: string) => void;
}

export function ModelSelector({ selectedModelId, onSelect }: ModelSelectorProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-500 px-1">
        Server
      </div>

      <div
        className={
          modelList.length <= 2
            ? 'grid grid-cols-2 gap-1.5'
            : 'flex flex-col gap-1.5'
        }
      >
        {modelList.map((model) => {
          const isActive = model.id === selectedModelId;
          return (
            <button
              key={model.id}
              type="button"
              onClick={() => onSelect(model.id)}
              aria-pressed={isActive}
              className={`flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-white/[0.08] border-white/15 text-white'
                  : 'bg-transparent border-white/[0.06] text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                  isActive ? 'bg-emerald-500' : 'bg-zinc-600'
                }`}
              />
              <span className="truncate">{model.name}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-zinc-600 px-1 leading-tight">
        Switch if replies stall.
      </p>
    </div>
  );
}

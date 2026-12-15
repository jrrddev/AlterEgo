'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp } from 'lucide-react';
import { modelList } from '@/lib/models';

interface ModelSelectorProps {
  selectedModelId: string;
  onSelect: (modelId: string) => void;
}

export function ModelSelector({ selectedModelId, onSelect }: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentModel =
    modelList.find((m) => m.id === selectedModelId) ?? modelList[0];

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Switch server"
        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-[1px] bg-emerald-500 shrink-0" />
        <span className="whitespace-nowrap">{currentModel.name}</span>
        <ChevronUp
          size={13}
          className={`text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select server"
          className="absolute right-0 bottom-full mb-2 w-48 rounded-xl bg-[#111116] border border-white/10 shadow-2xl p-1.5 z-50 animate-fade-in"
        >
          <div className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-500 px-2 pt-1 pb-1.5">
            Server
          </div>

          <div className="space-y-0.5">
            {modelList.map((model) => {
              const isActive = model.id === selectedModelId;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onSelect(model.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.08] text-white'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                        isActive ? 'bg-emerald-500' : 'bg-zinc-600'
                      }`}
                    />
                    <span className="truncate">{model.name}</span>
                  </span>
                  {isActive && (
                    <Check size={13} className="text-emerald-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-zinc-500 px-2 pt-1.5 pb-0.5 border-t border-white/[0.06] mt-1 leading-tight">
            Switch if replies stall.
          </p>
        </div>
      )}
    </div>
  );
}

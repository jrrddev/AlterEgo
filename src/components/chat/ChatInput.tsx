'use client';

import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { ArrowUp, ChevronUp, Loader2, Volume2, VolumeX } from 'lucide-react';
import { Persona } from '@/lib/personas';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { ModelSelector } from '@/components/chat/ModelSelector';
import { UsageQuotaBars } from '@/components/chat/UsageQuotaBars';

export const MAX_CHAT_MESSAGE_LENGTH = 100;

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  disabled?: boolean;
  disabledReason?: string;
  persona: Persona;
  isMuted: boolean;
  onToggleMute: () => void;
  remainingQuota: number;
  quotaLimit: number;
  remainingVoiceQuota: number;
  voiceQuotaLimit: number;
  savedMessageCount: number;
  historyLimit: number;
  isUnlimited?: boolean;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  enterToSend?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}

export function ChatInput({
  onSend,
  isLoading,
  disabled,
  disabledReason,
  persona,
  isMuted,
  onToggleMute,
  remainingQuota,
  quotaLimit,
  remainingVoiceQuota,
  voiceQuotaLimit,
  savedMessageCount,
  historyLimit,
  isUnlimited = false,
  selectedModelId,
  onSelectModel,
  enterToSend = true,
  inputRef,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const limitsRef = useRef<HTMLDivElement>(null);
  const textareaRef = inputRef ?? internalRef;
  const [r, g, b] = PERSONA_MATRIX_CONFIG[persona.id].rgb;

  useEffect(() => {
    if (!limitsOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      if (
        limitsRef.current &&
        !limitsRef.current.contains(e.target as Node)
      ) {
        setLimitsOpen(false);
      }
    };

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLimitsOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [limitsOpen]);

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (
      trimmed &&
      trimmed.length <= MAX_CHAT_MESSAGE_LENGTH &&
      !isLoading &&
      !disabled
    ) {
      onSend(trimmed);
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (disabled) return;
    if (enterToSend) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input, textareaRef]);

  const charCount = input.length;
  const isAtCharLimit = charCount >= MAX_CHAT_MESSAGE_LENGTH;
  const isNearCharLimit = charCount >= Math.floor(MAX_CHAT_MESSAGE_LENGTH * 0.85);
  const canSend =
    Boolean(input.trim()) &&
    charCount <= MAX_CHAT_MESSAGE_LENGTH &&
    !isLoading &&
    !disabled;

  const isAnyLimitReached =
    (!isUnlimited && (remainingQuota <= 0 || remainingVoiceQuota <= 0)) ||
    savedMessageCount >= historyLimit;
  const isAnyLimitLow =
    (!isUnlimited && (remainingQuota <= 3 || remainingVoiceQuota <= 2)) ||
    savedMessageCount >= historyLimit - 4;

  return (
    <div className="w-full relative">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#111116] border transition-colors duration-200"
        style={{
          borderColor: isFocused
            ? `rgba(${r}, ${g}, ${b}, 0.45)`
            : 'rgba(255, 255, 255, 0.1)',
        }}
      >
        <textarea
          ref={textareaRef}
          value={input}
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          onChange={(e) =>
            setInput(e.target.value.slice(0, MAX_CHAT_MESSAGE_LENGTH))
          }
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={
            disabled
              ? disabledReason || 'Chat unavailable'
              : `Message ${persona.name}...`
          }
          className="w-full bg-transparent border-none text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 resize-none outline-none px-4 pt-3.5 pb-2 max-h-[160px] overflow-y-auto disabled:opacity-50"
          rows={1}
          disabled={isLoading || disabled}
        />

        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={!isMuted}
              aria-label={isMuted ? 'Unmute auto-read voice' : 'Mute auto-read voice'}
              title={isMuted ? 'Unmute auto-read voice' : 'Mute auto-read voice'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isMuted
                  ? 'text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.04]'
                  : 'text-zinc-300 bg-white/[0.05] hover:bg-white/[0.09]'
              }`}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Voice on'}</span>
            </button>

            <div ref={limitsRef} className="relative">
              <button
                type="button"
                onClick={() => setLimitsOpen((prev) => !prev)}
                aria-haspopup="dialog"
                aria-expanded={limitsOpen}
                title="View usage limits"
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isAnyLimitReached
                    ? limitsOpen
                      ? 'bg-red-500/15 text-red-300'
                      : 'text-red-400 hover:bg-red-500/10'
                    : isAnyLimitLow
                      ? limitsOpen
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'text-amber-400 hover:bg-amber-500/10'
                      : limitsOpen
                        ? 'bg-white/[0.07] text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                }`}
              >
                <span>Usage limits</span>
                <ChevronUp
                  size={12}
                  className={`shrink-0 transition-transform duration-150 ${
                    limitsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {limitsOpen && (
                <div
                  role="dialog"
                  aria-label="Usage limits"
                  className="absolute left-0 bottom-full mb-2 w-60 max-w-[calc(100vw-2rem)] rounded-xl bg-[#111116] border border-white/10 shadow-2xl p-3 z-50 animate-fade-in"
                >
                  <div className="font-pixel-dots text-[10px] uppercase tracking-wider text-zinc-500 mb-2.5">
                    Usage limits
                  </div>
                  <UsageQuotaBars
                    remainingMessages={remainingQuota}
                    messageLimit={quotaLimit}
                    remainingVoice={remainingVoiceQuota}
                    voiceLimit={voiceQuotaLimit}
                    savedMessages={savedMessageCount}
                    historyLimit={historyLimit}
                    isUnlimited={isUnlimited}
                    accentRgb={[r, g, b]}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              aria-live="polite"
              title={`Character limit: ${charCount} of ${MAX_CHAT_MESSAGE_LENGTH}`}
              className={`font-mono text-[11px] px-1 ${
                isAtCharLimit
                  ? 'text-red-400'
                  : isNearCharLimit
                    ? 'text-amber-400'
                    : 'text-zinc-500'
              }`}
            >
              {charCount}/{MAX_CHAT_MESSAGE_LENGTH}
            </span>
            <span className="hidden md:inline text-[11px] text-zinc-600 mr-1">
              {enterToSend ? 'Enter to send' : 'Ctrl+Enter to send'}
            </span>
            <ModelSelector
              selectedModelId={selectedModelId}
              onSelect={onSelectModel}
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:cursor-not-allowed ${
                canSend
                  ? 'text-white hover:brightness-110 cursor-pointer'
                  : 'bg-white/[0.06] text-zinc-500'
              }`}
              style={
                canSend
                  ? { backgroundColor: persona.secondaryColor }
                  : undefined
              }
            >
              {isLoading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <ArrowUp size={18} />
              )}
            </button>
          </div>
        </div>
      </form>

      <p className="text-center mt-2 text-[11px] text-zinc-600">
        AlterEgo can make mistakes.
      </p>
    </div>
  );
}

'use client';

import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { ArrowUp, Loader2, Volume2, VolumeX } from 'lucide-react';
import { Persona } from '@/lib/personas';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { ModelSelector } from '@/components/chat/ModelSelector';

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
  isUnlimited = false,
  selectedModelId,
  onSelectModel,
  enterToSend = true,
  inputRef,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? internalRef;
  const [r, g, b] = PERSONA_MATRIX_CONFIG[persona.id].rgb;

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

  const quotaColorClass = isUnlimited
    ? 'text-zinc-500'
    : remainingQuota <= 0
      ? 'text-red-400'
      : remainingQuota <= 3
        ? 'text-amber-400'
        : 'text-zinc-500';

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

            {isUnlimited ? (
              <span className="text-[11px] text-zinc-500 px-1.5">
                Quota: Unlimited
              </span>
            ) : (
              <span
                title={`Account message quota: ${remainingQuota} of ${quotaLimit} remaining`}
                className={`text-[11px] px-1.5 ${quotaColorClass}`}
              >
                Quota: <span className="font-mono">{remainingQuota}</span> left
              </span>
            )}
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

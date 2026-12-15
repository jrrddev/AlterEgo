'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, Square, Volume2 } from 'lucide-react';
import { Persona } from '@/lib/personas';
import { PersonaAvatar } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  personaId?: string;
  isError?: boolean;
  errorPayload?: string;
}

interface MessageBubbleProps {
  message: Message;
  currentPersona: Persona;
  isSpeaking?: boolean;
  isLoadingAudio?: boolean;
  onToggleSpeak?: (message: Message) => void;
  onSwitchServer?: () => void;
  nextServerName?: string;
}

export function MessageBubble({
  message,
  currentPersona,
  isSpeaking = false,
  isLoadingAudio = false,
  onToggleSpeak,
  onSwitchServer,
  nextServerName,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const [showError, setShowError] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const [r, g, b] = PERSONA_MATRIX_CONFIG[currentPersona.id].rgb;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end w-full animate-slide-up">
        <div
          className="max-w-[85%] sm:max-w-[75%] min-w-0 px-4 py-2.5 rounded-2xl rounded-br-sm text-[14.5px] sm:text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words border"
          style={{
            backgroundColor: '#0e0e14',
            backgroundImage: `linear-gradient(135deg, rgba(${r}, ${g}, ${b}, 0.16), rgba(${r}, ${g}, ${b}, 0.10))`,
            borderColor: `rgba(${r}, ${g}, ${b}, 0.34)`,
          }}
        >
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex justify-start w-full animate-slide-up">
      <div className="flex items-start gap-3 max-w-[95%] sm:max-w-[88%] min-w-0">
        <PersonaAvatar
          persona={currentPersona}
          size="sm"
          shape="circle"
          variant="surface"
          className="mt-0.5"
        />

        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-xs font-medium text-zinc-400 px-0.5">
            {currentPersona.name}
          </span>

          {message.isError ? (
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-red-950/25 border border-red-500/25 text-[14px] text-zinc-200 leading-relaxed whitespace-pre-wrap break-words">
              <div>{message.content}</div>
              <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2">
                {onSwitchServer && nextServerName && (
                  <button
                    type="button"
                    onClick={onSwitchServer}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    Switch to {nextServerName}
                  </button>
                )}
                {message.errorPayload && (
                  <button
                    type="button"
                    onClick={() => setShowError((prev) => !prev)}
                    className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2 cursor-pointer"
                  >
                    {showError ? 'Hide details' : 'Show details'}
                  </button>
                )}
                <a
                  href="https://jrrd.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2"
                >
                  Contact dev
                </a>
              </div>
              {showError && message.errorPayload && (
                <pre className="mt-2.5 p-3 bg-black/45 border border-white/[0.06] rounded-lg text-xs font-mono text-red-300 overflow-x-auto">
                  {message.errorPayload}
                </pre>
              )}
            </div>
          ) : (
            <>
              <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-[#111116] border border-white/[0.08] text-[14.5px] sm:text-[15px] text-zinc-200 leading-relaxed whitespace-pre-wrap break-words">
                {message.content}
              </div>

              <div
                className={`flex items-center gap-1 px-0.5 transition-opacity ${
                  copied || isSpeaking || isLoadingAudio
                    ? 'opacity-100'
                    : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={12} className="text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                {onToggleSpeak && (
                  <button
                    type="button"
                    onClick={() => onToggleSpeak(message)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      isSpeaking || isLoadingAudio
                        ? 'text-white bg-white/[0.08]'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {isLoadingAudio ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        <span>Loading...</span>
                      </>
                    ) : isSpeaking ? (
                      <>
                        <Square size={10} />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 size={12} />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

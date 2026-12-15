'use client';

import { DailyResetText } from '@/components/DailyResetText';

interface UsageQuotaBarsProps {
  remainingMessages: number;
  messageLimit: number;
  remainingVoice: number;
  voiceLimit: number;
  savedMessages: number;
  historyLimit: number;
  isUnlimited: boolean;
  accentRgb: [number, number, number];
  showResetNote?: boolean;
}

export function UsageQuotaBars({
  remainingMessages,
  messageLimit,
  remainingVoice,
  voiceLimit,
  savedMessages,
  historyLimit,
  isUnlimited,
  accentRgb,
  showResetNote = true,
}: UsageQuotaBarsProps) {
  const [r, g, b] = accentRgb;
  const accentColor = `rgb(${r}, ${g}, ${b})`;

  const messagePct =
    messageLimit > 0
      ? Math.min(100, Math.max(0, Math.round((remainingMessages / messageLimit) * 100)))
      : 0;
  const voicePct =
    voiceLimit > 0
      ? Math.min(100, Math.max(0, Math.round((remainingVoice / voiceLimit) * 100)))
      : 0;
  const historyPct =
    historyLimit > 0
      ? Math.min(100, Math.max(0, Math.round((savedMessages / historyLimit) * 100)))
      : 0;

  const rows = [
    {
      label: 'Message quota',
      value: isUnlimited ? 'Unlimited' : `${remainingMessages} / ${messageLimit}`,
      valueClass:
        !isUnlimited && remainingMessages <= 0
          ? 'text-red-400'
          : !isUnlimited && remainingMessages <= 3
            ? 'text-amber-400'
            : 'text-zinc-200',
      barWidth: isUnlimited ? '100%' : `${messagePct}%`,
      barColor:
        !isUnlimited && remainingMessages <= 0
          ? '#f87171'
          : !isUnlimited && remainingMessages <= 3
            ? '#fbbf24'
            : accentColor,
    },
    {
      label: 'Voice quota',
      value: isUnlimited ? 'Unlimited' : `${remainingVoice} / ${voiceLimit}`,
      valueClass:
        !isUnlimited && remainingVoice <= 0
          ? 'text-red-400'
          : !isUnlimited && remainingVoice <= 2
            ? 'text-amber-400'
            : 'text-zinc-200',
      barWidth: isUnlimited ? '100%' : `${voicePct}%`,
      barColor:
        !isUnlimited && remainingVoice <= 0
          ? '#f87171'
          : !isUnlimited && remainingVoice <= 2
            ? '#fbbf24'
            : accentColor,
    },
    {
      label: 'Chat history',
      value: `${savedMessages} / ${historyLimit}`,
      valueClass:
        savedMessages >= historyLimit
          ? 'text-red-400'
          : savedMessages >= historyLimit - 4
            ? 'text-amber-400'
            : 'text-zinc-200',
      barWidth: `${historyPct}%`,
      barColor:
        savedMessages >= historyLimit
          ? '#f87171'
          : savedMessages >= historyLimit - 4
            ? '#fbbf24'
            : accentColor,
    },
  ];

  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div
          key={row.label}
          className={
            index > 0 ? 'pt-2 border-t border-white/[0.06] space-y-1.5' : 'space-y-1.5'
          }
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400">{row.label}</span>
            <span className={`font-mono text-[11px] ${row.valueClass}`}>
              {row.value}
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: row.barWidth,
                backgroundColor: row.barColor,
              }}
            />
          </div>
        </div>
      ))}
      {showResetNote && (
        <div className="pt-2 border-t border-white/[0.06] text-[10px] text-zinc-500">
          <DailyResetText variant="short" />
        </div>
      )}
    </div>
  );
}

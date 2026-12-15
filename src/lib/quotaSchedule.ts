import { VOICE_V1_QUOTA_LIMIT } from '@/lib/personaVoices';

export const GLOBAL_QUOTA_POLICY = {
  autoResetCadence: 'daily' as const,
  resetTimezone: 'UTC' as const,
  defaultMessageLimit: 50,
  defaultVoiceV1Limit: VOICE_V1_QUOTA_LIMIT,
  maxMessageChars: 100,
  historyLimitPerPersona: 20,
} as const;

/**
 * Returns the UTC day key (`YYYY-MM-DD`) used to bucket daily quota usage.
 */
export function getQuotaDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns the Date corresponding to the next UTC midnight reset boundary.
 */
export function getNextDailyResetDate(date: Date = new Date()): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 1,
      0,
      0,
      0,
      0
    )
  );
}

/**
 * Returns the ISO timestamp string for the next UTC midnight reset boundary.
 */
export function getNextDailyResetIso(date: Date = new Date()): string {
  return getNextDailyResetDate(date).toISOString();
}

/**
 * Formats the remaining time until the next daily UTC reset as a concise string.
 */
export function formatTimeUntilReset(nowMs: number): string {
  const nextResetMs = getNextDailyResetDate(new Date(nowMs)).getTime();
  const diffMs = Math.max(0, nextResetMs - nowMs);
  const totalMinutes = Math.floor(diffMs / 60_000);

  if (totalMinutes < 1) {
    return '< 1m';
  }
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

/**
 * Formats the next daily reset time in the user's local clock time.
 */
export function formatLocalResetClock(nowMs: number): string {
  const nextReset = getNextDailyResetDate(new Date(nowMs));
  return nextReset.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

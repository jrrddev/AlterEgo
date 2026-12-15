'use client';

import { useSyncExternalStore } from 'react';
import {
  formatLocalResetClock,
  formatTimeUntilReset,
} from '@/lib/quotaSchedule';

interface DailyResetTextProps {
  variant?: 'short' | 'countdown' | 'full';
  className?: string;
}

function getMinuteSnapshot(): number {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

function getMinuteServerSnapshot(): number | null {
  return null;
}

function subscribeMinuteTick(callback: () => void): () => void {
  const intervalId = window.setInterval(callback, 60_000);
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      callback();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}

/**
 * Hydration-safe display of the daily UTC quota reset schedule and countdown.
 */
export function DailyResetText({
  variant = 'short',
  className,
}: DailyResetTextProps) {
  const nowMs = useSyncExternalStore(
    subscribeMinuteTick,
    getMinuteSnapshot,
    getMinuteServerSnapshot
  );

  let text: string;
  if (nowMs === null) {
    text =
      variant === 'full'
        ? 'Quotas reset automatically every day at 00:00 UTC.'
        : variant === 'countdown'
          ? 'Daily at 00:00 UTC'
          : 'Resets daily';
  } else {
    const countdown = formatTimeUntilReset(nowMs);
    if (variant === 'full') {
      text = `Quotas reset automatically every day at ${formatLocalResetClock(nowMs)} (in ${countdown}).`;
    } else if (variant === 'countdown') {
      text = `in ${countdown} (${formatLocalResetClock(nowMs)})`;
    } else {
      text = `Resets daily · in ${countdown}`;
    }
  }

  return <span className={className}>{text}</span>;
}

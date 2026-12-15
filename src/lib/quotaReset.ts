import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import { getQuotaDayKey } from '@/lib/quotaSchedule';

export const MESSAGE_QUOTA_COOKIE_NAME = 'alterego_quota_day';

const secretKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'default_secret';
const jwtKey = new TextEncoder().encode(secretKey);

const globalForMessageQuota = globalThis as unknown as {
  __alteregoMessageQuotaDay?: Map<string, string>;
};

function getMemoryDayStore(): Map<string, string> {
  if (!globalForMessageQuota.__alteregoMessageQuotaDay) {
    globalForMessageQuota.__alteregoMessageQuotaDay = new Map<string, string>();
  }
  return globalForMessageQuota.__alteregoMessageQuotaDay;
}

export function getMessageQuotaCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  };
}

async function readMessageDayCookie(): Promise<Record<string, string>> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(MESSAGE_QUOTA_COOKIE_NAME)?.value;
    if (!raw) return {};

    const { payload } = await jwtVerify(raw, jwtKey, {
      algorithms: ['HS256'],
    });
    const daysRaw = payload?.days;
    if (!daysRaw || typeof daysRaw !== 'object') return {};

    const sanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(daysRaw as Record<string, unknown>)) {
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        sanitized[k] = v;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

export function markMessageQuotaDay(
  userId: string,
  dayKey: string = getQuotaDayKey()
): void {
  getMemoryDayStore().set(userId, dayKey);
}

export async function signMessageQuotaDayCookie(
  userId: string,
  dayKey: string = getQuotaDayKey()
): Promise<string> {
  const days = await readMessageDayCookie();
  days[userId] = dayKey;
  return await new SignJWT({ days })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('365d')
    .sign(jwtKey);
}

export async function persistMessageQuotaReset(
  userId: string,
  messagesSent: number,
  dayKey: string,
  userRecord?: Record<string, unknown> | null
): Promise<void> {
  const payload: Record<string, unknown> = { messages_sent: messagesSent };
  if (userRecord && 'quota_reset_date' in userRecord) {
    payload.quota_reset_date = dayKey;
  }

  await supabase.from('app_users').update(payload).eq('id', userId);
  markMessageQuotaDay(userId, dayKey);
}

export interface DailyMessageQuotaResult {
  messagesSent: number;
  wasReset: boolean;
  dayKey: string;
}

/**
 * Ensures a user's daily message count reflects today's UTC day, automatically
 * resetting stale counts from previous days.
 */
export async function ensureDailyMessageQuota(
  userId: string,
  userRecord: Record<string, unknown>,
  options?: {
    skipCookieCheck?: boolean;
    prefetchedLatestMsgDay?: string | null;
  }
): Promise<DailyMessageQuotaResult> {
  const today = getQuotaDayKey();
  const rawNumber = Number(userRecord.messages_sent);
  const rawSent = Number.isFinite(rawNumber)
    ? Math.max(0, Math.trunc(rawNumber))
    : 0;
  const memStore = getMemoryDayStore();

  // Path A: Explicit DB column `quota_reset_date` exists
  if ('quota_reset_date' in userRecord) {
    const dbDay =
      typeof userRecord.quota_reset_date === 'string'
        ? userRecord.quota_reset_date.slice(0, 10)
        : null;

    if (dbDay !== today) {
      const updates: Record<string, unknown> = {
        messages_sent: 0,
        quota_reset_date: today,
      };
      if ('voice_v1_used' in userRecord) {
        updates.voice_v1_used = 0;
      }
      await supabase.from('app_users').update(updates).eq('id', userId);
      memStore.set(userId, today);
      return { messagesSent: 0, wasReset: true, dayKey: today };
    }

    memStore.set(userId, today);
    return { messagesSent: rawSent, wasReset: false, dayKey: today };
  }

  // Path B: Fallback using memory store, signed cookie, and latest chat_messages timestamp
  const memDay = memStore.get(userId);
  const cookieDay = options?.skipCookieCheck
    ? undefined
    : (await readMessageDayCookie())[userId];

  let latestMsgDay: string | null | undefined = options?.prefetchedLatestMsgDay;

  if (rawSent > 0) {
    if ((memDay && memDay < today) || (cookieDay && cookieDay < today)) {
      await persistMessageQuotaReset(userId, 0, today, userRecord);
      return { messagesSent: 0, wasReset: true, dayKey: today };
    }

    if (memDay !== today && cookieDay !== today) {
      if (latestMsgDay === undefined) {
        const { data: latestMsgs } = await supabase
          .from('chat_messages')
          .select('created_at')
          .eq('user_id', userId)
          .eq('role', 'user')
          .order('created_at', { ascending: false })
          .limit(1);

        const createdAt = latestMsgs?.[0]?.created_at;
        latestMsgDay =
          typeof createdAt === 'string' && createdAt.length >= 10
            ? createdAt.slice(0, 10)
            : null;
      }

      if (latestMsgDay && latestMsgDay < today) {
        await persistMessageQuotaReset(userId, 0, today, userRecord);
        return { messagesSent: 0, wasReset: true, dayKey: today };
      }
    }
  }

  if (rawSent === 0 || latestMsgDay === today || cookieDay === today) {
    memStore.set(userId, today);
  }

  return { messagesSent: rawSent, wasReset: false, dayKey: today };
}

/**
 * Batch-evaluates daily message quotas for multiple users while avoiding N+1
 * queries to `chat_messages`.
 */
export async function ensureDailyMessageQuotasBatch(
  userRecords: Record<string, unknown>[]
): Promise<Map<string, DailyMessageQuotaResult>> {
  const today = getQuotaDayKey();
  const memStore = getMemoryDayStore();
  const results = new Map<string, DailyMessageQuotaResult>();
  const pendingIds: string[] = [];

  for (const row of userRecords) {
    const userId = typeof row.id === 'string' ? row.id : '';
    if (!userId) continue;

    if ('quota_reset_date' in row) continue;

    const rawNumber = Number(row.messages_sent);
    const rawSent = Number.isFinite(rawNumber)
      ? Math.max(0, Math.trunc(rawNumber))
      : 0;
    const memDay = memStore.get(userId);

    if (rawSent > 0 && !(memDay && memDay < today) && memDay !== today) {
      pendingIds.push(userId);
    }
  }

  const latestDayByUser = new Map<string, string | null>();
  if (pendingIds.length > 0) {
    const { data: latestMsgs } = await supabase
      .from('chat_messages')
      .select('user_id, created_at')
      .in('user_id', pendingIds)
      .eq('role', 'user')
      .order('created_at', { ascending: false });

    for (const id of pendingIds) {
      latestDayByUser.set(id, null);
    }

    if (Array.isArray(latestMsgs)) {
      for (const msg of latestMsgs) {
        const uid = typeof msg.user_id === 'string' ? msg.user_id : '';
        const createdAt = typeof msg.created_at === 'string' ? msg.created_at : '';
        if (uid && createdAt.length >= 10 && latestDayByUser.get(uid) === null) {
          latestDayByUser.set(uid, createdAt.slice(0, 10));
        }
      }
    }
  }

  for (const row of userRecords) {
    const userId = typeof row.id === 'string' ? row.id : '';
    if (!userId) continue;

    const prefetched = latestDayByUser.has(userId)
      ? latestDayByUser.get(userId) ?? null
      : undefined;

    const res = await ensureDailyMessageQuota(userId, row, {
      skipCookieCheck: true,
      prefetchedLatestMsgDay: prefetched,
    });
    results.set(userId, res);
  }

  return results;
}

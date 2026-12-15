import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getJwtSecretKey } from '@/lib/jwtSecret';
import { supabase } from '@/lib/supabase';
import { getQuotaDayKey } from '@/lib/quotaSchedule';

export const MESSAGE_QUOTA_COOKIE_NAME = 'alterego_quota_day';
const MAX_MEMORY_ENTRIES = 5_000;

const globalForMessageQuota = globalThis as unknown as {
  __alteregoMessageQuotaDay?: Map<string, string>;
};

function getMemoryDayStore(): Map<string, string> {
  if (!globalForMessageQuota.__alteregoMessageQuotaDay) {
    globalForMessageQuota.__alteregoMessageQuotaDay = new Map<string, string>();
  }
  return globalForMessageQuota.__alteregoMessageQuotaDay;
}

function setMemoryDay(userId: string, dayKey: string): void {
  const store = getMemoryDayStore();
  if (!store.has(userId) && store.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) {
      store.delete(oldestKey);
    }
  }
  store.set(userId, dayKey);
}

function isMissingRpcError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42883' ||
    err.code === 'PGRST202' ||
    (typeof err.message === 'string' && err.message.includes('Could not find the function'))
  );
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

    const { payload } = await jwtVerify(raw, getJwtSecretKey(), {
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
  setMemoryDay(userId, dayKey);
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
    .sign(getJwtSecretKey());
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
  setMemoryDay(userId, dayKey);
}

export interface DailyMessageQuotaResult {
  messagesSent: number;
  wasReset: boolean;
  dayKey: string;
}

/**
 * Ensures a user's daily message count reflects today's UTC day, automatically
 * resetting stale counts from previous days using server-authoritative state only.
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
      if ('voice_reset_date' in userRecord) {
        updates.voice_reset_date = today;
      }
      await supabase.from('app_users').update(updates).eq('id', userId);
      setMemoryDay(userId, today);
      return { messagesSent: 0, wasReset: true, dayKey: today };
    }

    setMemoryDay(userId, today);
    return { messagesSent: rawSent, wasReset: false, dayKey: today };
  }

  // Path B: Server-authoritative fallback using memory store and latest chat_messages timestamp.
  // Never trust client cookies to trigger a database quota reset.
  const memDay = memStore.get(userId);
  let latestMsgDay: string | null | undefined = options?.prefetchedLatestMsgDay;

  if (rawSent > 0) {
    if (memDay && memDay < today) {
      await persistMessageQuotaReset(userId, 0, today, userRecord);
      return { messagesSent: 0, wasReset: true, dayKey: today };
    }

    if (memDay !== today) {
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

  if (rawSent === 0 || latestMsgDay === today) {
    setMemoryDay(userId, today);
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

export interface ConsumeMessageQuotaResult {
  allowed: boolean;
  messagesSent: number;
  messageLimit: number;
  role: 'admin' | 'user';
  dayKey: string;
  usedAtomicRpc: boolean;
  raceConflict?: boolean;
}

/**
 * Atomically checks and reserves 1 daily message quota unit before invoking an LLM.
 */
export async function consumeDailyMessageQuota(
  userId: string,
  userRecord: Record<string, unknown>,
  dayKey: string = getQuotaDayKey()
): Promise<ConsumeMessageQuotaResult> {
  const { data: rpcRaw, error: rpcError } = await supabase.rpc('consume_message_quota', {
    p_user_id: userId,
    p_today: dayKey,
  });

  if (!rpcError && rpcRaw !== null && rpcRaw !== undefined) {
    const row = (Array.isArray(rpcRaw) ? rpcRaw[0] : rpcRaw) as Record<string, unknown> | undefined;
    if (row && typeof row.allowed === 'boolean') {
      const messagesSent = Number.isFinite(Number(row.messages_sent))
        ? Math.max(0, Math.trunc(Number(row.messages_sent)))
        : 0;
      const messageLimit = Number.isFinite(Number(row.message_limit))
        ? Math.max(0, Math.trunc(Number(row.message_limit)))
        : 0;
      const role = row.role === 'admin' ? 'admin' : 'user';
      setMemoryDay(userId, dayKey);
      return {
        allowed: row.allowed,
        messagesSent,
        messageLimit,
        role,
        dayKey,
        usedAtomicRpc: true,
      };
    }
  }

  if (rpcError && !isMissingRpcError(rpcError)) {
    console.warn('consume_message_quota RPC error, falling back:', rpcError.code);
  }

  // Fallback when atomic RPC is not yet deployed: check + optimistic compare-and-swap
  const daily = await ensureDailyMessageQuota(userId, userRecord, {
    skipCookieCheck: true,
  });
  const role: 'admin' | 'user' = userRecord.role === 'admin' ? 'admin' : 'user';
  const rawLimit = Number(userRecord.message_limit);
  const messageLimit = Number.isFinite(rawLimit) ? Math.max(0, Math.trunc(rawLimit)) : 0;

  if (role !== 'admin' && daily.messagesSent >= messageLimit) {
    return {
      allowed: false,
      messagesSent: daily.messagesSent,
      messageLimit,
      role,
      dayKey: daily.dayKey,
      usedAtomicRpc: false,
    };
  }

  const nextSent = daily.messagesSent + 1;
  const updatePayload: Record<string, unknown> = { messages_sent: nextSent };
  if ('quota_reset_date' in userRecord) {
    updatePayload.quota_reset_date = daily.dayKey;
  }

  const { data: updated, error: updateErr } = await supabase
    .from('app_users')
    .update(updatePayload)
    .eq('id', userId)
    .eq('messages_sent', daily.messagesSent)
    .select('messages_sent, message_limit, role')
    .maybeSingle();

  if (updateErr || !updated) {
    return {
      allowed: false,
      messagesSent: daily.messagesSent,
      messageLimit,
      role,
      dayKey: daily.dayKey,
      usedAtomicRpc: false,
      raceConflict: true,
    };
  }

  setMemoryDay(userId, daily.dayKey);
  return {
    allowed: true,
    messagesSent: Number(updated.messages_sent ?? nextSent),
    messageLimit: Number(updated.message_limit ?? messageLimit),
    role: updated.role === 'admin' ? 'admin' : 'user',
    dayKey: daily.dayKey,
    usedAtomicRpc: false,
  };
}

/**
 * Refunds 1 daily message quota unit when an upstream LLM call fails after reservation.
 */
export async function refundDailyMessageQuota(
  userId: string,
  dayKey: string = getQuotaDayKey()
): Promise<void> {
  const { error: rpcError } = await supabase.rpc('refund_message_quota', {
    p_user_id: userId,
    p_today: dayKey,
  });

  if (!rpcError) {
    return;
  }

  if (!isMissingRpcError(rpcError)) {
    console.warn('refund_message_quota RPC error:', rpcError.code);
  }

  const { data: row } = await supabase
    .from('app_users')
    .select('messages_sent')
    .eq('id', userId)
    .maybeSingle();

  const current = Number(row?.messages_sent);
  if (Number.isFinite(current) && current > 0) {
    await supabase
      .from('app_users')
      .update({ messages_sent: current - 1 })
      .eq('id', userId)
      .eq('messages_sent', current);
  }
}

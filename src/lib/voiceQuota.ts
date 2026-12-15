import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getJwtSecretKey } from '@/lib/jwtSecret';
import { supabase } from '@/lib/supabase';
import { VOICE_V1_QUOTA_LIMIT, type VoiceQuota } from '@/lib/personaVoices';
import { getQuotaDayKey } from '@/lib/quotaSchedule';

export { VOICE_V1_QUOTA_LIMIT, type VoiceQuota };
export const VOICE_QUOTA_COOKIE_NAME = 'alterego_v1_quota';
const MAX_MEMORY_ENTRIES = 5_000;

interface VoiceQuotaState {
  used: number;
  limit?: number;
  day: string;
  updatedAt: number;
  resetAt: number;
}

interface VoiceCookieEntry {
  used: number;
  day: string;
  updatedAt: number;
}

const globalForVoiceQuota = globalThis as unknown as {
  __alteregoVoiceV1Usage?: Map<string, VoiceQuotaState>;
};

function getMemoryStore(): Map<string, VoiceQuotaState> {
  if (!globalForVoiceQuota.__alteregoVoiceV1Usage) {
    globalForVoiceQuota.__alteregoVoiceV1Usage = new Map<string, VoiceQuotaState>();
  }
  return globalForVoiceQuota.__alteregoVoiceV1Usage;
}

function setMemoryEntry(userId: string, state: VoiceQuotaState): void {
  const store = getMemoryStore();
  if (!store.has(userId) && store.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) {
      store.delete(oldestKey);
    }
  }
  store.set(userId, state);
}

function isMissingRpcError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42883' ||
    err.code === 'PGRST202' ||
    (typeof err.message === 'string' && err.message.includes('Could not find the function'))
  );
}

export function getVoiceQuotaCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  };
}

async function readCookieEntries(): Promise<Record<string, VoiceCookieEntry>> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(VOICE_QUOTA_COOKIE_NAME)?.value;
    if (!raw) return {};

    const { payload } = await jwtVerify(raw, getJwtSecretKey(), {
      algorithms: ['HS256'],
    });

    const entriesRaw = payload?.entries;
    if (!entriesRaw || typeof entriesRaw !== 'object') {
      return {};
    }

    const sanitized: Record<string, VoiceCookieEntry> = {};
    for (const [k, v] of Object.entries(entriesRaw as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      if (
        typeof entry.used === 'number' &&
        Number.isFinite(entry.used) &&
        entry.used >= 0 &&
        typeof entry.day === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(entry.day) &&
        typeof entry.updatedAt === 'number' &&
        Number.isFinite(entry.updatedAt)
      ) {
        sanitized[k] = {
          used: Math.trunc(entry.used),
          day: entry.day,
          updatedAt: entry.updatedAt,
        };
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

async function signCookieEntries(
  entries: Record<string, VoiceCookieEntry>
): Promise<string> {
  return await new SignJWT({ entries })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('365d')
    .sign(getJwtSecretKey());
}

function parseDbResetAt(userRecord?: Record<string, unknown> | null): number {
  if (!userRecord || !('voice_reset_at' in userRecord)) return 0;
  const raw = userRecord.voice_reset_at;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function getVoiceV1Quota(
  userId: string,
  userRecord?: Record<string, unknown> | null,
  options?: { includeCookie?: boolean }
): Promise<VoiceQuota> {
  const today = getQuotaDayKey();
  const memStore = getMemoryStore();
  const rawMem = memStore.get(userId);
  const memEntry = rawMem && rawMem.day === today ? rawMem : undefined;

  let dbUsed =
    userRecord &&
    typeof userRecord.voice_v1_used === 'number' &&
    Number.isFinite(userRecord.voice_v1_used)
      ? Math.max(0, Math.trunc(userRecord.voice_v1_used))
      : 0;

  if (userRecord && 'voice_v1_used' in userRecord && dbUsed > 0) {
    const dateCol =
      'voice_reset_date' in userRecord
        ? 'voice_reset_date'
        : 'quota_reset_date' in userRecord
          ? 'quota_reset_date'
          : null;

    if (dateCol) {
      const rawDate = userRecord[dateCol];
      const dbDay =
        typeof rawDate === 'string' && rawDate.length >= 10
          ? rawDate.slice(0, 10)
          : null;

      if (dbDay !== today) {
        dbUsed = 0;
        try {
          await supabase
            .from('app_users')
            .update({ voice_v1_used: 0, [dateCol]: today })
            .eq('id', userId);
        } catch {
          // Ignore optional column failure
        }
      }
    }
  }

  const dbLimit =
    userRecord &&
    typeof userRecord.voice_v1_limit === 'number' &&
    Number.isFinite(userRecord.voice_v1_limit) &&
    userRecord.voice_v1_limit >= 0
      ? Math.trunc(userRecord.voice_v1_limit)
      : undefined;

  const limit = dbLimit ?? memEntry?.limit ?? rawMem?.limit ?? VOICE_V1_QUOTA_LIMIT;

  const dbResetAt = parseDbResetAt(userRecord);
  const effectiveResetAt = Math.max(dbResetAt, memEntry?.resetAt ?? 0);

  let validCookieUsed = 0;
  if (options?.includeCookie !== false) {
    const cookieEntries = await readCookieEntries();
    const cookieEntry = cookieEntries[userId];
    if (
      cookieEntry &&
      cookieEntry.day === today &&
      cookieEntry.updatedAt >= effectiveResetAt
    ) {
      validCookieUsed = cookieEntry.used;
    }
  }

  const memUsed = memEntry?.used ?? 0;
  const used = Math.max(memUsed, validCookieUsed, dbUsed);

  setMemoryEntry(userId, {
    used,
    limit,
    day: today,
    updatedAt: memEntry?.updatedAt ?? Date.now(),
    resetAt: memEntry?.resetAt ?? effectiveResetAt,
  });

  return { used, limit };
}

export async function recordVoiceV1Use(
  userId: string,
  current: VoiceQuota,
  userRecord?: Record<string, unknown> | null
): Promise<{ quota: VoiceQuota; cookieValue: string }> {
  const today = getQuotaDayKey();
  const now = Date.now();
  const nextUsed = current.used + 1;
  const memStore = getMemoryStore();
  const existing = memStore.get(userId);
  const limit = existing?.limit ?? current.limit;
  const resetAt = existing && existing.day === today ? existing.resetAt : 0;

  setMemoryEntry(userId, {
    used: nextUsed,
    limit,
    day: today,
    updatedAt: now,
    resetAt,
  });

  const cookieEntries = await readCookieEntries();
  const prevCookie = cookieEntries[userId];
  const prevCookieUsed =
    prevCookie && prevCookie.day === today && prevCookie.updatedAt >= resetAt
      ? prevCookie.used
      : 0;

  cookieEntries[userId] = {
    used: Math.max(prevCookieUsed, nextUsed),
    day: today,
    updatedAt: now,
  };
  const cookieValue = await signCookieEntries(cookieEntries);

  if (userRecord && 'voice_v1_used' in userRecord) {
    const updates: Record<string, unknown> = { voice_v1_used: nextUsed };
    if ('voice_reset_date' in userRecord) {
      updates.voice_reset_date = today;
    } else if ('quota_reset_date' in userRecord) {
      updates.quota_reset_date = today;
    }
    try {
      await supabase.from('app_users').update(updates).eq('id', userId);
    } catch {
      // Optional DB column unavailable; memory + signed cookie store remain active
    }
  }

  return {
    quota: { used: nextUsed, limit },
    cookieValue,
  };
}

export interface ConsumeVoiceQuotaResult {
  allowed: boolean;
  quota: VoiceQuota;
  cookieValue: string;
  usedAtomicRpc: boolean;
}

/**
 * Atomically checks and reserves 1 Voice V1 play before calling an external TTS API.
 */
export async function consumeVoiceV1Quota(
  userId: string,
  userRecord: Record<string, unknown>,
  isAdmin: boolean
): Promise<ConsumeVoiceQuotaResult> {
  const today = getQuotaDayKey();
  const now = Date.now();

  const { data: rpcRaw, error: rpcError } = await supabase.rpc('consume_voice_v1_quota', {
    p_user_id: userId,
    p_today: today,
    p_default_limit: VOICE_V1_QUOTA_LIMIT,
  });

  if (!rpcError && rpcRaw !== null && rpcRaw !== undefined) {
    const row = (Array.isArray(rpcRaw) ? rpcRaw[0] : rpcRaw) as Record<string, unknown> | undefined;
    if (row && typeof row.allowed === 'boolean') {
      const used = Number.isFinite(Number(row.voice_v1_used))
        ? Math.max(0, Math.trunc(Number(row.voice_v1_used)))
        : 0;
      const limit = Number.isFinite(Number(row.voice_v1_limit))
        ? Math.max(0, Math.trunc(Number(row.voice_v1_limit)))
        : VOICE_V1_QUOTA_LIMIT;

      const memStore = getMemoryStore();
      const existing = memStore.get(userId);
      setMemoryEntry(userId, {
        used,
        limit,
        day: today,
        updatedAt: now,
        resetAt: existing && existing.day === today ? existing.resetAt : 0,
      });

      const cookieEntries = await readCookieEntries();
      cookieEntries[userId] = { used, day: today, updatedAt: now };
      const cookieValue = await signCookieEntries(cookieEntries);

      return {
        allowed: row.allowed,
        quota: { used, limit },
        cookieValue,
        usedAtomicRpc: true,
      };
    }
  }

  if (rpcError && !isMissingRpcError(rpcError)) {
    console.warn('consume_voice_v1_quota RPC error, falling back:', rpcError.code);
  }

  // Fallback when atomic RPC is not yet deployed: check + reserve immediately
  const current = await getVoiceV1Quota(userId, userRecord);
  if (!isAdmin && current.used >= current.limit) {
    return {
      allowed: false,
      quota: current,
      cookieValue: '',
      usedAtomicRpc: false,
    };
  }

  if ('voice_v1_used' in userRecord) {
    const nextUsed = current.used + 1;
    const updates: Record<string, unknown> = { voice_v1_used: nextUsed };
    if ('voice_reset_date' in userRecord) {
      updates.voice_reset_date = today;
    } else if ('quota_reset_date' in userRecord) {
      updates.quota_reset_date = today;
    }

    const dbBaseline =
      typeof userRecord.voice_v1_used === 'number' && Number.isFinite(userRecord.voice_v1_used)
        ? Math.max(0, Math.trunc(userRecord.voice_v1_used))
        : 0;
    const expectedDbVal = current.used === 0 ? dbBaseline : current.used;

    const { data: updated } = await supabase
      .from('app_users')
      .update(updates)
      .eq('id', userId)
      .eq('voice_v1_used', expectedDbVal)
      .select('voice_v1_used')
      .maybeSingle();

    if (!isAdmin && !updated) {
      return {
        allowed: false,
        quota: current,
        cookieValue: '',
        usedAtomicRpc: false,
      };
    }
  }

  const memStore = getMemoryStore();
  const existing = memStore.get(userId);
  const nextUsed = current.used + 1;
  const resetAt = existing && existing.day === today ? existing.resetAt : 0;

  setMemoryEntry(userId, {
    used: nextUsed,
    limit: current.limit,
    day: today,
    updatedAt: now,
    resetAt,
  });

  const cookieEntries = await readCookieEntries();
  cookieEntries[userId] = { used: nextUsed, day: today, updatedAt: now };
  const cookieValue = await signCookieEntries(cookieEntries);

  return {
    allowed: true,
    quota: { used: nextUsed, limit: current.limit },
    cookieValue,
    usedAtomicRpc: false,
  };
}

/**
 * Refunds 1 Voice V1 quota unit if upstream synthesis fails after reservation.
 */
export async function refundVoiceV1Quota(
  userId: string,
  userRecord?: Record<string, unknown> | null
): Promise<VoiceQuota> {
  const today = getQuotaDayKey();
  const now = Date.now();
  const memStore = getMemoryStore();
  const existing = memStore.get(userId);
  const nextMemUsed = Math.max(0, (existing?.used ?? 1) - 1);
  const limit = existing?.limit ?? VOICE_V1_QUOTA_LIMIT;

  setMemoryEntry(userId, {
    used: nextMemUsed,
    limit,
    day: today,
    updatedAt: now,
    resetAt: existing && existing.day === today ? existing.resetAt : 0,
  });

  const { data: rpcRaw, error: rpcError } = await supabase.rpc('refund_voice_v1_quota', {
    p_user_id: userId,
    p_today: today,
  });

  if (!rpcError && rpcRaw !== null && rpcRaw !== undefined) {
    const row = (Array.isArray(rpcRaw) ? rpcRaw[0] : rpcRaw) as Record<string, unknown> | undefined;
    if (row) {
      const used = Number.isFinite(Number(row.voice_v1_used))
        ? Math.max(0, Math.trunc(Number(row.voice_v1_used)))
        : nextMemUsed;
      const dbLimit = Number.isFinite(Number(row.voice_v1_limit))
        ? Math.max(0, Math.trunc(Number(row.voice_v1_limit)))
        : limit;
      setMemoryEntry(userId, {
        used,
        limit: dbLimit,
        day: today,
        updatedAt: now,
        resetAt: existing && existing.day === today ? existing.resetAt : 0,
      });
      return { used, limit: dbLimit };
    }
  }

  if (userRecord && 'voice_v1_used' in userRecord) {
    try {
      const { data: row } = await supabase
        .from('app_users')
        .select('voice_v1_used')
        .eq('id', userId)
        .maybeSingle();
      const cur = Number(row?.voice_v1_used);
      if (Number.isFinite(cur) && cur > 0) {
        await supabase
          .from('app_users')
          .update({ voice_v1_used: cur - 1 })
          .eq('id', userId)
          .eq('voice_v1_used', cur);
      }
    } catch {
      // Optional DB column unavailable
    }
  }

  return { used: nextMemUsed, limit };
}

export async function setVoiceV1Quota(
  userId: string,
  patch: { used?: number; limit?: number },
  userRecord?: Record<string, unknown> | null
): Promise<VoiceQuota> {
  const today = getQuotaDayKey();
  const now = Date.now();
  const current = await getVoiceV1Quota(userId, userRecord, { includeCookie: false });

  const nextUsed =
    typeof patch.used === 'number' && Number.isFinite(patch.used)
      ? Math.max(0, Math.trunc(patch.used))
      : current.used;
  const nextLimit =
    typeof patch.limit === 'number' && Number.isFinite(patch.limit)
      ? Math.max(0, Math.trunc(patch.limit))
      : current.limit;

  setMemoryEntry(userId, {
    used: nextUsed,
    limit: nextLimit,
    day: today,
    updatedAt: now,
    resetAt: now,
  });

  if (userRecord) {
    const dbUpdates: Record<string, unknown> = {};
    if ('voice_v1_used' in userRecord && patch.used !== undefined) {
      dbUpdates.voice_v1_used = nextUsed;
    }
    if ('voice_v1_limit' in userRecord && patch.limit !== undefined) {
      dbUpdates.voice_v1_limit = nextLimit;
    }
    if ('voice_reset_at' in userRecord) {
      dbUpdates.voice_reset_at = new Date(now).toISOString();
    }
    if ('voice_reset_date' in userRecord) {
      dbUpdates.voice_reset_date = today;
    }
    if (Object.keys(dbUpdates).length > 0) {
      try {
        await supabase.from('app_users').update(dbUpdates).eq('id', userId);
      } catch {
        // Optional DB columns unavailable; memory store remains authoritative
      }
    }
  }

  try {
    const cookieStore = await cookies();
    const cookieEntries = await readCookieEntries();
    cookieEntries[userId] = {
      used: nextUsed,
      day: today,
      updatedAt: now,
    };
    const signed = await signCookieEntries(cookieEntries);
    cookieStore.set(VOICE_QUOTA_COOKIE_NAME, signed, getVoiceQuotaCookieOptions());
  } catch {
    // Ignore if called in a context where response cookies cannot be mutated
  }

  return { used: nextUsed, limit: nextLimit };
}

export async function resetVoiceV1Quota(
  userId: string,
  userRecord?: Record<string, unknown> | null
): Promise<VoiceQuota> {
  return await setVoiceV1Quota(userId, { used: 0 }, userRecord);
}

export async function resetAllVoiceV1Quotas(
  userRecords: Record<string, unknown>[]
): Promise<void> {
  const today = getQuotaDayKey();
  const now = Date.now();
  const memStore = getMemoryStore();

  let hasVoiceUsedColumn = false;
  let hasVoiceResetAtColumn = false;
  let hasVoiceResetDateColumn = false;

  for (const row of userRecords) {
    const userId = typeof row.id === 'string' ? row.id : '';
    if (!userId) continue;

    if ('voice_v1_used' in row) hasVoiceUsedColumn = true;
    if ('voice_reset_at' in row) hasVoiceResetAtColumn = true;
    if ('voice_reset_date' in row) hasVoiceResetDateColumn = true;

    const existing = memStore.get(userId);
    const dbLimit =
      typeof row.voice_v1_limit === 'number' &&
      Number.isFinite(row.voice_v1_limit) &&
      row.voice_v1_limit >= 0
        ? Math.trunc(row.voice_v1_limit)
        : undefined;
    const limit = dbLimit ?? existing?.limit ?? VOICE_V1_QUOTA_LIMIT;

    setMemoryEntry(userId, {
      used: 0,
      limit,
      day: today,
      updatedAt: now,
      resetAt: now,
    });
  }

  if (hasVoiceUsedColumn) {
    const updates: Record<string, unknown> = { voice_v1_used: 0 };
    if (hasVoiceResetAtColumn) {
      updates.voice_reset_at = new Date(now).toISOString();
    }
    if (hasVoiceResetDateColumn) {
      updates.voice_reset_date = today;
    }
    try {
      await supabase.from('app_users').update(updates).gte('voice_v1_used', 0);
    } catch {
      // Optional DB columns unavailable
    }
  }

  try {
    const cookieStore = await cookies();
    const signed = await signCookieEntries({});
    cookieStore.set(VOICE_QUOTA_COOKIE_NAME, signed, getVoiceQuotaCookieOptions());
  } catch {
    // Ignore if called in a context where response cookies cannot be mutated
  }
}

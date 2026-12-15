import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import { VOICE_V1_QUOTA_LIMIT, type VoiceQuota } from '@/lib/personaVoices';
import { getQuotaDayKey } from '@/lib/quotaSchedule';

export { VOICE_V1_QUOTA_LIMIT, type VoiceQuota };
export const VOICE_QUOTA_COOKIE_NAME = 'alterego_v1_quota';

const secretKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'default_secret';
const jwtKey = new TextEncoder().encode(secretKey);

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

    const { payload } = await jwtVerify(raw, jwtKey, {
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
    .sign(jwtKey);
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

  memStore.set(userId, {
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

  memStore.set(userId, {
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

export async function setVoiceV1Quota(
  userId: string,
  patch: { used?: number; limit?: number },
  userRecord?: Record<string, unknown> | null
): Promise<VoiceQuota> {
  const today = getQuotaDayKey();
  const now = Date.now();
  const current = await getVoiceV1Quota(userId, userRecord, { includeCookie: false });
  const memStore = getMemoryStore();

  const nextUsed =
    typeof patch.used === 'number' && Number.isFinite(patch.used)
      ? Math.max(0, Math.trunc(patch.used))
      : current.used;
  const nextLimit =
    typeof patch.limit === 'number' && Number.isFinite(patch.limit)
      ? Math.max(0, Math.trunc(patch.limit))
      : current.limit;

  memStore.set(userId, {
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

    memStore.set(userId, {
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

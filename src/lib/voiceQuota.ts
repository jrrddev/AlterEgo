import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import { VOICE_V1_QUOTA_LIMIT, type VoiceQuota } from '@/lib/personaVoices';

export { VOICE_V1_QUOTA_LIMIT, type VoiceQuota };
export const VOICE_QUOTA_COOKIE_NAME = 'alterego_v1_quota';

const secretKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'default_secret';
const jwtKey = new TextEncoder().encode(secretKey);

const globalForVoiceQuota = globalThis as unknown as {
  __alteregoVoiceV1Usage?: Map<string, number>;
};

function getMemoryStore(): Map<string, number> {
  if (!globalForVoiceQuota.__alteregoVoiceV1Usage) {
    globalForVoiceQuota.__alteregoVoiceV1Usage = new Map<string, number>();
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

async function readCookieCounts(): Promise<Record<string, number>> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(VOICE_QUOTA_COOKIE_NAME)?.value;
    if (!raw) return {};

    const { payload } = await jwtVerify(raw, jwtKey, {
      algorithms: ['HS256'],
    });
    const countsRaw = payload?.counts;
    if (!countsRaw || typeof countsRaw !== 'object') return {};

    const sanitized: Record<string, number> = {};
    for (const [k, v] of Object.entries(countsRaw as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        sanitized[k] = Math.trunc(v);
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

async function signCookieCounts(counts: Record<string, number>): Promise<string> {
  return await new SignJWT({ counts })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('365d')
    .sign(jwtKey);
}

export async function getVoiceV1Quota(
  userId: string,
  userRecord?: Record<string, unknown> | null
): Promise<VoiceQuota> {
  const memStore = getMemoryStore();
  const memUsed = memStore.get(userId) ?? 0;
  const cookieCounts = await readCookieCounts();
  const cookieUsed = cookieCounts[userId] ?? 0;

  const dbUsed =
    userRecord &&
    typeof userRecord.voice_v1_used === 'number' &&
    Number.isFinite(userRecord.voice_v1_used)
      ? Math.max(0, Math.trunc(userRecord.voice_v1_used))
      : 0;

  const limit =
    userRecord &&
    typeof userRecord.voice_v1_limit === 'number' &&
    Number.isFinite(userRecord.voice_v1_limit) &&
    userRecord.voice_v1_limit >= 0
      ? Math.trunc(userRecord.voice_v1_limit)
      : VOICE_V1_QUOTA_LIMIT;

  const used = Math.max(memUsed, cookieUsed, dbUsed);
  memStore.set(userId, used);

  return { used, limit };
}

export async function recordVoiceV1Use(
  userId: string,
  current: VoiceQuota,
  userRecord?: Record<string, unknown> | null
): Promise<{ quota: VoiceQuota; cookieValue: string }> {
  const nextUsed = current.used + 1;
  const memStore = getMemoryStore();
  memStore.set(userId, nextUsed);

  const cookieCounts = await readCookieCounts();
  cookieCounts[userId] = Math.max(cookieCounts[userId] ?? 0, nextUsed);
  const cookieValue = await signCookieCounts(cookieCounts);

  if (userRecord && 'voice_v1_used' in userRecord) {
    try {
      await supabase
        .from('app_users')
        .update({ voice_v1_used: nextUsed })
        .eq('id', userId);
    } catch {
      // Optional DB column unavailable; memory + signed cookie store remain active
    }
  }

  return {
    quota: { used: nextUsed, limit: current.limit },
    cookieValue,
  };
}

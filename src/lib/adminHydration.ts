import 'server-only';
import { ensureDailyMessageQuota, ensureDailyMessageQuotasBatch } from '@/lib/quotaReset';
import { getVoiceV1Quota } from '@/lib/voiceQuota';

export interface AdminUserRecord {
  id: string;
  username: string;
  role: 'admin' | 'user';
  messages_sent: number;
  message_limit: number;
  voice_v1_used: number;
  voice_v1_limit: number;
  created_at?: string;
}

export function toSafeAdminUserBase(
  row: Record<string, unknown>,
  messagesSent: number,
  voiceUsed: number,
  voiceLimit: number
): AdminUserRecord {
  const rawLimit = Number(row.message_limit);
  return {
    id: String(row.id ?? ''),
    username: String(row.username ?? ''),
    role: row.role === 'admin' ? 'admin' : 'user',
    messages_sent: messagesSent,
    message_limit: Number.isFinite(rawLimit) ? Math.max(0, Math.trunc(rawLimit)) : 0,
    voice_v1_used: voiceUsed,
    voice_v1_limit: voiceLimit,
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

export async function hydrateAdminUser(
  row: Record<string, unknown>
): Promise<AdminUserRecord> {
  const userId = String(row.id ?? '');
  const dailyQuota = await ensureDailyMessageQuota(userId, row, {
    skipCookieCheck: true,
  });
  const voiceQuota = await getVoiceV1Quota(userId, row, {
    includeCookie: false,
  });
  return toSafeAdminUserBase(
    row,
    dailyQuota.messagesSent,
    voiceQuota.used,
    voiceQuota.limit
  );
}

export async function hydrateAdminUsers(
  rows: Record<string, unknown>[]
): Promise<AdminUserRecord[]> {
  const dailyMap = await ensureDailyMessageQuotasBatch(rows);
  return await Promise.all(
    rows.map(async (row) => {
      const userId = String(row.id ?? '');
      const daily = dailyMap.get(userId);
      const rawSent = Number(row.messages_sent);
      const messagesSent =
        daily?.messagesSent ??
        (Number.isFinite(rawSent) ? Math.max(0, Math.trunc(rawSent)) : 0);
      const voiceQuota = await getVoiceV1Quota(userId, row, {
        includeCookie: false,
      });
      return toSafeAdminUserBase(
        row,
        messagesSent,
        voiceQuota.used,
        voiceQuota.limit
      );
    })
  );
}

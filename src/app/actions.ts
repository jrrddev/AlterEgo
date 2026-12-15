'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { setSession, clearSession, getSession } from '@/lib/auth';
import {
  ensureDailyMessageQuota,
  ensureDailyMessageQuotasBatch,
  markMessageQuotaDay,
} from '@/lib/quotaReset';
import { getQuotaDayKey } from '@/lib/quotaSchedule';
import {
  getVoiceV1Quota,
  resetAllVoiceV1Quotas,
  resetVoiceV1Quota,
  setVoiceV1Quota,
  VOICE_V1_QUOTA_LIMIT,
} from '@/lib/voiceQuota';

const MAX_QUOTA_VALUE = 1_000_000;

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

function toSafeAdminUserBase(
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

async function requireAdmin() {
  const session = await getSession();
  if (!session) return null;

  const { data: adminUser, error } = await supabase
    .from('app_users')
    .select('id, username, role')
    .eq('id', session.userId)
    .single();

  if (error || !adminUser || adminUser.role !== 'admin') {
    return null;
  }

  return { session, adminUser };
}

function isValidQuota(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_QUOTA_VALUE;
}

export async function login(formData: FormData) {
  const username = formData.get('username') as string;
  const password = formData.get('password') as string;

  if (!username || !password) {
    return { error: 'Username and password are required' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .select('*')
    .eq('username', username)
    .single();

  if (error || !data || data.password !== password) {
    return { error: 'Invalid username or password' };
  }

  await setSession({
    userId: data.id,
    username: data.username,
    role: data.role,
    messageLimit: data.message_limit,
  });

  return { success: true, role: data.role };
}

export async function logout() {
  await clearSession();
  redirect('/login');
}

export async function updateVoicePreference(isMuted: boolean) {
  const session = await getSession();
  if (!session) {
    return { error: 'Unauthorized' };
  }

  if (typeof isMuted !== 'boolean') {
    return { error: 'Invalid voice preference.' };
  }

  const { error } = await supabase
    .from('app_users')
    .update({ voice_muted: isMuted })
    .eq('id', session.userId);

  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204') {
      return { success: true, persisted: 'local' as const };
    }
    return { error: error.message };
  }

  revalidatePath('/chat');
  return { success: true, persisted: 'account' as const };
}

export async function updateOwnProfile(usernameInput: string) {
  const session = await getSession();
  if (!session) {
    return { error: 'Unauthorized' };
  }

  const username = typeof usernameInput === 'string' ? usernameInput.trim() : '';
  if (!username || username.length > 64) {
    return { error: 'Username must be between 1 and 64 characters.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .update({ username })
    .eq('id', session.userId)
    .select('id, username, role, message_limit')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    return { error: error?.message || 'Failed to update username.' };
  }

  await setSession({
    userId: data.id,
    username: data.username,
    role: data.role,
    messageLimit: data.message_limit,
  });

  revalidatePath('/chat');
  revalidatePath('/admin');
  return { success: true as const, username: data.username as string };
}

export async function updateOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await getSession();
  if (!session) {
    return { error: 'Unauthorized' };
  }

  const currentPassword =
    typeof input?.currentPassword === 'string' ? input.currentPassword : '';
  const newPassword =
    typeof input?.newPassword === 'string' ? input.newPassword : '';

  if (!currentPassword) {
    return { error: 'Current password is required.' };
  }

  if (newPassword.trim().length < 4 || newPassword.length > 128) {
    return { error: 'New password must be between 4 and 128 characters.' };
  }

  const { data: user, error: fetchError } = await supabase
    .from('app_users')
    .select('password')
    .eq('id', session.userId)
    .single();

  if (fetchError || !user) {
    return { error: 'Failed to verify account credentials.' };
  }

  if (user.password !== currentPassword) {
    return { error: 'Current password is incorrect.' };
  }

  if (newPassword === currentPassword) {
    return { error: 'New password must be different from your current password.' };
  }

  const { error } = await supabase
    .from('app_users')
    .update({ password: newPassword })
    .eq('id', session.userId);

  if (error) {
    return { error: error.message || 'Failed to update password.' };
  }

  return { success: true as const };
}

export async function clearAllOwnChatHistory() {
  const session = await getSession();
  if (!session) {
    return { error: 'Unauthorized' };
  }

  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', session.userId);

  if (error) {
    return { error: error.message || 'Failed to clear chat history.' };
  }

  revalidatePath('/chat');
  return { success: true as const };
}

export async function adminCreateUser(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const limit = Number.parseInt(String(formData.get('limit') ?? ''), 10);
  const voiceLimitRaw = formData.get('voiceLimit');
  const voiceLimit =
    voiceLimitRaw === null || String(voiceLimitRaw).trim() === ''
      ? VOICE_V1_QUOTA_LIMIT
      : Number.parseInt(String(voiceLimitRaw), 10);
  const roleRaw = String(formData.get('role') ?? 'user');
  const role = roleRaw === 'admin' ? 'admin' : 'user';

  if (
    !username ||
    username.length > 64 ||
    password.trim().length === 0 ||
    !isValidQuota(limit) ||
    !isValidQuota(voiceLimit) ||
    (roleRaw !== 'admin' && roleRaw !== 'user')
  ) {
    return { error: 'Please provide a valid username, password, role, and quota.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .insert([{ username, password, role, message_limit: limit }])
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    return { error: error?.message || 'Failed to create user.' };
  }

  const createdRow = data as Record<string, unknown>;
  const createdId = String(createdRow.id ?? '');
  const today = getQuotaDayKey();
  markMessageQuotaDay(createdId, today);
  if ('quota_reset_date' in createdRow) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .eq('id', createdId);
  }
  await setVoiceV1Quota(createdId, { used: 0, limit: voiceLimit }, createdRow);

  revalidatePath('/admin');
  return { success: true, user: await hydrateAdminUser(createdRow) };
}

export async function adminResetUserQuota(userId: string) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return { error: 'Invalid user ID.' };
  }

  const today = getQuotaDayKey();
  const { data, error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message || 'Failed to reset user quota.' };
  }

  const updatedRow = data as Record<string, unknown>;
  if ('quota_reset_date' in updatedRow) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .eq('id', userId);
  }
  markMessageQuotaDay(userId, today);

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: await hydrateAdminUser(updatedRow) };
}

export async function adminResetUserVoiceQuota(userId: string) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return { error: 'Invalid user ID.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) {
    return { error: error?.message || 'User not found.' };
  }

  const userRow = data as Record<string, unknown>;
  await resetVoiceV1Quota(userId, userRow);

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: await hydrateAdminUser(userRow) };
}

export async function adminUpdateUserQuota(userId: string, messageLimit: number) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0 || !isValidQuota(messageLimit)) {
    return { error: `Max quota must be a whole number between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.` };
  }

  const { data, error } = await supabase
    .from('app_users')
    .update({ message_limit: messageLimit })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message || 'Failed to update max quota.' };
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: await hydrateAdminUser(data as Record<string, unknown>) };
}

export interface AdminUpdateUserSettingsInput {
  userId: string;
  username: string;
  role: 'admin' | 'user';
  messageLimit: number;
  messagesSent: number;
  voiceUsed?: number;
  voiceLimit?: number;
  newPassword?: string;
}

export async function adminUpdateUserSettings(input: AdminUpdateUserSettingsInput) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const userId = typeof input.userId === 'string' ? input.userId.trim() : '';
  const username = typeof input.username === 'string' ? input.username.trim() : '';

  if (!userId) {
    return { error: 'Invalid user ID.' };
  }

  if (!username || username.length > 64) {
    return { error: 'Username must be between 1 and 64 characters.' };
  }

  if (input.role !== 'admin' && input.role !== 'user') {
    return { error: 'Invalid role selected.' };
  }

  if (
    !isValidQuota(input.messageLimit) ||
    !isValidQuota(input.messagesSent) ||
    (input.voiceUsed !== undefined && !isValidQuota(input.voiceUsed)) ||
    (input.voiceLimit !== undefined && !isValidQuota(input.voiceLimit))
  ) {
    return { error: `Quota values must be whole numbers between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.` };
  }

  if (userId === auth.session.userId && input.role !== 'admin') {
    return { error: 'You cannot remove your own admin role.' };
  }

  const updates: {
    username: string;
    role: 'admin' | 'user';
    message_limit: number;
    messages_sent: number;
    password?: string;
  } = {
    username,
    role: input.role,
    message_limit: input.messageLimit,
    messages_sent: input.messagesSent,
  };

  if (typeof input.newPassword === 'string' && input.newPassword.trim().length > 0) {
    updates.password = input.newPassword;
  }

  const { data, error } = await supabase
    .from('app_users')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    return { error: error?.message || 'Failed to update user settings.' };
  }

  const updatedRow = data as Record<string, unknown>;
  const today = getQuotaDayKey();
  markMessageQuotaDay(userId, today);
  if ('quota_reset_date' in updatedRow) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .eq('id', userId);
  }

  if (input.voiceUsed !== undefined || input.voiceLimit !== undefined) {
    await setVoiceV1Quota(
      userId,
      { used: input.voiceUsed, limit: input.voiceLimit },
      updatedRow
    );
  }

  if (userId === auth.session.userId) {
    await setSession({
      userId: data.id,
      username: data.username,
      role: data.role,
      messageLimit: data.message_limit,
    });
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: await hydrateAdminUser(updatedRow) };
}

export async function adminResetAllMessageQuotas() {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const today = getQuotaDayKey();
  const { data: updatedRows, error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .gte('messages_sent', 0)
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !updatedRows) {
    return { error: error?.message || 'Failed to reset all message quotas.' };
  }

  const rows = updatedRows as Record<string, unknown>[];
  if (rows.some((r) => 'quota_reset_date' in r)) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .gte('messages_sent', 0);
  }
  for (const row of rows) {
    if (typeof row.id === 'string') {
      markMessageQuotaDay(row.id, today);
    }
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, users: await hydrateAdminUsers(rows) };
}

export async function adminResetAllVoiceQuotas() {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) {
    return { error: error?.message || 'Failed to load users for voice reset.' };
  }

  const rows = data as Record<string, unknown>[];
  await resetAllVoiceV1Quotas(rows);

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, users: await hydrateAdminUsers(rows) };
}

export async function adminResetAllQuotas() {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const today = getQuotaDayKey();
  const { data: updatedRows, error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .gte('messages_sent', 0)
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !updatedRows) {
    return { error: error?.message || 'Failed to reset all quotas.' };
  }

  const rows = updatedRows as Record<string, unknown>[];
  if (rows.some((r) => 'quota_reset_date' in r)) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .gte('messages_sent', 0);
  }
  for (const row of rows) {
    if (typeof row.id === 'string') {
      markMessageQuotaDay(row.id, today);
    }
  }

  await resetAllVoiceV1Quotas(rows);

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, users: await hydrateAdminUsers(rows) };
}

export async function adminClearUserHistory(userId: string) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return { error: 'Invalid user ID.' };
  }

  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', userId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true };
}

export async function adminDeleteUser(userId: string) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return { error: 'Invalid user ID.' };
  }

  if (userId === auth.session.userId) {
    return { error: 'You cannot delete your own account.' };
  }

  const { data: targetUser, error: fetchError } = await supabase
    .from('app_users')
    .select('id, role')
    .eq('id', userId)
    .single();

  if (fetchError || !targetUser) {
    return { error: 'User not found.' };
  }

  if (targetUser.role === 'admin') {
    return { error: "Change this user's role to standard user before deleting." };
  }

  const { error: historyError } = await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', userId);

  if (historyError) {
    return { error: historyError.message };
  }

  const { error } = await supabase
    .from('app_users')
    .delete()
    .eq('id', userId)
    .neq('role', 'admin');

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin');
  return { success: true };
}

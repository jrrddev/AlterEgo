'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { setSession, clearSession, getVerifiedUser } from '@/lib/auth';
import {
  hydrateAdminUser,
  hydrateAdminUsers,
  type AdminUserRecord,
} from '@/lib/adminHydration';
import { recordAuditLog } from '@/lib/auditLog';
import {
  hashPassword,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from '@/lib/password';
import { markMessageQuotaDay } from '@/lib/quotaReset';
import { getQuotaDayKey } from '@/lib/quotaSchedule';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rateLimit';
import {
  getSafeUserSelectColumns,
  isMissingColumnError,
  LEGACY_SAFE_USER_COLUMNS,
  selectAllSafeUsers,
  selectSafeUserById,
  selectUserForLogin,
} from '@/lib/userQueries';
import {
  resetAllVoiceV1Quotas,
  resetVoiceV1Quota,
  setVoiceV1Quota,
  VOICE_V1_QUOTA_LIMIT,
} from '@/lib/voiceQuota';

export type { AdminUserRecord };

const MAX_QUOTA_VALUE = 1_000_000;

async function requireVerifiedUser() {
  return await getVerifiedUser();
}

async function requireAdmin() {
  const verified = await getVerifiedUser();
  if (!verified || verified.user.role !== 'admin') {
    return null;
  }

  return {
    session: verified.session,
    adminUser: verified.user,
  };
}

function isValidQuota(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_QUOTA_VALUE;
}

function isValidPassword(password: string): boolean {
  return (
    password.trim().length >= MIN_PASSWORD_LENGTH &&
    password.length <= MAX_PASSWORD_LENGTH
  );
}

export async function login(formData: FormData) {
  const usernameRaw = formData.get('username');
  const passwordRaw = formData.get('password');

  if (typeof usernameRaw !== 'string' || typeof passwordRaw !== 'string') {
    return { error: 'Username and password are required' };
  }

  const username = usernameRaw.trim();
  const password = passwordRaw;

  if (!username || !password) {
    return { error: 'Username and password are required' };
  }

  const reqHeaders = await headers();
  const clientIp = getClientIpFromHeaders(reqHeaders);
  const ipLimit = checkRateLimit(`login:ip:${clientIp}`, 15, 15 * 60 * 1000);
  const userLimit = checkRateLimit(
    `login:user:${username.toLowerCase()}`,
    8,
    15 * 60 * 1000
  );

  if (!ipLimit.allowed || !userLimit.allowed) {
    await recordAuditLog({
      actorId: null,
      action: 'login_rate_limited',
      metadata: { username, ip: clientIp },
    });
    return { error: 'Too many login attempts. Please try again later.' };
  }

  const { data, error } = await selectUserForLogin(username);
  const storedPassword = typeof data?.password === 'string' ? data.password : '';

  if (error || !data || !storedPassword) {
    await recordAuditLog({
      actorId: null,
      action: 'login_failed',
      metadata: { username, ip: clientIp },
    });
    return { error: 'Invalid username or password' };
  }

  const { valid, needsRehash } = await verifyPassword(password, storedPassword);
  if (!valid) {
    await recordAuditLog({
      actorId: String(data.id ?? '') || null,
      action: 'login_failed',
      metadata: { username, ip: clientIp },
    });
    return { error: 'Invalid username or password' };
  }

  const userId = String(data.id ?? '');
  if (needsRehash && userId) {
    try {
      const upgradedHash = await hashPassword(password);
      await supabase
        .from('app_users')
        .update({ password: upgradedHash })
        .eq('id', userId);
    } catch (err) {
      console.error('Failed to upgrade legacy password hash:', err);
    }
  }

  const role: 'admin' | 'user' = data.role === 'admin' ? 'admin' : 'user';
  const sessionVersion =
    typeof data.session_version === 'number' ? data.session_version : 1;

  await setSession({
    userId,
    username: String(data.username ?? username),
    role,
    messageLimit: Number(data.message_limit ?? 0),
    sessionVersion,
  });

  await recordAuditLog({
    actorId: userId || null,
    action: 'login_success',
    targetUserId: userId || null,
    metadata: { ip: clientIp },
  });

  return { success: true, role };
}

export async function logout() {
  await clearSession();
  redirect('/login');
}

export async function updateVoicePreference(isMuted: boolean) {
  const verified = await requireVerifiedUser();
  if (!verified) {
    return { error: 'Unauthorized' };
  }

  if (typeof isMuted !== 'boolean') {
    return { error: 'Invalid voice preference.' };
  }

  const { error } = await supabase
    .from('app_users')
    .update({ voice_muted: isMuted })
    .eq('id', verified.session.userId);

  if (error) {
    if (isMissingColumnError(error)) {
      return { success: true, persisted: 'local' as const };
    }
    console.error('Failed to update voice preference:', error);
    return { error: 'Failed to update voice preference.' };
  }

  revalidatePath('/chat');
  return { success: true, persisted: 'account' as const };
}

export async function updateOwnProfile(usernameInput: string) {
  const verified = await requireVerifiedUser();
  if (!verified) {
    return { error: 'Unauthorized' };
  }

  const username = typeof usernameInput === 'string' ? usernameInput.trim() : '';
  if (!username || username.length > 64) {
    return { error: 'Username must be between 1 and 64 characters.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .update({ username })
    .eq('id', verified.session.userId)
    .select(getSafeUserSelectColumns())
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    console.error('Failed to update profile:', error);
    return { error: 'Failed to update username.' };
  }

  const updated = data as unknown as Record<string, unknown>;
  await setSession({
    userId: String(updated.id ?? verified.session.userId),
    username: String(updated.username ?? username),
    role: updated.role === 'admin' ? 'admin' : 'user',
    messageLimit: Number(updated.message_limit ?? 0),
    sessionVersion:
      typeof updated.session_version === 'number'
        ? updated.session_version
        : verified.session.sessionVersion ?? 1,
  });

  revalidatePath('/chat');
  revalidatePath('/admin');
  return { success: true as const, username: String(updated.username ?? username) };
}

export async function updateOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const verified = await requireVerifiedUser();
  if (!verified) {
    return { error: 'Unauthorized' };
  }

  const rl = checkRateLimit(`pwchange:${verified.session.userId}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return { error: 'Too many password change attempts. Please try again later.' };
  }

  const currentPassword =
    typeof input?.currentPassword === 'string' ? input.currentPassword : '';
  const newPassword =
    typeof input?.newPassword === 'string' ? input.newPassword : '';

  if (!currentPassword) {
    return { error: 'Current password is required.' };
  }

  if (!isValidPassword(newPassword)) {
    return {
      error: `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }

  const { data: user, error: fetchError } = await supabase
    .from('app_users')
    .select('password')
    .eq('id', verified.session.userId)
    .single();

  if (fetchError || !user || typeof user.password !== 'string') {
    return { error: 'Failed to verify account credentials.' };
  }

  const { valid } = await verifyPassword(currentPassword, user.password);
  if (!valid) {
    await recordAuditLog({
      actorId: verified.session.userId,
      action: 'password_change_failed',
      targetUserId: verified.session.userId,
    });
    return { error: 'Current password is incorrect.' };
  }

  if (newPassword === currentPassword) {
    return { error: 'New password must be different from your current password.' };
  }

  const hashedNewPassword = await hashPassword(newPassword);
  const currentVersion =
    typeof verified.user.session_version === 'number'
      ? verified.user.session_version
      : null;
  const nextVersion = currentVersion !== null ? currentVersion + 1 : undefined;

  const updates: Record<string, unknown> = { password: hashedNewPassword };
  if (nextVersion !== undefined) {
    updates.session_version = nextVersion;
  }

  const { error } = await supabase
    .from('app_users')
    .update(updates)
    .eq('id', verified.session.userId);

  if (error) {
    console.error('Failed to update password:', error);
    return { error: 'Failed to update password.' };
  }

  if (nextVersion !== undefined) {
    await setSession({
      userId: verified.session.userId,
      username: String(verified.user.username ?? verified.session.username),
      role: verified.user.role === 'admin' ? 'admin' : 'user',
      messageLimit: Number(verified.user.message_limit ?? verified.session.messageLimit),
      sessionVersion: nextVersion,
    });
  }

  await recordAuditLog({
    actorId: verified.session.userId,
    action: 'password_changed',
    targetUserId: verified.session.userId,
  });

  return { success: true as const };
}

export async function clearAllOwnChatHistory() {
  const verified = await requireVerifiedUser();
  if (!verified) {
    return { error: 'Unauthorized' };
  }

  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', verified.session.userId);

  if (error) {
    console.error('Failed to clear chat history:', error);
    return { error: 'Failed to clear chat history.' };
  }

  revalidatePath('/chat');
  return { success: true as const };
}

export async function adminCreateUser(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const usernameRaw = formData.get('username');
  const passwordRaw = formData.get('password');
  const limitRaw = formData.get('limit');
  const voiceLimitRaw = formData.get('voiceLimit');
  const roleRaw = formData.get('role');

  const username = typeof usernameRaw === 'string' ? usernameRaw.trim() : '';
  const password = typeof passwordRaw === 'string' ? passwordRaw : '';
  const limit = Number.parseInt(typeof limitRaw === 'string' ? limitRaw : '', 10);
  const voiceLimit =
    voiceLimitRaw === null ||
    (typeof voiceLimitRaw === 'string' && voiceLimitRaw.trim() === '')
      ? VOICE_V1_QUOTA_LIMIT
      : Number.parseInt(typeof voiceLimitRaw === 'string' ? voiceLimitRaw : '', 10);
  const roleStr = typeof roleRaw === 'string' ? roleRaw : 'user';
  const role = roleStr === 'admin' ? 'admin' : 'user';

  if (
    !username ||
    username.length > 64 ||
    !isValidPassword(password) ||
    !isValidQuota(limit) ||
    !isValidQuota(voiceLimit) ||
    (roleStr !== 'admin' && roleStr !== 'user')
  ) {
    return {
      error: `Please provide a valid username, password (${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters), role, and quota.`,
    };
  }

  const hashedPassword = await hashPassword(password);

  let { data, error } = await supabase
    .from('app_users')
    .insert([{ username, password: hashedPassword, role, message_limit: limit }])
    .select(getSafeUserSelectColumns())
    .single();

  if (error && isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from('app_users')
      .insert([{ username, password: hashedPassword, role, message_limit: limit }])
      .select(LEGACY_SAFE_USER_COLUMNS)
      .single());
  }

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    console.error('Failed to create user:', error);
    return { error: 'Failed to create user.' };
  }

  const createdRow = data as unknown as Record<string, unknown>;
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

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_create_user',
    targetUserId: createdId,
    metadata: { username, role, limit, voiceLimit },
  });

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
  const { error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .eq('id', userId);

  if (error) {
    console.error('Failed to reset user quota:', error);
    return { error: 'Failed to reset user quota.' };
  }

  const updatedRow = await selectSafeUserById(userId);
  if (!updatedRow) {
    return { error: 'User not found.' };
  }

  if ('quota_reset_date' in updatedRow) {
    await supabase
      .from('app_users')
      .update({ quota_reset_date: today })
      .eq('id', userId);
  }
  markMessageQuotaDay(userId, today);

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_reset_message_quota',
    targetUserId: userId,
  });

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

  const userRow = await selectSafeUserById(userId);
  if (!userRow) {
    return { error: 'User not found.' };
  }

  await resetVoiceV1Quota(userId, userRow);

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_reset_voice_quota',
    targetUserId: userId,
  });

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
    return {
      error: `Max quota must be a whole number between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.`,
    };
  }

  const { error } = await supabase
    .from('app_users')
    .update({ message_limit: messageLimit })
    .eq('id', userId);

  if (error) {
    console.error('Failed to update max quota:', error);
    return { error: 'Failed to update max quota.' };
  }

  const updatedRow = await selectSafeUserById(userId);
  if (!updatedRow) {
    return { error: 'User not found.' };
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_update_message_quota',
    targetUserId: userId,
    metadata: { messageLimit },
  });

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: await hydrateAdminUser(updatedRow) };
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

  const userId = typeof input?.userId === 'string' ? input.userId.trim() : '';
  const username = typeof input?.username === 'string' ? input.username.trim() : '';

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
    return {
      error: `Quota values must be whole numbers between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.`,
    };
  }

  if (userId === auth.session.userId && input.role !== 'admin') {
    return { error: 'You cannot remove your own admin role.' };
  }

  const existingRow = await selectSafeUserById(userId);
  if (!existingRow) {
    return { error: 'User not found.' };
  }

  const updates: Record<string, unknown> = {
    username,
    role: input.role,
    message_limit: input.messageLimit,
    messages_sent: input.messagesSent,
  };

  let passwordChanged = false;
  if (typeof input.newPassword === 'string' && input.newPassword.trim().length > 0) {
    if (!isValidPassword(input.newPassword)) {
      return {
        error: `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      };
    }
    updates.password = await hashPassword(input.newPassword);
    passwordChanged = true;
  }

  const roleChanged = existingRow.role !== input.role;
  let nextVersion: number | undefined;
  if ((passwordChanged || roleChanged) && 'session_version' in existingRow) {
    const currentVersion =
      typeof existingRow.session_version === 'number'
        ? existingRow.session_version
        : 1;
    nextVersion = currentVersion + 1;
    updates.session_version = nextVersion;
  }

  const { error } = await supabase
    .from('app_users')
    .update(updates)
    .eq('id', userId);

  if (error) {
    if (error.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    console.error('Failed to update user settings:', error);
    return { error: 'Failed to update user settings.' };
  }

  const updatedRow = await selectSafeUserById(userId);
  if (!updatedRow) {
    return { error: 'Failed to reload updated user.' };
  }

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
      userId: String(updatedRow.id ?? userId),
      username: String(updatedRow.username ?? username),
      role: updatedRow.role === 'admin' ? 'admin' : 'user',
      messageLimit: Number(updatedRow.message_limit ?? input.messageLimit),
      sessionVersion:
        nextVersion ??
        (typeof updatedRow.session_version === 'number'
          ? updatedRow.session_version
          : auth.session.sessionVersion ?? 1),
    });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_update_user_settings',
    targetUserId: userId,
    metadata: {
      username,
      role: input.role,
      messageLimit: input.messageLimit,
      messagesSent: input.messagesSent,
      passwordChanged,
      roleChanged,
    },
  });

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
  const { error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .gte('messages_sent', 0);

  if (error) {
    console.error('Failed to reset all message quotas:', error);
    return { error: 'Failed to reset all message quotas.' };
  }

  const { data: rows, error: fetchError } = await selectAllSafeUsers();
  if (fetchError) {
    console.error('Failed to load users after quota reset:', fetchError);
    return { error: 'Failed to load updated users.' };
  }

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

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_reset_all_message_quotas',
  });

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, users: await hydrateAdminUsers(rows) };
}

export async function adminResetAllVoiceQuotas() {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  const { data: rows, error } = await selectAllSafeUsers();
  if (error) {
    console.error('Failed to load users for voice reset:', error);
    return { error: 'Failed to load users for voice reset.' };
  }

  await resetAllVoiceV1Quotas(rows);

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_reset_all_voice_quotas',
  });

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
  const { error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .gte('messages_sent', 0);

  if (error) {
    console.error('Failed to reset all quotas:', error);
    return { error: 'Failed to reset all quotas.' };
  }

  const { data: rows, error: fetchError } = await selectAllSafeUsers();
  if (fetchError) {
    console.error('Failed to load users after full quota reset:', fetchError);
    return { error: 'Failed to load updated users.' };
  }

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

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_reset_all_quotas',
  });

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
    console.error('Failed to clear user chat history:', error);
    return { error: 'Failed to clear user chat history.' };
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_clear_user_history',
    targetUserId: userId,
  });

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
    console.error('Failed to delete user history:', historyError);
    return { error: 'Failed to delete user chat history.' };
  }

  const { error } = await supabase
    .from('app_users')
    .delete()
    .eq('id', userId)
    .neq('role', 'admin');

  if (error) {
    console.error('Failed to delete user:', error);
    return { error: 'Failed to delete user.' };
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'admin_delete_user',
    targetUserId: userId,
  });

  revalidatePath('/admin');
  return { success: true };
}

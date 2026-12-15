'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { setSession, clearSession, getSession } from '@/lib/auth';

const ADMIN_USER_SELECT = 'id, username, role, messages_sent, message_limit, created_at';
const MAX_QUOTA_VALUE = 1_000_000;

export interface AdminUserRecord {
  id: string;
  username: string;
  role: 'admin' | 'user';
  messages_sent: number;
  message_limit: number;
  created_at?: string;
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
  const roleRaw = String(formData.get('role') ?? 'user');
  const role = roleRaw === 'admin' ? 'admin' : 'user';

  if (
    !username ||
    username.length > 64 ||
    password.trim().length === 0 ||
    !isValidQuota(limit) ||
    (roleRaw !== 'admin' && roleRaw !== 'user')
  ) {
    return { error: 'Please provide a valid username, password, role, and quota.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .insert([{ username, password, role, message_limit: limit }])
    .select(ADMIN_USER_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    return { error: error.message };
  }

  revalidatePath('/admin');
  return { success: true, user: data as AdminUserRecord };
}

export async function adminResetUserQuota(userId: string) {
  const auth = await requireAdmin();
  if (!auth) {
    return { error: 'Unauthorized' };
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return { error: 'Invalid user ID.' };
  }

  const { data, error } = await supabase
    .from('app_users')
    .update({ messages_sent: 0 })
    .eq('id', userId)
    .select(ADMIN_USER_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message || 'Failed to reset user quota.' };
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: data as AdminUserRecord };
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
    .select(ADMIN_USER_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message || 'Failed to update max quota.' };
  }

  revalidatePath('/admin');
  revalidatePath('/chat');
  return { success: true, user: data as AdminUserRecord };
}

export interface AdminUpdateUserSettingsInput {
  userId: string;
  username: string;
  role: 'admin' | 'user';
  messageLimit: number;
  messagesSent: number;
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

  if (!isValidQuota(input.messageLimit) || !isValidQuota(input.messagesSent)) {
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
    .select(ADMIN_USER_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { error: 'That username is already taken.' };
    }
    return { error: error?.message || 'Failed to update user settings.' };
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
  return { success: true, user: data as AdminUserRecord };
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

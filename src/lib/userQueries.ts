import 'server-only';
import { supabase } from '@/lib/supabase';

export const EXTENDED_SAFE_USER_COLUMNS =
  'id, username, role, messages_sent, message_limit, created_at, voice_muted, quota_reset_date, voice_v1_used, voice_v1_limit, voice_reset_date, voice_reset_at, session_version';

export const LEGACY_SAFE_USER_COLUMNS =
  'id, username, role, messages_sent, message_limit, created_at';

const EXTENDED_LOGIN_USER_COLUMNS =
  'id, username, password, role, message_limit, session_version';

const LEGACY_LOGIN_USER_COLUMNS =
  'id, username, password, role, message_limit';

let extendedColumnsAvailable: boolean | null = null;

export interface SafeQueryError {
  message: string;
  code?: string;
}

export function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return err.code === '42703' || err.code === 'PGRST204';
}

export function getSafeUserSelectColumns(): string {
  return extendedColumnsAvailable === false
    ? LEGACY_SAFE_USER_COLUMNS
    : EXTENDED_SAFE_USER_COLUMNS;
}

export async function selectSafeUserById(
  userId: string
): Promise<Record<string, unknown> | null> {
  if (extendedColumnsAvailable !== false) {
    const { data, error } = await supabase
      .from('app_users')
      .select(EXTENDED_SAFE_USER_COLUMNS)
      .eq('id', userId)
      .single();

    if (!error && data) {
      extendedColumnsAvailable = true;
      return data as unknown as Record<string, unknown>;
    }

    if (!isMissingColumnError(error)) {
      return null;
    }

    extendedColumnsAvailable = false;
  }

  const { data: legacyData, error: legacyError } = await supabase
    .from('app_users')
    .select(LEGACY_SAFE_USER_COLUMNS)
    .eq('id', userId)
    .single();

  if (legacyError || !legacyData) {
    return null;
  }

  return legacyData as unknown as Record<string, unknown>;
}

export async function selectAllSafeUsers(): Promise<{
  data: Record<string, unknown>[];
  error: SafeQueryError | null;
}> {
  if (extendedColumnsAvailable !== false) {
    const { data, error } = await supabase
      .from('app_users')
      .select(EXTENDED_SAFE_USER_COLUMNS)
      .order('created_at', { ascending: false });

    if (!error) {
      extendedColumnsAvailable = true;
      return {
        data: (data || []) as unknown as Record<string, unknown>[],
        error: null,
      };
    }

    if (!isMissingColumnError(error)) {
      return {
        data: [],
        error: { message: error.message, code: error.code },
      };
    }

    extendedColumnsAvailable = false;
  }

  const { data: legacyData, error: legacyError } = await supabase
    .from('app_users')
    .select(LEGACY_SAFE_USER_COLUMNS)
    .order('created_at', { ascending: false });

  if (legacyError) {
    return {
      data: [],
      error: { message: legacyError.message, code: legacyError.code },
    };
  }

  return {
    data: (legacyData || []) as unknown as Record<string, unknown>[],
    error: null,
  };
}

export async function selectUserForLogin(username: string): Promise<{
  data: Record<string, unknown> | null;
  error: SafeQueryError | null;
}> {
  if (extendedColumnsAvailable !== false) {
    const { data, error } = await supabase
      .from('app_users')
      .select(EXTENDED_LOGIN_USER_COLUMNS)
      .eq('username', username)
      .single();

    if (!error && data) {
      extendedColumnsAvailable = true;
      return {
        data: data as unknown as Record<string, unknown>,
        error: null,
      };
    }

    if (!isMissingColumnError(error)) {
      return {
        data: null,
        error: error ? { message: error.message, code: error.code } : null,
      };
    }

    extendedColumnsAvailable = false;
  }

  const { data: legacyData, error: legacyError } = await supabase
    .from('app_users')
    .select(LEGACY_LOGIN_USER_COLUMNS)
    .eq('username', username)
    .single();

  if (legacyError || !legacyData) {
    return {
      data: null,
      error: legacyError
        ? { message: legacyError.message, code: legacyError.code }
        : null,
    };
  }

  return {
    data: legacyData as unknown as Record<string, unknown>,
    error: null,
  };
}

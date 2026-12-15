import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let warnedAnonFallback = false;

/**
 * Returns the server-side Supabase admin client, initialized lazily so Next.js
 * build-time module evaluation does not fail when runtime secrets are absent.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isProductionRuntime =
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build';

  if (!serviceRoleKey && isProductionRuntime) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY must be set in production.');
  }

  const resolvedUrl = supabaseUrl || 'https://placeholder.supabase.co';
  let resolvedKey = serviceRoleKey;

  if (!resolvedKey) {
    resolvedKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim() || 'placeholder';
    if (!warnedAnonFallback && process.env.NEXT_PHASE !== 'phase-production-build') {
      warnedAnonFallback = true;
      console.warn(
        '[SECURITY] SUPABASE_SERVICE_ROLE_KEY is not set; using anon key in development only. Set SUPABASE_SERVICE_ROLE_KEY and apply the RLS migration before production.'
      );
    }
  }

  cachedClient = createClient(resolvedUrl, resolvedKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedClient;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    const client = getSupabaseAdmin();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

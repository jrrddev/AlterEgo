import 'server-only';
import { supabase } from '@/lib/supabase';

export interface AuditLogEntry {
  actorId: string | null;
  action: string;
  targetUserId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Emits a structured security audit log entry and persists it best-effort to `audit_logs`.
 */
export async function recordAuditLog(entry: AuditLogEntry): Promise<void> {
  const payload = {
    actor_id: entry.actorId,
    action: entry.action,
    target_user_id: entry.targetUserId ?? null,
    metadata: entry.metadata ?? {},
  };

  console.info('[AUDIT]', JSON.stringify({ ...payload, ts: new Date().toISOString() }));

  try {
    await supabase.from('audit_logs').insert([payload]);
  } catch {
    // Ignore if audit_logs table is not yet provisioned
  }
}

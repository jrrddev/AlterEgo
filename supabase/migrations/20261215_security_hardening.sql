-- AlterEgo Security Hardening Migration
-- Safe to run repeatedly in the Supabase SQL Editor.

-- 1. Required quota, voice, and session revocation columns on app_users
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS quota_reset_date date,
  ADD COLUMN IF NOT EXISTS voice_v1_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS voice_v1_limit integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS voice_reset_date date,
  ADD COLUMN IF NOT EXISTS voice_reset_at timestamptz,
  ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 1;

-- 2. Append-only security audit log table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_user_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Atomic daily message quota reservation & refund RPCs
CREATE OR REPLACE FUNCTION public.consume_message_quota(
  p_user_id uuid,
  p_today date
)
RETURNS TABLE (
  allowed boolean,
  messages_sent integer,
  message_limit integer,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.app_users%ROWTYPE;
  v_effective_sent integer;
BEGIN
  SELECT * INTO v_user
  FROM public.app_users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_user.quota_reset_date IS DISTINCT FROM p_today THEN
    v_effective_sent := 0;
  ELSE
    v_effective_sent := GREATEST(0, COALESCE(v_user.messages_sent, 0));
  END IF;

  IF v_user.role <> 'admin' AND v_effective_sent >= COALESCE(v_user.message_limit, 0) THEN
    IF v_user.quota_reset_date IS DISTINCT FROM p_today THEN
      UPDATE public.app_users
      SET messages_sent = 0,
          quota_reset_date = p_today
      WHERE id = p_user_id;
    END IF;

    RETURN QUERY SELECT false, v_effective_sent, COALESCE(v_user.message_limit, 0), v_user.role::text;
    RETURN;
  END IF;

  UPDATE public.app_users
  SET messages_sent = v_effective_sent + 1,
      quota_reset_date = p_today
  WHERE id = p_user_id;

  RETURN QUERY SELECT true, v_effective_sent + 1, COALESCE(v_user.message_limit, 0), v_user.role::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_message_quota(
  p_user_id uuid,
  p_today date
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.app_users
  SET messages_sent = GREATEST(0, COALESCE(messages_sent, 0) - 1)
  WHERE id = p_user_id
    AND quota_reset_date = p_today;
END;
$$;

-- 4. Atomic daily Voice V1 quota reservation & refund RPCs
CREATE OR REPLACE FUNCTION public.consume_voice_v1_quota(
  p_user_id uuid,
  p_today date,
  p_default_limit integer DEFAULT 10
)
RETURNS TABLE (
  allowed boolean,
  voice_v1_used integer,
  voice_v1_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.app_users%ROWTYPE;
  v_effective_used integer;
  v_effective_limit integer;
BEGIN
  SELECT * INTO v_user
  FROM public.app_users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_effective_limit := GREATEST(0, COALESCE(v_user.voice_v1_limit, p_default_limit));

  IF v_user.voice_reset_date IS DISTINCT FROM p_today THEN
    v_effective_used := 0;
  ELSE
    v_effective_used := GREATEST(0, COALESCE(v_user.voice_v1_used, 0));
  END IF;

  IF v_user.role <> 'admin' AND v_effective_used >= v_effective_limit THEN
    IF v_user.voice_reset_date IS DISTINCT FROM p_today THEN
      UPDATE public.app_users
      SET voice_v1_used = 0,
          voice_reset_date = p_today
      WHERE id = p_user_id;
    END IF;

    RETURN QUERY SELECT false, v_effective_used, v_effective_limit;
    RETURN;
  END IF;

  UPDATE public.app_users
  SET voice_v1_used = v_effective_used + 1,
      voice_reset_date = p_today
  WHERE id = p_user_id;

  RETURN QUERY SELECT true, v_effective_used + 1, v_effective_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_voice_v1_quota(
  p_user_id uuid,
  p_today date
)
RETURNS TABLE (
  voice_v1_used integer,
  voice_v1_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.app_users
  SET voice_v1_used = GREATEST(0, COALESCE(app_users.voice_v1_used, 0) - 1)
  WHERE id = p_user_id
    AND voice_reset_date = p_today
  RETURNING app_users.voice_v1_used, app_users.voice_v1_limit;
END;
$$;

-- 5. Enable strict default-deny RLS and lock down anon/authenticated privileges
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.app_users FROM anon, authenticated;
REVOKE ALL ON TABLE public.chat_messages FROM anon, authenticated;
REVOKE ALL ON TABLE public.audit_logs FROM anon, authenticated;

GRANT ALL ON TABLE public.app_users TO service_role;
GRANT ALL ON TABLE public.chat_messages TO service_role;
GRANT ALL ON TABLE public.audit_logs TO service_role;

REVOKE ALL ON FUNCTION public.consume_message_quota(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_message_quota(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_voice_v1_quota(uuid, date, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_voice_v1_quota(uuid, date) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_message_quota(uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_message_quota(uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_voice_v1_quota(uuid, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_voice_v1_quota(uuid, date) TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'increment_message_count'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.increment_message_count(uuid) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.increment_message_count(uuid) TO service_role';
  END IF;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

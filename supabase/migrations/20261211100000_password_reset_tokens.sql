-- Self-service password reset (email link via Resend, Telegram code for phone accounts).
-- One row per reset request; the same rows drive rate limiting.
-- Tokens and codes are stored as sha256 hashes only. Server (service role) only.

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid,
  channel text NOT NULL CHECK (channel IN ('email', 'telegram')),
  token_hash text NOT NULL UNIQUE,
  code_hash text,
  telegram_user_id bigint,
  identifier_hash text NOT NULL,
  ip_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_identifier_idx
  ON public.password_reset_tokens (identifier_hash, created_at);
CREATE INDEX IF NOT EXISTS password_reset_tokens_ip_idx
  ON public.password_reset_tokens (ip_hash, created_at);

ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_reset_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.password_reset_tokens TO service_role;

-- Email (real or phone synthetic) to Auth user id. supabase-js has no admin
-- get-user-by-email call.
CREATE OR REPLACE FUNCTION public.find_auth_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT id
  FROM auth.users
  WHERE lower(email) = lower(p_email)
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.find_auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_auth_user_id_by_email(text) TO service_role;

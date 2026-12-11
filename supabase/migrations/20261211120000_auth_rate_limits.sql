-- Shared rate limiting for sign-in, sign-up, password reset and the Telegram bot.
-- Keys are sha256 hashes (IP, account, identifier); no raw values are stored.
-- Server (service role) only.

CREATE TABLE IF NOT EXISTS public.auth_rate_events (
  id bigserial PRIMARY KEY,
  bucket text NOT NULL,
  key_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_rate_events_bucket_key_idx
  ON public.auth_rate_events (bucket, key_hash, created_at);
CREATE INDEX IF NOT EXISTS auth_rate_events_created_idx
  ON public.auth_rate_events (created_at);

ALTER TABLE public.auth_rate_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_rate_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.auth_rate_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.auth_rate_events_id_seq TO service_role;

-- Records one hit and returns true, or returns false (without recording) when
-- the key already has p_limit hits inside the window. Serialised per key.
CREATE OR REPLACE FUNCTION public.auth_rate_hit(
  p_bucket text,
  p_key_hash text,
  p_limit int,
  p_window_seconds int
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_count int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('auth_rate:' || p_bucket || ':' || p_key_hash));

  DELETE FROM public.auth_rate_events
  WHERE bucket = p_bucket
    AND key_hash = p_key_hash
    AND created_at < now() - interval '1 day';

  SELECT count(*) INTO v_count
  FROM public.auth_rate_events
  WHERE bucket = p_bucket
    AND key_hash = p_key_hash
    AND created_at >= now() - make_interval(secs => p_window_seconds);

  IF v_count >= p_limit THEN
    RETURN false;
  END IF;

  INSERT INTO public.auth_rate_events (bucket, key_hash) VALUES (p_bucket, p_key_hash);
  RETURN true;
END;
$$;

-- Hits for a key inside the window (read only).
CREATE OR REPLACE FUNCTION public.auth_rate_count(
  p_bucket text,
  p_key_hash text,
  p_window_seconds int
)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT count(*)::int
  FROM public.auth_rate_events
  WHERE bucket = p_bucket
    AND key_hash = p_key_hash
    AND created_at >= now() - make_interval(secs => p_window_seconds);
$$;

-- Always records a hit (e.g. a failed sign-in known only after Supabase answers).
CREATE OR REPLACE FUNCTION public.auth_rate_record(p_bucket text, p_key_hash text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  DELETE FROM public.auth_rate_events
  WHERE bucket = p_bucket
    AND key_hash = p_key_hash
    AND created_at < now() - interval '1 day';

  INSERT INTO public.auth_rate_events (bucket, key_hash) VALUES (p_bucket, p_key_hash);
END;
$$;

-- Drops every event older than a day.
CREATE OR REPLACE FUNCTION public.auth_rate_prune()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  DELETE FROM public.auth_rate_events WHERE created_at < now() - interval '1 day';
$$;

-- Atomically counts one Telegram code guess. Returns the new attempt count, or
-- NULL when the row is unknown or already at p_max.
CREATE OR REPLACE FUNCTION public.reset_code_attempt(p_id uuid, p_max int)
RETURNS int
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  UPDATE public.password_reset_tokens
  SET attempts = attempts + 1
  WHERE id = p_id AND attempts < p_max
  RETURNING attempts;
$$;

CREATE INDEX IF NOT EXISTS password_reset_tokens_auth_user_idx
  ON public.password_reset_tokens (auth_user_id, created_at);
CREATE INDEX IF NOT EXISTS password_reset_tokens_telegram_user_idx
  ON public.password_reset_tokens (telegram_user_id);

REVOKE EXECUTE ON FUNCTION public.auth_rate_hit(text, text, int, int) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auth_rate_count(text, text, int) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auth_rate_record(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auth_rate_prune() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reset_code_attempt(uuid, int) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.auth_rate_hit(text, text, int, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.auth_rate_count(text, text, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.auth_rate_record(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.auth_rate_prune() TO service_role;
GRANT EXECUTE ON FUNCTION public.reset_code_attempt(uuid, int) TO service_role;

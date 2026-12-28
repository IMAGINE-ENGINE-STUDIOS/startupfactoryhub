-- Browser agent runs (see supabase/functions/agent-runtime/browser/run.ts).
--
-- Service role only: a run decides what the agent may do in the browser,
-- so members never write it. They see it through agent-runtime.

CREATE TABLE IF NOT EXISTS public.browser_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal text NOT NULL,
  start_url text NOT NULL,
  credential_label text,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'waiting', 'done', 'error', 'stopped')),
  waiting jsonb,
  journal jsonb NOT NULL DEFAULT '[]',
  state jsonb NOT NULL DEFAULT '{}',
  steps int NOT NULL DEFAULT 0,
  session_id text,
  lease uuid,
  lease_until timestamptz,
  answer text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS browser_runs_user_idx
  ON public.browser_runs (user_id, created_at DESC);
-- One browser at a time per member.
CREATE UNIQUE INDEX IF NOT EXISTS browser_runs_one_active_idx
  ON public.browser_runs (user_id) WHERE status IN ('queued', 'running', 'waiting');
ALTER TABLE public.browser_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.browser_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.browser_runs TO service_role;

-- Checks the limits and creates the run in one step. Returns { ok, id } or
-- { ok: false, reason }.
CREATE OR REPLACE FUNCTION public.browser_run_claim(
  _user_id uuid,
  _task_id uuid,
  _goal text,
  _start_url text,
  _credential_label text,
  _state jsonb,
  _daily_limit int
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('browser_run:' || _user_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.browser_runs r
     WHERE r.user_id = _user_id AND r.status IN ('queued', 'running', 'waiting')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'active');
  END IF;
  IF (
    SELECT count(*) FROM public.browser_runs r
     WHERE r.user_id = _user_id AND r.created_at > now() - interval '24 hours'
  ) >= _daily_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'daily');
  END IF;

  INSERT INTO public.browser_runs (user_id, task_id, goal, start_url, credential_label, state)
  VALUES (_user_id, _task_id, _goal, _start_url, _credential_label, _state)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;
REVOKE ALL ON FUNCTION public.browser_run_claim(uuid, uuid, text, text, text, jsonb, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.browser_run_claim(uuid, uuid, text, text, text, jsonb, int) TO service_role;

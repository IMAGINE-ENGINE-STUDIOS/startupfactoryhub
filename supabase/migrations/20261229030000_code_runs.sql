-- Coding agent runs (see supabase/functions/agent-runtime/code/run.ts).
--
-- Service role only: members see their runs through agent-runtime.

CREATE TABLE IF NOT EXISTS public.code_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal text NOT NULL,
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'done', 'error', 'stopped')),
  budget_cents int NOT NULL,
  reserved int NOT NULL DEFAULT 0, -- credits taken up front
  credits int NOT NULL DEFAULT 0,  -- credits it really cost
  cost_cents int NOT NULL DEFAULT 0,
  session_id text,
  journal jsonb NOT NULL DEFAULT '[]',
  files jsonb NOT NULL DEFAULT '[]',
  answer text,
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS code_runs_user_idx
  ON public.code_runs (user_id, created_at DESC);
-- One at a time per member.
CREATE UNIQUE INDEX IF NOT EXISTS code_runs_one_active_idx
  ON public.code_runs (user_id) WHERE status = 'running';
ALTER TABLE public.code_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.code_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.code_runs TO service_role;

-- The agent and environment we created at Anthropic, one row for each
-- version of their settings, so they are created once and then reused.
CREATE TABLE IF NOT EXISTS public.code_agents (
  version text PRIMARY KEY,
  agent_id text NOT NULL,
  environment_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.code_agents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.code_agents FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.code_agents TO service_role;

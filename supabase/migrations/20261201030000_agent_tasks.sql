-- SFH Agents: background task queue for the agent-runtime (Job 3,
-- 2026-12-01). The Agents console can enqueue a message instead of
-- running it synchronously; the runtime's { mode: "drain" } endpoint —
-- invoked every minute by pg_cron through pg_net, authenticated with
-- the service-role key from Vault, the same pattern the notification
-- triggers use — claims queued tasks, runs them through the exact
-- same agent core as the synchronous path (credits charged to the
-- task owner via the ai_credits_* RPCs, admins pay 0), and records
-- the outcome here: one row per task in agent_tasks, one row per
-- tool step in agent_task_steps. The console treats these tables as
-- best-effort, exactly like agent_conversations: until this migration
-- is applied the background section simply does not render and
-- enqueue attempts fall back to a synchronous run.

CREATE TABLE public.agent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agent_id uuid REFERENCES public.call_agents(id) ON DELETE SET NULL,
  -- Plain uuid, no FK: agent_conversations is created by a separate
  -- migration and may not exist yet in every environment.
  conversation_id uuid,
  task text NOT NULL,
  history jsonb,
  status text NOT NULL DEFAULT 'queued',
  result jsonb,
  error text,
  credits_charged numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_tasks TO authenticated;
GRANT ALL ON public.agent_tasks TO service_role;
ALTER TABLE public.agent_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own agent tasks" ON public.agent_tasks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own agent tasks" ON public.agent_tasks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own agent tasks" ON public.agent_tasks FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own agent tasks" ON public.agent_tasks FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX agent_tasks_user_idx ON public.agent_tasks(user_id, created_at DESC);
CREATE INDEX agent_tasks_status_idx ON public.agent_tasks(status, created_at);

CREATE TABLE public.agent_task_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.agent_tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  tool text,
  args jsonb,
  result_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_task_steps TO authenticated;
GRANT ALL ON public.agent_task_steps TO service_role;
ALTER TABLE public.agent_task_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own agent task steps" ON public.agent_task_steps FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own agent task steps" ON public.agent_task_steps FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own agent task steps" ON public.agent_task_steps FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own agent task steps" ON public.agent_task_steps FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX agent_task_steps_task_idx ON public.agent_task_steps(task_id, created_at);

-- ── Drain schedule (pg_cron → pg_net → agent-runtime) ─────────────
-- Every block below is guarded: if an extension or the scheduler is
-- unavailable in this environment, the failure degrades to a NOTICE
-- and the migration still succeeds — the tables above are the feature;
-- the cron job is only its clock. When the job does run, it reads the
-- service-role key from Vault at fire time (never stored in the job
-- definition) and posts { "mode": "drain" } to the runtime, which
-- accepts that mode only with the service-role key as credentials.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'agent_tasks: pg_cron unavailable, drain schedule skipped: %', SQLERRM;
END;
$$;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_net;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'agent_tasks: pg_net unavailable, drain schedule skipped: %', SQLERRM;
END;
$$;

DO $$
BEGIN
  PERFORM cron.schedule(
    'agent-runtime-drain',
    '* * * * *',
    $job$
    SELECT net.http_post(
      url := 'https://zqiihhmdsdgwdcwmryym.supabase.co/functions/v1/agent-runtime',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1),
        'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1)
      ),
      body := '{"mode": "drain"}'::jsonb
    ) AS request_id;
    $job$
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'agent_tasks: could not schedule agent-runtime-drain: %', SQLERRM;
END;
$$;

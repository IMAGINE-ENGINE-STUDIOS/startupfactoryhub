-- SFH Agents: scheduled agent jobs for the agent-runtime (Phase 3.2,
-- 2026-12-18). A member can ask an agent to run a job on a repeating
-- schedule ("every day at 9", "every Monday morning, check my CRM").
-- Creation goes through the runtime's usual write gate: the agent
-- proposes, the member approves, and only then does a row land here
-- (see the schedule_job write action in agent-runtime). The existing
-- every-minute drain (migration 20261201030000) also sweeps this
-- table: a schedule whose next_run_at has arrived spawns a normal
-- queued agent_tasks row — the exact row a Background message would
-- create — and advances next_run_at by its period. The spawned run
-- then flows through the unchanged drain: same agent core, same
-- credits, writes still land as awaiting_approval proposals, and
-- the outcome reports back into the schedule's conversation
-- (Phase 3.1 report-back). The console's Scheduled jobs list reads
-- and manages these rows through RLS with the member's own JWT.

CREATE TABLE public.agent_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agent_id uuid REFERENCES public.call_agents(id) ON DELETE SET NULL,
  -- Plain uuid, no FK, mirroring agent_tasks: agent_conversations
  -- is created by a separate migration and may not exist yet in
  -- every environment. The conversation the job was created from;
  -- its runs report back there.
  conversation_id uuid,
  instruction text NOT NULL,
  schedule_kind text NOT NULL CHECK (schedule_kind IN ('daily', 'weekly')),
  -- The run's local wall-clock time, kept as hour/minute ints (not
  -- a time column) so the timezone math stays explicit: the pair
  -- only means something together with the timezone column.
  hour int NOT NULL CHECK (hour BETWEEN 0 AND 23),
  minute int NOT NULL CHECK (minute BETWEEN 0 AND 59),
  -- Weekly only: 0 = Sunday … 6 = Saturday (the JS getDay
  -- convention). Daily rows leave it NULL.
  weekday int CHECK (weekday BETWEEN 0 AND 6),
  CHECK (schedule_kind = 'daily' OR weekday IS NOT NULL),
  timezone text NOT NULL DEFAULT 'America/New_York',
  next_run_at timestamptz NOT NULL,
  last_run_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_schedules TO authenticated;
GRANT ALL ON public.agent_schedules TO service_role;
ALTER TABLE public.agent_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own agent schedules" ON public.agent_schedules FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own agent schedules" ON public.agent_schedules FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own agent schedules" ON public.agent_schedules FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own agent schedules" ON public.agent_schedules FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX agent_schedules_user_idx ON public.agent_schedules(user_id, created_at DESC);
CREATE INDEX agent_schedules_due_idx ON public.agent_schedules(is_active, next_run_at);

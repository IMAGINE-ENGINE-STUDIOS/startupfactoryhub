-- The morning brief: what a member has today and what to do first, written
-- by the morning-brief function at the hour they chose. Off until the
-- member turns it on.
--
-- Members only read these tables. The function writes them, because a brief
-- spends the member's credits.

CREATE TABLE public.brief_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  -- The member's own clock: only meaningful together with timezone.
  hour int NOT NULL DEFAULT 7 CHECK (hour BETWEEN 0 AND 23),
  minute int NOT NULL DEFAULT 0 CHECK (minute BETWEEN 0 AND 59),
  timezone text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  next_run_at timestamptz,
  -- Set when several briefs in a row were never opened.
  paused_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX brief_settings_due_idx ON public.brief_settings(next_run_at) WHERE enabled;

CREATE TABLE public.morning_briefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brief_date date NOT NULL, -- the member's date
  status text NOT NULL DEFAULT 'writing' CHECK (status IN ('writing', 'done')),
  language text NOT NULL DEFAULT 'en',
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  credits_charged numeric NOT NULL DEFAULT 0,
  opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, brief_date)
);
CREATE INDEX morning_briefs_date_idx ON public.morning_briefs(brief_date);

ALTER TABLE public.brief_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.morning_briefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.brief_settings, public.morning_briefs FROM anon, authenticated;
GRANT SELECT ON public.brief_settings, public.morning_briefs TO authenticated;
GRANT ALL ON public.brief_settings, public.morning_briefs TO service_role;
CREATE POLICY "Members read their brief settings" ON public.brief_settings
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Members read their briefs" ON public.morning_briefs
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Every 5 minutes, only when somebody's brief is due. Same service key from
-- the Vault as agent-runtime-drain.
SELECT cron.schedule(
  'morning-brief',
  '*/5 * * * *',
  $job$
  SELECT net.http_post(
    url := 'https://zqiihhmdsdgwdcwmryym.supabase.co/functions/v1/morning-brief',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1),
      'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1)
    ),
    body := '{"mode": "drain"}'::jsonb
  )
  WHERE EXISTS (
    SELECT 1 FROM public.brief_settings WHERE enabled AND next_run_at <= now()
  );
  $job$
);

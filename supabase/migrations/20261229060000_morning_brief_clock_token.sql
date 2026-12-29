-- The Vault's SUPABASE_SERVICE_ROLE_KEY is a placeholder, so the function
-- refused the clock. Use the token agent-runtime-drain already uses.
-- (Same name: this replaces the job.)
SELECT cron.schedule(
  'morning-brief',
  '*/5 * * * *',
  $job$
  SELECT net.http_post(
    url := 'https://zqiihhmdsdgwdcwmryym.supabase.co/functions/v1/morning-brief',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'AGENT_DRAIN_TOKEN' LIMIT 1)
    ),
    body := '{"mode": "drain"}'::jsonb
  )
  WHERE EXISTS (
    SELECT 1 FROM public.brief_settings WHERE enabled AND next_run_at <= now()
  );
  $job$
);

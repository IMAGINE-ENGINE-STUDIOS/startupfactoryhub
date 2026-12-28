-- One Google connection for Gmail, Calendar and Drive (google-connect).
-- It replaces two older entries that never had an app behind them: nobody
-- has connected either. It stays closed (enabled = false) until Google has
-- reviewed the app; until then only admins can connect.
INSERT INTO public.integration_providers (id, name, auth_type, docs_url, enabled)
VALUES ('google', 'Google (Gmail, Calendar, Drive)', 'oauth2', 'https://myaccount.google.com/connections', false)
ON CONFLICT (id) DO NOTHING;

UPDATE public.integration_providers
SET enabled = false
WHERE id IN ('google_calendar', 'google_drive');

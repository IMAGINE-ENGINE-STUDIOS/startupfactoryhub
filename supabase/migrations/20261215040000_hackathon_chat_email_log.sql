-- Hackathon Portal (Build Week) — team chat EMAIL notifications log.
--
-- Founder order (2026-12-15): "Does the group chat receive emails when
-- someone texts? If not, do it!"
--
-- The hackathon-chat-notify edge function (fired by a database webhook
-- on INSERT into hackathon_team_messages) emails the OTHER members of
-- the team when a human posts. This table is its throttle + audit log:
-- one row per notification email actually sent. A recipient who was
-- emailed about a team within the last 10 minutes is skipped, so a
-- busy chat never floods an inbox.
--
-- Service-role only: RLS is enabled with NO client policies, so no
-- signed-in user can read or write it; the edge function uses the
-- service role, which bypasses RLS.

create table if not exists public.hackathon_chat_email_log (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.hackathon_teams(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  -- The provider message id of the notification email that was sent.
  message_id text,
  sent_at timestamptz not null default now()
);

create index if not exists hackathon_chat_email_log_throttle_idx
  on public.hackathon_chat_email_log (team_id, recipient_id, sent_at);

alter table public.hackathon_chat_email_log enable row level security;

-- No policies on purpose: service-role access only.

revoke all on public.hackathon_chat_email_log from anon, authenticated;

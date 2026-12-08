-- HTML campaign sends from the Email Command Center.
-- One row per campaign (or test) send: subject, audience segment, exact
-- counts. The send-html-campaign edge function writes rows with the
-- service role; admins can read them for the send log in the UI.
create table if not exists public.email_campaign_logs (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  segment text not null default 'all',
  kind text not null default 'campaign' check (kind in ('campaign', 'test')),
  status text not null default 'sending' check (status in ('sending', 'completed', 'failed')),
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  suppressed_count integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists email_campaign_logs_subject_idx
  on public.email_campaign_logs (lower(subject), kind, status);
create index if not exists email_campaign_logs_created_idx
  on public.email_campaign_logs (created_at desc);

alter table public.email_campaign_logs enable row level security;

drop policy if exists "Admins can read campaign logs" on public.email_campaign_logs;
create policy "Admins can read campaign logs"
  on public.email_campaign_logs
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- v3 additions: first-error sample on the log, and a per-recipient
-- outcome record so retries can target only the failures.
alter table public.email_campaign_logs add column if not exists error_sample text;

create table if not exists public.email_campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.email_campaign_logs(id) on delete cascade,
  email text not null,
  status text not null check (status in ('sent', 'failed', 'suppressed')),
  error text,
  created_at timestamptz not null default now()
);

create index if not exists email_campaign_recipients_campaign_idx
  on public.email_campaign_recipients (campaign_id, status);

alter table public.email_campaign_recipients enable row level security;

drop policy if exists "Admins can read campaign recipients" on public.email_campaign_recipients;
create policy "Admins can read campaign recipients"
  on public.email_campaign_recipients
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

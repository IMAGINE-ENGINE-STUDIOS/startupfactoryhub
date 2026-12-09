-- VC deck analysis: when a startup completes its profile or uploads/changes
-- its pitch deck, the analyze-startup edge function reads the deck (public
-- pitch-decks bucket), extracts the numbers profiles don't carry (revenue,
-- ARR, growth, raise) and scores the company against the VC Networks
-- criteria (src/config/vc-networks.ts). Results land here:
--   company_deck_analysis — one row per company: deck text + signals found.
--   vc_network_matches    — one row per company+fund match, with reasons.
-- The Admin VC Networks tab reads both (admins only); the edge function
-- writes with the service role.

create table if not exists public.company_deck_analysis (
  company_id uuid primary key references public.companies(id) on delete cascade,
  deck_url text,
  deck_text text,
  signals jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  error text,
  analyzed_at timestamptz
);

create table if not exists public.vc_network_matches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  network_id text not null,
  fit text not null,
  reasons jsonb not null default '[]'::jsonb,
  signals jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, network_id)
);

create index if not exists vc_network_matches_network_idx
  on public.vc_network_matches (network_id);
create index if not exists vc_network_matches_company_idx
  on public.vc_network_matches (company_id);

alter table public.company_deck_analysis enable row level security;
alter table public.vc_network_matches enable row level security;

-- Admins can read both tables (same has_role pattern as the rest of the
-- Admin panel, e.g. email_campaign_logs). The service role bypasses RLS and
-- has full access; the policy below makes that explicit.
drop policy if exists "Admins can read deck analysis" on public.company_deck_analysis;
create policy "Admins can read deck analysis"
  on public.company_deck_analysis
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Service role full access to deck analysis" on public.company_deck_analysis;
create policy "Service role full access to deck analysis"
  on public.company_deck_analysis
  for all
  to service_role
  using (true)
  with check (true);

drop policy if exists "Admins can read vc network matches" on public.vc_network_matches;
create policy "Admins can read vc network matches"
  on public.vc_network_matches
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Service role full access to vc network matches" on public.vc_network_matches;
create policy "Service role full access to vc network matches"
  on public.vc_network_matches
  for all
  to service_role
  using (true)
  with check (true);

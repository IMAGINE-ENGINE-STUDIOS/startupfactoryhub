-- Hackathon Portal (Build Week) — Step 1: event engine + self-serve join.
--
-- ONE reusable portal for every hackathon. Each city/event is DATA: a
-- public.hackathon_events record (name, city, timezone, milestone
-- timestamps). The portal home lists the events; each event's lobby, phase
-- (before / building / voting / finished), countdowns, schedule and roster
-- are computed from its own record against the clock, displayed in the
-- event's own timezone. A future hackathon reuses this portal by inserting
-- one new record — nothing is rebuilt per event.
--
-- No admin step exists anywhere in the join flow: a signed-in member
-- inserts their own public.hackathon_participants row and they are in.
-- The event records themselves are managed from the dashboard (no client
-- write policies on hackathon_events on purpose).

create table if not exists public.hackathon_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text,
  timezone text not null default 'America/New_York',
  description text,
  starts_at timestamptz not null,
  submissions_close_at timestamptz not null,
  demo_day_at timestamptz not null,
  voting_opens_at timestamptz not null,
  voting_closes_at timestamptz not null,
  -- Per-event Lovable perk, stored as data: the discount code for THIS
  -- event (null = this event has no code; the lobby then shows no card).
  -- The redeem instructions are the same for every event — only the code
  -- varies — so they live in the shared lobby UI, not on this record.
  lovable_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.hackathon_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (event_id, user_id)
);

alter table public.hackathon_events enable row level security;
alter table public.hackathon_participants enable row level security;

-- The event record is public schedule data: anyone may read it.
drop policy if exists "Hackathon events are readable by everyone" on public.hackathon_events;
create policy "Hackathon events are readable by everyone"
  on public.hackathon_events for select to anon, authenticated
  using (true);

-- Roster visibility without RLS self-recursion: a security-definer helper
-- answers "is the caller a participant of this event" outside RLS.
create or replace function public.is_hackathon_participant(p_event_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.hackathon_participants
    where event_id = p_event_id and user_id = auth.uid()
  );
$$;

-- Participants can read their event's roster; nobody else can read rows.
drop policy if exists "Participants can read their event roster" on public.hackathon_participants;
create policy "Participants can read their event roster"
  on public.hackathon_participants for select to authenticated
  using (public.is_hackathon_participant(event_id));

-- A member creates ONLY their own participation row (the self-serve join).
drop policy if exists "Members can join a hackathon themselves" on public.hackathon_participants;
create policy "Members can join a hackathon themselves"
  on public.hackathon_participants for insert to authenticated
  with check (auth.uid() = user_id);

-- A member can leave by deleting ONLY their own row.
drop policy if exists "Members can leave a hackathon themselves" on public.hackathon_participants;
create policy "Members can leave a hackathon themselves"
  on public.hackathon_participants for delete to authenticated
  using (auth.uid() = user_id);

-- Public participant count (rows stay private): returns only the total,
-- the same pattern as public.event_registration_count.
create or replace function public.hackathon_participant_count(p_event_id uuid)
returns int
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::int from public.hackathon_participants
  where event_id = p_event_id;
$$;

grant select on public.hackathon_events to anon, authenticated;
grant select, insert, delete on public.hackathon_participants to authenticated;
grant execute on function public.is_hackathon_participant(uuid) to authenticated;
grant execute on function public.hackathon_participant_count(uuid) to anon, authenticated;

-- Seed: the five Startup Holiday Build city events, week of Mon Dec 14, 2026.
-- Every city runs the same local shape — start Mon 09:00 local, submissions
-- close Fri 17:00 local, Demo Day Sat 14:00 local, voting opens with Demo
-- Day and closes Sun 12:00 local — stored as UTC, rendered in each event's
-- own timezone. The start is the confirmed anchor; submissions close /
-- Demo Day / voting times are DEFAULTS: move them by editing the row —
-- the portal follows the row.
insert into public.hackathon_events
  (slug, name, city, timezone, description, starts_at, submissions_close_at, demo_day_at, voting_opens_at, voting_closes_at, lovable_code)
values
  (
    'holiday-build-central-florida-2026', 'Startup Holiday Build', 'Central Florida', 'America/New_York',
    'One week. One team. One shipped product. Build together in live rooms, link your GitHub repo, show your 3D and AR models, and present on Demo Day — the community and the judges vote for the winners.',
    '2026-12-14T14:00:00Z', '2026-12-18T22:00:00Z', '2026-12-19T19:00:00Z', '2026-12-19T19:00:00Z', '2026-12-20T17:00:00Z',
    'COMM-THE-EJZK'
  ),
  (
    'holiday-build-new-york-2026', 'Startup Holiday Build', 'New York', 'America/New_York',
    'One week. One team. One shipped product. Build together in live rooms, link your GitHub repo, show your 3D and AR models, and present on Demo Day — the community and the judges vote for the winners.',
    '2026-12-14T14:00:00Z', '2026-12-18T22:00:00Z', '2026-12-19T19:00:00Z', '2026-12-19T19:00:00Z', '2026-12-20T17:00:00Z',
    'COMM-THE-2ZGW'
  ),
  (
    'holiday-build-london-2026', 'Startup Holiday Build', 'London', 'Europe/London',
    'One week. One team. One shipped product. Build together in live rooms, link your GitHub repo, show your 3D and AR models, and present on Demo Day — the community and the judges vote for the winners.',
    '2026-12-14T09:00:00Z', '2026-12-18T17:00:00Z', '2026-12-19T14:00:00Z', '2026-12-19T14:00:00Z', '2026-12-20T12:00:00Z',
    null
  ),
  (
    'holiday-build-santiago-2026', 'Startup Holiday Build', 'Santiago', 'America/Santiago',
    'One week. One team. One shipped product. Build together in live rooms, link your GitHub repo, show your 3D and AR models, and present on Demo Day — the community and the judges vote for the winners.',
    '2026-12-14T12:00:00Z', '2026-12-18T20:00:00Z', '2026-12-19T17:00:00Z', '2026-12-19T17:00:00Z', '2026-12-20T15:00:00Z',
    null
  ),
  (
    'holiday-build-tokyo-2026', 'Startup Holiday Build', 'Tokyo', 'Asia/Tokyo',
    'One week. One team. One shipped product. Build together in live rooms, link your GitHub repo, show your 3D and AR models, and present on Demo Day — the community and the judges vote for the winners.',
    '2026-12-14T00:00:00Z', '2026-12-18T08:00:00Z', '2026-12-19T05:00:00Z', '2026-12-19T05:00:00Z', '2026-12-20T03:00:00Z',
    null
  )
on conflict (slug) do nothing;

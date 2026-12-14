-- Hackathon Portal (Build Week) — Step 8 core, pulled forward: VOTING.
--
-- Founder order (2026-12-14 09:04 ET): "people can start voting from
-- now." Voting therefore opens IMMEDIATELY for the five Startup Holiday
-- Build events — this migration moves their voting_opens_at to the
-- moment it is applied — while voting_closes_at stays where the records
-- already have it (Sun Dec 20, 12:00 local per city). Demo Day itself
-- stays Sat Dec 19; voting simply opens early.
--
-- The secrecy rule is enforced in the DATABASE, not just the UI: while
-- voting is open, no client can read any vote but its own, and the only
-- counts surface (hackathon_vote_results) returns ZERO ROWS until
-- now() >= voting_closes_at. Standings exist only after the close —
-- that is the winners reveal.

-- ---------------------------------------------------------------- (a) open
-- voting_opens_at has existed since Step 1 (seeded = Demo Day). The
-- add-column is a safeguard no-op; the UPDATE is the actual change.
alter table public.hackathon_events
  add column if not exists voting_opens_at timestamptz;

update public.hackathon_events
set voting_opens_at = now()
where slug in (
  'holiday-build-central-florida-2026',
  'holiday-build-new-york-2026',
  'holiday-build-london-2026',
  'holiday-build-santiago-2026',
  'holiday-build-tokyo-2026'
);

-- ---------------------------------------------------------------- helpers
-- Security-definer helpers, so the vote policies never recurse into the
-- tables they guard (same pattern as is_hackathon_participant).

-- "This participant row belongs to the caller."
create or replace function public.hackathon_participant_is_mine(p_participant_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.hackathon_participants
    where id = p_participant_id and user_id = auth.uid()
  );
$$;

-- "Voting is open for this event right now" — the event record is the
-- only clock: opens_at <= now < closes_at, read off the row itself.
create or replace function public.hackathon_voting_open(p_event_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.hackathon_events
    where id = p_event_id
      and voting_opens_at is not null
      and now() >= voting_opens_at
      and now() < voting_closes_at
  );
$$;

-- The full insert gate in one place: the participant row is the
-- caller's own AND belongs to this event, voting is open for the
-- event, and the project actually belongs to the event (through its
-- team). Anything else is refused before a row exists.
create or replace function public.hackathon_can_vote(
  p_participant_id uuid,
  p_event_id uuid,
  p_project_id uuid
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.hackathon_participants p
    join public.hackathon_events e on e.id = p.event_id
    where p.id = p_participant_id
      and p.user_id = auth.uid()
      and p.event_id = p_event_id
      and e.voting_opens_at is not null
      and now() >= e.voting_opens_at
      and now() < e.voting_closes_at
      and public.hackathon_event_of_team(
            (select pr.team_id from public.hackathon_projects pr
              where pr.id = p_project_id)
          ) = p_event_id
  );
$$;

-- ---------------------------------------------------------------- (b) votes
create table if not exists public.hackathon_votes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  project_id uuid not null references public.hackathon_projects(id) on delete cascade,
  participant_id uuid not null references public.hackathon_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (participant_id, project_id)
);

alter table public.hackathon_votes enable row level security;

-- A voter can read ONLY their own votes (needed so the lobby can mark
-- "your vote"); nobody can read anyone else's, at any time.
drop policy if exists "Voters can read their own votes" on public.hackathon_votes;
create policy "Voters can read their own votes"
  on public.hackathon_votes for select to authenticated
  using (public.hackathon_participant_is_mine(participant_id));

-- Cast a vote: only your own participant row, only while this event's
-- voting window is open, only for a project of this event.
drop policy if exists "Participants can vote while voting is open" on public.hackathon_votes;
create policy "Participants can vote while voting is open"
  on public.hackathon_votes for insert to authenticated
  with check (public.hackathon_can_vote(participant_id, event_id, project_id));

-- Take a vote back: only your own, and only while voting is still open
-- (after the close the record is final — it is the reveal's evidence).
drop policy if exists "Voters can unvote while voting is open" on public.hackathon_votes;
create policy "Voters can unvote while voting is open"
  on public.hackathon_votes for delete to authenticated
  using (
    public.hackathon_participant_is_mine(participant_id)
    and public.hackathon_voting_open(event_id)
  );

-- No UPDATE policy on purpose: a vote is cast or removed, never edited.

grant select, insert, delete on public.hackathon_votes to authenticated;
grant execute on function public.hackathon_participant_is_mine(uuid) to authenticated;
grant execute on function public.hackathon_voting_open(uuid) to anon, authenticated;
grant execute on function public.hackathon_can_vote(uuid, uuid, uuid) to authenticated;

-- ------------------------------------------------------- public projects
-- The voting ballot needs project ids, which the Step 2 board RPC
-- (hackathon_public_teams) deliberately does not expose. Same pattern,
-- same safe fields, one row per project: id + team name + the project's
-- public title/pitch. Nothing else.
create or replace function public.hackathon_public_projects(p_event_id uuid)
returns table (
  project_id uuid,
  team_id uuid,
  team_name text,
  project_title text,
  project_pitch text
)
language sql
security definer
set search_path = public
stable
as $$
  select
    p.id,
    t.id,
    t.name,
    p.title,
    p.pitch
  from public.hackathon_projects p
  join public.hackathon_teams t on t.id = p.team_id
  where t.event_id = p_event_id
  order by t.created_at asc;
$$;

grant execute on function public.hackathon_public_projects(uuid) to anon, authenticated;

-- ------------------------------------------------------------ the reveal
-- Vote counts — the ONLY counts surface. While voting is open this
-- returns zero rows for everyone (anon included): there is nothing to
-- leak, no standings to game. The instant now() reaches the event's
-- voting_closes_at, the same call returns the final counts and the
-- lobby renders the reveal.
create or replace function public.hackathon_vote_results(p_event_id uuid)
returns table (
  project_id uuid,
  votes int
)
language sql
security definer
set search_path = public
stable
as $$
  select
    v.project_id,
    count(*)::int
  from public.hackathon_votes v
  join public.hackathon_events e on e.id = v.event_id
  where v.event_id = p_event_id
    and now() >= e.voting_closes_at
  group by v.project_id;
$$;

grant execute on function public.hackathon_vote_results(uuid) to anon, authenticated;

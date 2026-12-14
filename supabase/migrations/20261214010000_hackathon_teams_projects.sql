-- Hackathon Portal (Build Week) — Step 2: teams & projects.
--
-- Builds on Step 1 (20261214000000_hackathon_portal.sql): hackathon_events +
-- hackathon_participants + public.is_hackathon_participant(uuid).
--
-- Everything is self-serve — no admin approval anywhere:
--   * an EVENT PARTICIPANT creates a team in one step (team + owner row +
--     empty project, all inserted by the client under these policies);
--   * a participant joins a team from the teams board (when the team is
--     looking for members) or through the team's invite link (invite_code);
--   * ONE TEAM PER PARTICIPANT PER EVENT is enforced in the database by
--     the hackathon_guard_team_join trigger (not just in the UI): a second
--     join raises 'You already have a team in this event';
--   * team/project editing LOCKS at the event's submissions_close_at —
--     the hackathon_guard_submissions_open trigger raises once the clock
--     passes the record's deadline, so the lock holds even outside the UI.
--
-- Roster/project visibility: only the event's participants can read teams,
-- rosters and projects (same rule as Step 1's roster). Public team counts
-- come from the hackathon_team_counts() RPC, which returns only totals.

create table if not exists public.hackathon_teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  -- Shareable invite code for this team (the lobby builds the invite link
  -- /build-week/<slug>?invite=<code>). Unguessable, unique per team.
  invite_code text not null unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  looking_for_members boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.hackathon_team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.hackathon_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table if not exists public.hackathon_projects (
  id uuid primary key default gen_random_uuid(),
  -- One project per team. Repo URL arrives in Step 3 and the 3D model in
  -- Step 5 — those columns deliberately do NOT live here yet.
  team_id uuid not null unique references public.hackathon_teams(id) on delete cascade,
  title text,
  pitch text,
  description text,
  demo_url text,
  updated_at timestamptz not null default now()
);

alter table public.hackathon_teams enable row level security;
alter table public.hackathon_team_members enable row level security;
alter table public.hackathon_projects enable row level security;

-- ---------------------------------------------------------------- helpers
-- Security-definer helpers, so policies never recurse into the tables they
-- guard (same pattern as Step 1's is_hackathon_participant).

create or replace function public.hackathon_event_of_team(p_team_id uuid)
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select event_id from public.hackathon_teams where id = p_team_id;
$$;

create or replace function public.is_hackathon_team_member(p_team_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.hackathon_team_members
    where team_id = p_team_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_hackathon_team_owner(p_team_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.hackathon_team_members
    where team_id = p_team_id and user_id = auth.uid() and role = 'owner'
  );
$$;

-- Public team totals for the lobby (rows themselves stay participant-only).
create or replace function public.hackathon_team_counts(p_event_id uuid)
returns table (total int, looking int)
language sql
security definer
set search_path = public
stable
as $$
  select
    count(*)::int,
    count(*) filter (where looking_for_members)::int
  from public.hackathon_teams
  where event_id = p_event_id;
$$;

-- ------------------------------------------------------- deadline lock
-- Raises once the event's submissions_close_at has passed. Attached to
-- teams (insert/update) and projects (insert/update) below; joining a team
-- has its own guard (next section) which includes this same check.

create or replace function public.hackathon_guard_submissions_open()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  v_close timestamptz;
begin
  if tg_table_name = 'hackathon_teams' then
    v_event := coalesce(new.event_id, old.event_id);
  else
    v_event := public.hackathon_event_of_team(coalesce(new.team_id, old.team_id));
  end if;
  select submissions_close_at into v_close
  from public.hackathon_events where id = v_event;
  if v_close is not null and now() >= v_close then
    raise exception 'Submissions are closed — this event is locked';
  end if;
  return new;
end;
$$;

drop trigger if exists hackathon_teams_submissions_lock on public.hackathon_teams;
create trigger hackathon_teams_submissions_lock
  before insert or update on public.hackathon_teams
  for each row execute function public.hackathon_guard_submissions_open();

drop trigger if exists hackathon_projects_submissions_lock on public.hackathon_projects;
create trigger hackathon_projects_submissions_lock
  before insert or update on public.hackathon_projects
  for each row execute function public.hackathon_guard_submissions_open();

-- ------------------------------------------------- join guard (one team)
-- Every team_members insert passes here: the user must be a participant of
-- the team's event, submissions must still be open, and the user must not
-- already belong to ANY team in that event (one team per participant per
-- event, enforced in the database).

create or replace function public.hackathon_guard_team_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  v_close timestamptz;
begin
  v_event := public.hackathon_event_of_team(new.team_id);
  if v_event is null then
    raise exception 'Team not found';
  end if;
  if not exists (
    select 1 from public.hackathon_participants
    where event_id = v_event and user_id = new.user_id
  ) then
    raise exception 'Join the event before joining a team';
  end if;
  select submissions_close_at into v_close
  from public.hackathon_events where id = v_event;
  if v_close is not null and now() >= v_close then
    raise exception 'Submissions are closed — teams are locked for this event';
  end if;
  if exists (
    select 1 from public.hackathon_team_members m
    join public.hackathon_teams t on t.id = m.team_id
    where t.event_id = v_event and m.user_id = new.user_id
  ) then
    raise exception 'You already have a team in this event';
  end if;
  return new;
end;
$$;

drop trigger if exists hackathon_team_members_join_guard on public.hackathon_team_members;
create trigger hackathon_team_members_join_guard
  before insert on public.hackathon_team_members
  for each row execute function public.hackathon_guard_team_join();

-- ------------------------------------------------------------- policies

-- Teams: readable by the event's participants.
drop policy if exists "Participants can read their event teams" on public.hackathon_teams;
create policy "Participants can read their event teams"
  on public.hackathon_teams for select to authenticated
  using (public.is_hackathon_participant(event_id));

-- Teams: a participant creates a team only as themselves.
drop policy if exists "Participants can create their own team" on public.hackathon_teams;
create policy "Participants can create their own team"
  on public.hackathon_teams for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_hackathon_participant(event_id)
  );

-- Teams: members edit their own team's settings (name, looking toggle).
drop policy if exists "Team members can edit their team" on public.hackathon_teams;
create policy "Team members can edit their team"
  on public.hackathon_teams for update to authenticated
  using (public.is_hackathon_team_member(id))
  with check (public.is_hackathon_team_member(id));

-- Teams: the creator or an owner can delete the team (also the cleanup
-- path if a create flow fails after the team row lands).
drop policy if exists "Team creator or owner can delete the team" on public.hackathon_teams;
create policy "Team creator or owner can delete the team"
  on public.hackathon_teams for delete to authenticated
  using (created_by = auth.uid() or public.is_hackathon_team_owner(id));

-- Rosters: readable by the event's participants.
drop policy if exists "Participants can read team rosters" on public.hackathon_team_members;
create policy "Participants can read team rosters"
  on public.hackathon_team_members for select to authenticated
  using (public.is_hackathon_participant(public.hackathon_event_of_team(team_id)));

-- Joining: a member inserts ONLY their own row (participant + one-team
-- rules are enforced by the join-guard trigger above).
drop policy if exists "Members can join a team themselves" on public.hackathon_team_members;
create policy "Members can join a team themselves"
  on public.hackathon_team_members for insert to authenticated
  with check (user_id = auth.uid());

-- Leaving / removal: members delete their own row; an owner deletes any
-- row of their team (remove a member).
drop policy if exists "Members can leave and owners can remove members" on public.hackathon_team_members;
create policy "Members can leave and owners can remove members"
  on public.hackathon_team_members for delete to authenticated
  using (user_id = auth.uid() or public.is_hackathon_team_owner(team_id));

-- Projects: readable by the event's participants.
drop policy if exists "Participants can read event projects" on public.hackathon_projects;
create policy "Participants can read event projects"
  on public.hackathon_projects for select to authenticated
  using (public.is_hackathon_participant(public.hackathon_event_of_team(team_id)));

-- Projects: a team member creates their team's project (the create flow
-- inserts it right after the owner row).
drop policy if exists "Team members can create their project" on public.hackathon_projects;
create policy "Team members can create their project"
  on public.hackathon_projects for insert to authenticated
  with check (public.is_hackathon_team_member(team_id));

-- Projects: team members edit their own team's project.
drop policy if exists "Team members can edit their project" on public.hackathon_projects;
create policy "Team members can edit their project"
  on public.hackathon_projects for update to authenticated
  using (public.is_hackathon_team_member(team_id))
  with check (public.is_hackathon_team_member(team_id));

drop policy if exists "Team members can delete their project" on public.hackathon_projects;
create policy "Team members can delete their project"
  on public.hackathon_projects for delete to authenticated
  using (public.is_hackathon_team_member(team_id));

-- --------------------------------------------------------------- grants

grant select, insert, update, delete on public.hackathon_teams to authenticated;
grant select, insert, delete on public.hackathon_team_members to authenticated;
grant select, insert, update, delete on public.hackathon_projects to authenticated;
grant execute on function public.hackathon_event_of_team(uuid) to authenticated;
grant execute on function public.is_hackathon_team_member(uuid) to authenticated;
grant execute on function public.is_hackathon_team_owner(uuid) to authenticated;
grant execute on function public.hackathon_team_counts(uuid) to anon, authenticated;

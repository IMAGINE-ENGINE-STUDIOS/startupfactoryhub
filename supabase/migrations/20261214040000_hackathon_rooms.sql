-- Hackathon Portal (Build Week) — Step 4: video rooms (Stage + team + open).
--
-- Builds on Step 1 (hackathon_events + hackathon_participants +
-- public.is_hackathon_participant(uuid)) and Step 2 (hackathon_teams +
-- public.is_hackathon_team_member(uuid) / public.hackathon_event_of_team).
--
-- A room row is only a directory entry: the video itself runs on the
-- platform's own LiveKit stack — the portal embeds /live-video?room=<name>
-- (the same LiveVideoRoom + livekit-token flow the rest of the platform
-- uses, and the same iframe embed the Artemis watch party uses). The
-- LiveKit room name is derived from the row: bw-stage-<event id>,
-- bw-team-<team id>, bw-open-<room id> — no name is stored because the
-- row id IS the address.
--
-- Everything stays self-serve — no admin approval anywhere:
--   * the STAGE is seeded by the first participant who opens the lobby
--     (exactly one per event, enforced by a unique partial index; a
--     racing second insert fails and the client re-reads the winner);
--   * a TEAM room is opened by any member of that team (one per team,
--     same unique-index pattern; reopening reuses the row);
--   * an OPEN build room is created by any event participant.
-- Rooms are readable only by the event's participants (same rule as
-- rosters and projects). Closing a room = deleting its row: the creator
-- can close any of their rooms, and any member of a team can close that
-- team's room.

create table if not exists public.hackathon_rooms (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  -- Set exactly for team rooms; the check below keeps kind and team in
  -- step (stage and open rooms never carry a team).
  team_id uuid references public.hackathon_teams(id) on delete cascade,
  kind text not null check (kind in ('stage', 'team', 'open')),
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((kind = 'team') = (team_id is not null))
);

-- Exactly ONE stage per event.
create unique index if not exists hackathon_rooms_one_stage_per_event
  on public.hackathon_rooms (event_id)
  where kind = 'stage';

-- Exactly ONE room per team — "open team room" is idempotent.
create unique index if not exists hackathon_rooms_one_room_per_team
  on public.hackathon_rooms (team_id)
  where kind = 'team';

alter table public.hackathon_rooms enable row level security;

-- ------------------------------------------------------------- policies

-- Rooms: readable by the event's participants.
drop policy if exists "Participants can read their event rooms" on public.hackathon_rooms;
create policy "Participants can read their event rooms"
  on public.hackathon_rooms for select to authenticated
  using (public.is_hackathon_participant(event_id));

-- Creating: a participant creates a room only as themselves. Stage and
-- open rooms are any participant's to open; a team room additionally
-- requires membership of that team.
drop policy if exists "Participants can open rooms" on public.hackathon_rooms;
create policy "Participants can open rooms"
  on public.hackathon_rooms for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_hackathon_participant(event_id)
    and (
      kind in ('stage', 'open')
      or public.is_hackathon_team_member(team_id)
    )
  );

-- Closing: the creator closes their room; for a team room, any member
-- of the team can close it.
drop policy if exists "Creators and team members can close rooms" on public.hackathon_rooms;
create policy "Creators and team members can close rooms"
  on public.hackathon_rooms for delete to authenticated
  using (
    created_by = auth.uid()
    or (team_id is not null and public.is_hackathon_team_member(team_id))
  );

-- --------------------------------------------------------------- grants

grant select, insert, delete on public.hackathon_rooms to authenticated;

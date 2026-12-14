-- Hackathon Portal (Build Week) — Step 6: GAMES ARCADE high scores.
--
-- The arcade (Pac-Man and Moon Lander are the platform's own Artemis
-- games; Snake is new) is social, not schedule-gated: any joined
-- participant can post a score at any time, and everyone on the event's
-- roster can read the board. Rows are append-only evidence — no update
-- or delete policies exist, so a posted score can never be edited or
-- removed by a client.
--
-- Who may post is enforced here, not in the UI: the insert check ties
-- the participant row to the caller AND to this event (the same
-- security-definer helpers the voting migration defined).

create table if not exists public.hackathon_scores (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  participant_id uuid not null references public.hackathon_participants(id) on delete cascade,
  game text not null check (game in ('pacman', 'snake', 'lander')),
  score int not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index if not exists hackathon_scores_board_idx
  on public.hackathon_scores (event_id, game, score desc);

alter table public.hackathon_scores enable row level security;

-- The board is roster reading: participants of the event read its
-- scores (names are joined client-side from the roster + profiles,
-- which participants can already read). Nobody outside the event can.
drop policy if exists "Participants can read their event scoreboard" on public.hackathon_scores;
create policy "Participants can read their event scoreboard"
  on public.hackathon_scores for select to authenticated
  using (public.is_hackathon_participant(event_id));

-- Post a score: only under your OWN participant row, and that row must
-- belong to THIS event (a participant of another event cannot post
-- here, and nobody can post under someone else's name).
drop policy if exists "Participants can post their own scores" on public.hackathon_scores;
create policy "Participants can post their own scores"
  on public.hackathon_scores for insert to authenticated
  with check (
    public.hackathon_participant_is_mine(participant_id)
    and exists (
      select 1 from public.hackathon_participants p
      where p.id = participant_id and p.event_id = event_id
    )
  );

-- No UPDATE / DELETE policies on purpose: scores are final once posted.

grant select, insert on public.hackathon_scores to authenticated;

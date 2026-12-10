-- Genius Predictions: member votes on Startup Factory Hub's own prediction
-- questions (the genius-predictions edge function serves the questions and
-- the Genius AI estimates; members vote their own probabilities from the
-- Predictive Intelligence board).
--
-- A row in prediction_votes is one member's current call on one question
-- (unique per question + user, updated in place when they change their
-- mind). Raw votes are private: members can only read and write their own
-- rows. Community aggregates are exposed through prediction_vote_stats.
--
-- NOTE: repo migrations do NOT auto-apply from GitHub pushes. Run this file
-- in the Supabase dashboard SQL Editor (project zqiihhmdsdgwdcwmryym).

create table if not exists public.prediction_votes (
  id uuid primary key default gen_random_uuid(),
  question_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  probability int not null check (probability between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (question_id, user_id)
);

alter table public.prediction_votes enable row level security;

drop policy if exists "Members can read their own prediction votes" on public.prediction_votes;
create policy "Members can read their own prediction votes"
  on public.prediction_votes
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Members can cast their own prediction votes" on public.prediction_votes;
create policy "Members can cast their own prediction votes"
  on public.prediction_votes
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Members can update their own prediction votes" on public.prediction_votes;
create policy "Members can update their own prediction votes"
  on public.prediction_votes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Community aggregates. This view intentionally runs as its owner
-- (security_invoker = false, the Postgres default for views) so any
-- authenticated user can read the crowd's average per question while the
-- raw votes in prediction_votes stay private under RLS.
create or replace view public.prediction_vote_stats
  with (security_invoker = false)
  as
  select
    question_id,
    count(*)::int as vote_count,
    round(avg(probability)) as avg_probability
  from public.prediction_votes
  group by question_id;

grant select, insert, update on public.prediction_votes to authenticated;
grant select on public.prediction_vote_stats to authenticated;

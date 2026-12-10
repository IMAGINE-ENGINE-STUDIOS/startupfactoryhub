-- Genius Predictions: member votes on Startup Factory Hub's own prediction
-- questions (the genius-predictions edge function serves the questions and
-- the Genius AI estimates; members vote their own probabilities from the
-- Predictive Intelligence board).
--
-- A row in prediction_votes is one member's current call on one question
-- (unique per question + user, updated in place when they change their
-- mind). Members may also stake Global Credits on their call
-- (stake_credits): the same credits used across the platform (1 Credit =
-- $0.06, balances in user_ai_credits). Stakes are placed ONLY through the
-- genius-predictions edge function (view:"stake"), which charges the
-- caller's credits via the service-role ai_credits_consume RPC and refunds
-- via ai_credits_grant if the vote cannot be recorded. Stakes only ever
-- increase; there is no withdrawal path, credits are never exchanged for
-- money and are never transferable between users — platform use only.
--
-- Raw votes are private: members can only read and write their own rows.
-- Community aggregates are exposed through prediction_vote_stats, where
-- the community probability is stake-weighted.
--
-- NOTE: repo migrations do NOT auto-apply from GitHub pushes. Run this file
-- in the Supabase dashboard SQL Editor (project zqiihhmdsdgwdcwmryym).

create table if not exists public.prediction_votes (
  id uuid primary key default gen_random_uuid(),
  question_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  probability int not null check (probability between 0 and 100),
  stake_credits int not null default 0 check (stake_credits >= 0),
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
-- authenticated user can read the crowd's numbers per question while the
-- raw votes in prediction_votes stay private under RLS.
--
-- The community probability is stake-weighted: each vote weighs
-- (1 + stake_credits), so a bare vote always counts once and staked
-- credits add weight on top — weighted_probability =
--   sum(probability * (1 + stake_credits)) / sum(1 + stake_credits).
create or replace view public.prediction_vote_stats
  with (security_invoker = false)
  as
  select
    question_id,
    count(*)::int as vote_count,
    count(distinct user_id)::int as forecaster_count,
    coalesce(sum(stake_credits), 0)::int as total_staked,
    round(
      sum(probability::numeric * (1 + stake_credits))
      / nullif(sum(1 + stake_credits), 0)
    ) as weighted_probability
  from public.prediction_votes
  group by question_id;

grant select, insert, update on public.prediction_votes to authenticated;
grant select on public.prediction_vote_stats to authenticated;

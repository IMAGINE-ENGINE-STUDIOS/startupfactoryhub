-- Hackathon Portal (Build Week) — Step 9: AUTONOMY + LIVE.
--
-- Founder order (2026-12-14): "make the hackathon more autonomous —
-- and dynamic at the same time."
--
-- PART A (dynamic): the four live tables join the realtime publication,
-- and two board-safe security-definer RPCs serve the portal's live
-- layer — hackathon_live_counts (builders / teams / projects per event)
-- and hackathon_live_activity (the "Live pulse" feed). The activity RPC
-- follows the public-board pattern of Steps 2/8: names and public facts
-- only, no user ids, no rosters — and for VOTES it emits a bare pulse
-- (a vote was cast, at this time) with NO voter, NO project and NO team,
-- so the database-enforced vote secrecy of Step 8 is untouched: while
-- voting is open there is still no surface anywhere that can show a
-- count per project or who backed whom.
--
-- hackathon_votes is deliberately NOT added to the realtime publication
-- and NOT subscribed to by clients: realtime respects RLS, so a vote
-- channel could only ever deliver a voter their own rows. Vote pulses
-- reach the feed through the activity RPC on the portal's poll/poke
-- cycle instead — same secrecy, no leak.
--
-- PART B (autonomous): the event runs itself off its own record's
-- clock. When an event crosses a phase boundary — submissions close,
-- Demo Day, voting close — a post is published to the platform feed
-- from the official Startup Factory Hub account (the same author the
-- platform's automated poster uses), EXACTLY ONCE per event per
-- boundary: the hackathon_announcements row (unique event+boundary) is
-- inserted first, and only the caller that wins that insert performs
-- the side effects. At the voting close the same pass also names the
-- winner(s) in the post and writes hackathon_prize_claims rows for
-- every member of every winning team — records only; no subscription
-- or payment is touched.
--
-- The clock has two drivers feeding the one idempotent core
-- (hackathon_process_event):
--   1. pg_cron — available and already used in this project (the
--      agent-runtime drain, migration 20261201030000) — a one-minute
--      tick processes every event, so announcements fire even when
--      nobody has the portal open. Scheduled in a guarded block: if
--      the scheduler is unavailable the migration still succeeds.
--   2. hackathon_maybe_announce(p_event_id) — the RPC the portal calls
--      on lobby/home load. Pure fallback/healer: if the cron job is
--      ever dropped, the next portal visit performs any due boundary
--      work, still exactly once.
-- Everything reads the event record's own timestamps, so editing a
-- date on the record moves the automation with it. No admin step, no
-- manual step, anywhere.

-- ------------------------------------------------------------ (A) realtime
-- Postgres changes respect RLS: subscribers hear only rows they may
-- read (an event's participants hear its tables; anonymous visitors
-- hear nothing and are covered by the portal's 30-second poll).
do $$
begin
  alter publication supabase_realtime add table public.hackathon_participants;
exception when others then
  raise notice 'hackathon autonomy: realtime add hackathon_participants skipped: %', sqlerrm;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.hackathon_teams;
exception when others then
  raise notice 'hackathon autonomy: realtime add hackathon_teams skipped: %', sqlerrm;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.hackathon_projects;
exception when others then
  raise notice 'hackathon autonomy: realtime add hackathon_projects skipped: %', sqlerrm;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.hackathon_scores;
exception when others then
  raise notice 'hackathon autonomy: realtime add hackathon_scores skipped: %', sqlerrm;
end;
$$;

-- ------------------------------------------------------- (A) live counts
-- One row per event (or the single requested event): the three numbers
-- the portal animates. Rows themselves stay private behind RLS — this
-- returns totals only, the hackathon_participant_count pattern widened.
create or replace function public.hackathon_live_counts(p_event_id uuid default null)
returns table (event_id uuid, builders int, teams int, projects int)
language sql
security definer
set search_path = public
stable
as $$
  select
    e.id,
    (select count(*)::int from public.hackathon_participants p
      where p.event_id = e.id),
    (select count(*)::int from public.hackathon_teams t
      where t.event_id = e.id),
    (select count(*)::int from public.hackathon_projects pj
      join public.hackathon_teams t on t.id = pj.team_id
      where t.event_id = e.id)
  from public.hackathon_events e
  where p_event_id is null or e.id = p_event_id
  order by e.starts_at asc;
$$;

grant execute on function public.hackathon_live_counts(uuid) to anon, authenticated;

-- ----------------------------------------------------- (A) live activity
-- The Live pulse. Board-safe items only: a display name (public profile
-- fact), a team name, a project's public title, a game's score — never
-- a user id, never a roster, and for votes NOTHING but the pulse itself
-- (kind 'vote', every other field null). A project appears once it
-- carries a title or a pitch (an untouched project row is just the
-- empty shell created with its team — the team's own item covers it).
create or replace function public.hackathon_live_activity(
  p_event_id uuid default null,
  p_limit int default 20
)
returns table (
  id text,
  event_id uuid,
  kind text,
  actor_name text,
  team_name text,
  project_title text,
  game text,
  score int,
  city text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  with items as (
    -- A builder joined the event.
    select
      'join:' || p.id::text as id,
      p.event_id,
      'join'::text as kind,
      pr.full_name as actor_name,
      null::text as team_name,
      null::text as project_title,
      null::text as game,
      null::int as score,
      e.city,
      p.joined_at as created_at
    from public.hackathon_participants p
    join public.hackathon_events e on e.id = p.event_id
    left join public.profiles pr on pr.user_id = p.user_id
    where p_event_id is null or p.event_id = p_event_id

    union all

    -- A team hit the grid.
    select
      'team:' || t.id::text,
      t.event_id,
      'team',
      pr.full_name,
      t.name,
      null,
      null,
      null,
      e.city,
      t.created_at
    from public.hackathon_teams t
    join public.hackathon_events e on e.id = t.event_id
    left join public.profiles pr on pr.user_id = t.created_by
    where p_event_id is null or t.event_id = p_event_id

    union all

    -- A project took shape / shipped an update (title or pitch set).
    select
      'project:' || pj.id::text,
      t.event_id,
      'project',
      null,
      t.name,
      pj.title,
      null,
      null,
      e.city,
      pj.updated_at
    from public.hackathon_projects pj
    join public.hackathon_teams t on t.id = pj.team_id
    join public.hackathon_events e on e.id = t.event_id
    where (p_event_id is null or t.event_id = p_event_id)
      and (pj.title is not null or pj.pitch is not null)

    union all

    -- A score landed on the event's arcade board.
    select
      'score:' || s.id::text,
      s.event_id,
      'score',
      pr.full_name,
      null,
      null,
      s.game,
      s.score,
      e.city,
      s.created_at
    from public.hackathon_scores s
    join public.hackathon_events e on e.id = s.event_id
    join public.hackathon_participants p on p.id = s.participant_id
    left join public.profiles pr on pr.user_id = p.user_id
    where p_event_id is null or s.event_id = p_event_id

    union all

    -- A vote was cast. COUNT EVENT ONLY: no voter, no project, no
    -- team — the pulse says a ballot landed, never where it landed.
    select
      'vote:' || v.id::text,
      v.event_id,
      'vote',
      null,
      null,
      null,
      null,
      null,
      e.city,
      v.created_at
    from public.hackathon_votes v
    join public.hackathon_events e on e.id = v.event_id
    where p_event_id is null or v.event_id = p_event_id
  )
  select * from items
  order by created_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

grant execute on function public.hackathon_live_activity(uuid, int) to anon, authenticated;

-- ------------------------------------------------- (B) announcement ledger
-- The exactly-once guard. One row per (event, boundary): the boundary
-- work happens only for the caller whose insert lands. Readable by
-- everyone (it is the public record that a boundary was announced);
-- writable by NO client — the definer functions below are the only
-- writers.
create table if not exists public.hackathon_announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  boundary text not null
    check (boundary in ('submissions_closed', 'demo_day', 'voting_closed')),
  post_id uuid references public.feed_posts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (event_id, boundary)
);

alter table public.hackathon_announcements enable row level security;

drop policy if exists "Hackathon announcements are readable by everyone" on public.hackathon_announcements;
create policy "Hackathon announcements are readable by everyone"
  on public.hackathon_announcements for select to anon, authenticated
  using (true);

-- No insert/update/delete policies on purpose: announcements are made
-- by the automation, never by a client.
grant select on public.hackathon_announcements to anon, authenticated;

-- ------------------------------------------------------ (B) prize claims
-- The winner's prize, recorded the moment the reveal fires: one row
-- per member of each winning team. Records only — claiming/delivering
-- the membership happens off this table's back; nothing here touches a
-- subscription or a payment.
create table if not exists public.hackathon_prize_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  team_id uuid not null references public.hackathon_teams(id) on delete cascade,
  project_id uuid not null references public.hackathon_projects(id) on delete cascade,
  prize text not null,
  status text not null default 'pending'
    check (status in ('pending', 'claimed', 'delivered')),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists hackathon_prize_claims_event_idx
  on public.hackathon_prize_claims (event_id);

alter table public.hackathon_prize_claims enable row level security;

-- A claim is visible to its owner and to the event's participants (the
-- winners are public at the reveal; the roster can see who holds one).
drop policy if exists "Prize claims are readable by owner and participants" on public.hackathon_prize_claims;
create policy "Prize claims are readable by owner and participants"
  on public.hackathon_prize_claims for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_hackathon_participant(event_id)
  );

-- No client writes: claims are created by the automation alone.
grant select on public.hackathon_prize_claims to authenticated;

-- ---------------------------------------------------- (B) the core pass
-- The official feed author: the platform's own account, the same one
-- the automated poster (post-mvp-program) publishes as — the feed
-- renders it as the Startup Factory Hub brand.
--   7f591579-b346-4234-a52b-c8d8e38a6f9f

-- Process ONE event against the clock: for every boundary the record
-- says has passed and that has no announcement row yet, win the guard
-- insert, then publish the feed post (and, at the voting close, the
-- winner reveal + prize claims). Quiet no-op when nothing is due.
-- Internal: clients never call this directly (no execute grant) — the
-- tick and hackathon_maybe_announce are its two doors.
create or replace function public.hackathon_process_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ev public.hackathon_events%rowtype;
  v_label text;
  v_link text;
  v_ann_id uuid;
  v_post_id uuid;
  v_top_votes int;
  v_winner_names text;
begin
  select * into ev from public.hackathon_events where id = p_event_id;
  if not found then
    return;
  end if;

  v_label := ev.name || case when ev.city is not null then ' — ' || ev.city else '' end;
  v_link := 'https://startupfactoryhub.com/build-week/' || ev.slug;

  -- Boundary 1 — submissions close: the build locks.
  if now() >= ev.submissions_close_at then
    insert into public.hackathon_announcements (event_id, boundary)
    values (ev.id, 'submissions_closed')
    on conflict (event_id, boundary) do nothing
    returning id into v_ann_id;

    if v_ann_id is not null then
      insert into public.feed_posts (user_id, content, post_type)
      values (
        '7f591579-b346-4234-a52b-c8d8e38a6f9f',
        'Submissions are closed for ' || v_label || '. The builds are locked in — no more edits. Demo Day is next: '
          || to_char(ev.demo_day_at at time zone ev.timezone, 'Dy, Mon FMDD')
          || '. Follow it live in the portal: ' || v_link,
        'announcement'
      )
      returning id into v_post_id;
      update public.hackathon_announcements set post_id = v_post_id where id = v_ann_id;
    end if;
    v_ann_id := null;
    v_post_id := null;
  end if;

  -- Boundary 2 — Demo Day: the teams take the stage.
  if now() >= ev.demo_day_at then
    insert into public.hackathon_announcements (event_id, boundary)
    values (ev.id, 'demo_day')
    on conflict (event_id, boundary) do nothing
    returning id into v_ann_id;

    if v_ann_id is not null then
      insert into public.feed_posts (user_id, content, post_type)
      values (
        '7f591579-b346-4234-a52b-c8d8e38a6f9f',
        'Demo Day is here for ' || v_label || '. The teams take the stage today — come watch the demos and back your favorites. Voting closes '
          || to_char(ev.voting_closes_at at time zone ev.timezone, 'Dy, Mon FMDD')
          || '. Join the room: ' || v_link,
        'announcement'
      )
      returning id into v_post_id;
      update public.hackathon_announcements set post_id = v_post_id where id = v_ann_id;
    end if;
    v_ann_id := null;
    v_post_id := null;
  end if;

  -- Boundary 3 — voting closes: the reveal. Winners are every project
  -- sharing the top vote count (the same rule the lobby's reveal marks
  -- with the Winner badge). The post names them; prize claims are
  -- written for every member of every winning team in the same pass.
  if now() >= ev.voting_closes_at then
    insert into public.hackathon_announcements (event_id, boundary)
    values (ev.id, 'voting_closed')
    on conflict (event_id, boundary) do nothing
    returning id into v_ann_id;

    if v_ann_id is not null then
      select max(c) into v_top_votes
      from (
        select count(*) as c
        from public.hackathon_votes
        where event_id = ev.id
        group by project_id
      ) counts;

      if v_top_votes is not null and v_top_votes > 0 then
        -- Prize claims first: the record exists even if the post text
        -- below were to fail.
        with counts as (
          select project_id, count(*)::int as c
          from public.hackathon_votes
          where event_id = ev.id
          group by project_id
        ),
        top_projects as (
          select project_id from counts
          where c = (select max(c) from counts)
        )
        insert into public.hackathon_prize_claims
          (user_id, event_id, team_id, project_id, prize)
        select
          m.user_id,
          ev.id,
          t.id,
          pj.id,
          '1 year Members Club membership + partner perks — $19,495 total value'
        from top_projects tp
        join public.hackathon_projects pj on pj.id = tp.project_id
        join public.hackathon_teams t on t.id = pj.team_id
        join public.hackathon_team_members m on m.team_id = t.id
        on conflict (event_id, user_id) do nothing;

        select string_agg(txt, ' and ') into v_winner_names
        from (
          select distinct
            'Team ' || t.name || ' with ' || coalesce(nullif(pj.title, ''), 'their project') as txt
          from public.hackathon_votes v
          join public.hackathon_projects pj on pj.id = v.project_id
          join public.hackathon_teams t on t.id = pj.team_id
          where v.event_id = ev.id
          group by t.name, pj.title
          having count(*) = v_top_votes
        ) winners;

        insert into public.feed_posts (user_id, content, post_type)
        values (
          '7f591579-b346-4234-a52b-c8d8e38a6f9f',
          '🏆 Winners revealed for ' || v_label || '! '
            || coalesce(v_winner_names, 'The winning team')
            || ' take the win with ' || v_top_votes || ' votes. The prize: 1 year of Startup Factory Hub membership plus partner perks — $19,495 in total value. Congratulations to every builder who shipped this week. See the winners: '
            || v_link,
          'announcement'
        )
        returning id into v_post_id;
      else
        insert into public.feed_posts (user_id, content, post_type)
        values (
          '7f591579-b346-4234-a52b-c8d8e38a6f9f',
          'Voting is closed for ' || v_label || '. No votes were cast this time — but the week still shipped. Thanks to every builder who took part. Relive it: ' || v_link,
          'announcement'
        )
        returning id into v_post_id;
      end if;

      update public.hackathon_announcements set post_id = v_post_id where id = v_ann_id;
    end if;
  end if;
end;
$$;

revoke execute on function public.hackathon_process_event(uuid) from public;

-- The tick: process every event. One bad event never stops the rest.
create or replace function public.hackathon_announce_tick()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
begin
  for v_event_id in select id from public.hackathon_events loop
    begin
      perform public.hackathon_process_event(v_event_id);
    exception when others then
      raise notice 'hackathon announce tick: event % skipped: %', v_event_id, sqlerrm;
    end;
  end loop;
end;
$$;

revoke execute on function public.hackathon_announce_tick() from public;

-- The portal's door into the same core: called on lobby/home load,
-- idempotent and quiet — it performs any boundary work that is due for
-- this event and returns. This is the fallback that keeps the system
-- autonomous even if the cron job below is ever dropped.
create or replace function public.hackathon_maybe_announce(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.hackathon_process_event(p_event_id);
end;
$$;

grant execute on function public.hackathon_maybe_announce(uuid) to anon, authenticated;

-- ------------------------------------------------------- (B) the schedule
-- pg_cron is enabled and already drives this project's automation
-- (agent-runtime drain, provider-watch): a one-minute tick keeps the
-- announcements on the clock even with zero portal traffic. Guarded,
-- in the project's established pattern — if the scheduler is missing
-- in some environment, the migration still succeeds and the
-- hackathon_maybe_announce fallback above carries the system.
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'hackathon autonomy: pg_cron unavailable, tick schedule skipped: %', sqlerrm;
end;
$$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'hackathon-announce-tick') then
    perform cron.unschedule('hackathon-announce-tick');
  end if;
  perform cron.schedule(
    'hackathon-announce-tick',
    '* * * * *',
    $job$ select public.hackathon_announce_tick(); $job$
  );
exception when others then
  raise notice 'hackathon autonomy: could not schedule hackathon-announce-tick: %', sqlerrm;
end;
$$;

-- One vote per member for an entry of a ranking in the feed.
-- Members read and change only their own vote; totals come from the function.
create table if not exists public.feed_picks (
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  pick smallint not null check (pick between 1 and 50),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.feed_picks enable row level security;

create policy "Members manage their own pick" on public.feed_picks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.feed_picks from anon;
grant select, insert, update, delete on public.feed_picks to authenticated;

create or replace function public.feed_pick_totals(p_post_id uuid)
returns table (pick smallint, votes bigint, mine boolean)
language sql stable security definer set search_path = ''
as $$
  select p.pick, count(*), coalesce(bool_or(p.user_id = (select auth.uid())), false)
  from public.feed_picks p
  where p.post_id = p_post_id
  group by p.pick;
$$;

revoke all on function public.feed_pick_totals(uuid) from public, anon;
grant execute on function public.feed_pick_totals(uuid) to authenticated;

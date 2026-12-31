-- Money: referral balances and withdrawals are written only by the server.
drop policy if exists "Users can insert their own referral account" on public.referral_accounts;
drop policy if exists "Users can update their own referral account" on public.referral_accounts;
drop policy if exists "Users can insert their own payout requests" on public.payout_requests;
drop policy if exists "Users can insert their own payout account" on public.payout_accounts;
drop policy if exists "Users can update their own payout account" on public.payout_accounts;
alter table public.payout_requests add constraint payout_requests_amount_positive check (amount_cents > 0);

-- Storage plans are changed only by the server.
drop policy if exists "Users can insert own storage usage" on public.user_storage_usage;
drop policy if exists "Users can update own storage usage" on public.user_storage_usage;

-- LightPaper search obeys the same rules as the projects themselves.
alter function public.search_lightpaper_projects(text, uuid) security invoker;

-- Internal routines are not for visitors.
revoke execute on function public.hackathon_bot_say(uuid, text) from public, anon, authenticated;
revoke execute on function public.hackathon_process_event(uuid) from public, anon, authenticated;
revoke execute on function public.hackathon_announce_tick() from public, anon, authenticated;
revoke execute on function public.recompute_all_grant_matches() from public, anon, authenticated;
revoke execute on function public.automation_edge_ping(text) from public, anon, authenticated;
revoke execute on function public.expire_past_grants() from public, anon;
revoke execute on function public.recompute_grant_matches(uuid) from public, anon;
grant execute on function public.expire_past_grants() to authenticated;
grant execute on function public.recompute_grant_matches(uuid) to authenticated;

-- Only the person asked can accept a connection.
create or replace function public.guard_connection()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or public.has_role(auth.uid(), 'admin'::public.app_role) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.requester_id = new.addressee_id then
      raise exception 'You cannot connect with yourself';
    end if;
    new.status := 'pending';
    return new;
  end if;
  new.requester_id := old.requester_id;
  new.addressee_id := old.addressee_id;
  if new.status = 'accepted' and old.status is distinct from 'accepted' and auth.uid() <> old.addressee_id then
    raise exception 'Only the other person can accept this connection';
  end if;
  return new;
end $$;
revoke execute on function public.guard_connection() from public, anon, authenticated;
drop trigger if exists guard_connection on public.connections;
create trigger guard_connection before insert or update on public.connections
  for each row execute function public.guard_connection();

-- Whoever receives a message may mark it read, not rewrite it.
revoke update on public.messages from anon, authenticated;
grant update (read) on public.messages to authenticated;

-- Comments carry their real author.
drop policy if exists "Authenticated users can create comments" on public.document_comments;
create policy "Authenticated users can create comments" on public.document_comments
  for insert to authenticated with check (auth.uid() = user_id);

-- Private study groups are joined only by their creator.
drop policy if exists "Users can join groups" on public.study_group_members;
create policy "Users can join groups" on public.study_group_members
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (select 1 from public.study_groups g where g.id = group_id and (g.is_public or g.created_by = auth.uid())));

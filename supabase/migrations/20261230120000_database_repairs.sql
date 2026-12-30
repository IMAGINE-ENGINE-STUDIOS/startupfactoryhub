-- Live room participants: every read failed because its rule calls a function nobody could run.
grant execute on function public.is_live_room_participant(uuid, uuid) to anon, authenticated;

-- Admin-only rules apply to signed-in people. Checked for visitors, they failed the
-- whole request (the partner application form and the partners list among them).
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
    where schemaname = 'public' and roles::text = '{public}'
      and coalesce(qual, with_check) ~ '^\(?has_role\(auth.uid\(\), ''admin''::app_role\)\)?$'
  loop
    execute format('alter policy %I on public.%I to authenticated', p.policyname, p.tablename);
  end loop;
end $$;

-- Accelerator resources: two rules asked each other forever.
create or replace function public.owns_accelerator_resource(p_resource uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accelerator_resources r join accelerator_profiles p on p.id = r.accelerator_id
    where r.id = p_resource and p.user_id = auth.uid());
$$;
revoke execute on function public.owns_accelerator_resource(uuid) from public, anon;
grant execute on function public.owns_accelerator_resource(uuid) to authenticated;
drop policy if exists "Accelerators can manage access for their resources" on public.cohort_resource_access;
create policy "Accelerators can manage access for their resources" on public.cohort_resource_access
  for all to authenticated
  using (public.owns_accelerator_resource(resource_id))
  with check (public.owns_accelerator_resource(resource_id));

-- The site tried to notify the other person from the browser, which the rules
-- refuse, so nobody heard about these. The database does it now.
create or replace function public.notify_other_side()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a uuid; b uuid; who text; heading text; body text; link jsonb;
begin
  if me is null then return new; end if;
  select coalesce(nullif(btrim(full_name), ''), 'A member') into who from profiles_data where user_id = me;
  who := coalesce(who, 'A member');

  if tg_table_name = 'investment_interests' then
    select c.user_id, who || ' is interested in ' || c.name, jsonb_build_object('investor_id', me, 'company_id', c.id)
      into a, body, link from companies c where c.id = new.company_id;
    heading := 'New interest in your startup';
  elsif tg_table_name = 'pitch_meetings' then
    a := new.startup_id; b := new.investor_id;
    link := jsonb_build_object('pitch_meeting_id', new.id, 'scheduled_date', new.scheduled_date);
    if tg_op = 'INSERT' then
      heading := 'New pitch meeting request';
      body := who || ' asked for a pitch meeting on ' || to_char(new.scheduled_date at time zone 'UTC', 'Mon DD, YYYY HH24:MI') || ' UTC';
    elsif new.status is distinct from old.status then
      heading := 'Pitch meeting ' || case new.status when 'scheduled' then 'accepted' else new.status end;
      body := who || ' updated your pitch meeting';
    end if;
  elsif tg_table_name = 'mentoring_sessions' then
    a := new.mentor_id; b := new.mentee_id;
    link := jsonb_build_object('session_id', new.id);
    if new.status is distinct from old.status then
      heading := 'Mentoring session ' || case new.status when 'scheduled' then 'accepted' else new.status end;
      body := who || ' updated your mentoring session';
    end if;
  elsif tg_table_name = 'mentorship_relationships' then
    a := new.mentor_id; b := new.mentee_id;
    link := jsonb_build_object('mentorship_id', new.id);
    if old.status = 'pending' and new.status is distinct from old.status then
      heading := 'Mentorship ' || case new.status when 'active' then 'accepted' else new.status end;
      body := who || ' answered your mentorship ' || case when new.initiated_by = new.mentor_id then 'offer' else 'request' end;
    end if;
  end if;

  if heading is not null then
    insert into notifications (user_id, title, message, type, data)
    select p, heading, body, 'event', link
    from (select distinct unnest(array[a, b]) p) people
    where p is not null and p <> me and exists (select 1 from auth.users u where u.id = p);
  end if;
  return new;
end $$;
revoke execute on function public.notify_other_side() from public, anon, authenticated;
drop trigger if exists notify_investment_interest on public.investment_interests;
create trigger notify_investment_interest after insert on public.investment_interests
  for each row execute function public.notify_other_side();
drop trigger if exists notify_pitch_meeting on public.pitch_meetings;
create trigger notify_pitch_meeting after insert or update of status on public.pitch_meetings
  for each row execute function public.notify_other_side();
drop trigger if exists notify_mentoring_session_status on public.mentoring_sessions;
create trigger notify_mentoring_session_status after update of status on public.mentoring_sessions
  for each row execute function public.notify_other_side();
drop trigger if exists notify_mentorship_answer on public.mentorship_relationships;
create trigger notify_mentorship_answer after update of status on public.mentorship_relationships
  for each row execute function public.notify_other_side();

-- The same index twice slows every write down.
drop index if exists public.idx_lightpaper_projects_updated;
drop index if exists public.idx_post_bookmarks_unique;
drop index if exists public.idx_post_likes_unique;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proconfig is null
      and p.proname in ('company_journey_step', 'grant_blockers', 'match_startup_to_grants', 'score_grant_for_company',
        'trg_grant_matches_company', 'trg_grant_matches_journey', 'trg_grant_matches_new_grant')
  loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;

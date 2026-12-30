-- Who sent a pending mentorship: the mentor (an offer) or the mentee (a request).
-- No foreign key, like mentor_id and mentee_id: old rows of deleted members stay.
alter table public.mentorship_relationships
  add column if not exists initiated_by uuid;

-- Only the mentor's form fills in goals.
update public.mentorship_relationships
set initiated_by = case when goals is null then mentee_id else mentor_id end
where initiated_by is null;

create or replace function public.guard_mentorship_sender()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' then
    new.initiated_by := coalesce(auth.uid(), new.initiated_by);
    return new;
  end if;
  new.initiated_by := old.initiated_by;
  if old.status = 'pending' and new.status = 'active' and auth.uid() = old.initiated_by then
    raise exception 'Only the other side can accept this mentorship';
  end if;
  return new;
end $$;

drop trigger if exists guard_mentorship_sender on public.mentorship_relationships;
create trigger guard_mentorship_sender before insert or update on public.mentorship_relationships
  for each row execute function public.guard_mentorship_sender();

-- Tell the side that did not send it.
create or replace function public.notify_mentorship_request()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  is_offer boolean := new.initiated_by is not distinct from new.mentor_id;
  to_id uuid := case when is_offer then new.mentee_id else new.mentor_id end;
  from_id uuid := case when is_offer then new.mentor_id else new.mentee_id end;
  heading text := case when is_offer then 'New Mentorship Offer' else 'New Mentorship Request' end;
  from_name text; from_avatar text; to_email text; to_name text;
begin
  if new.status <> 'pending' then return new; end if;
  select coalesce(full_name, email), avatar_url into from_name, from_avatar from profiles_data where user_id = from_id;
  select email, coalesce(full_name, email) into to_email, to_name from profiles_data where user_id = to_id;
  from_name := coalesce(from_name, 'A member');
  insert into notifications (user_id, title, message, type)
  values (to_id, heading, from_name || case when is_offer then ' has offered to mentor you' else ' has requested mentorship' end, 'info');
  if to_email is not null then
    perform send_notification_email(
      to_email, heading,
      from_name || case when is_offer then ' has offered to mentor you' else ' has requested mentorship from you' end, 'info',
      from_name, from_avatar, case when is_offer then 'mentor' else 'mentee' end, to_name);
  end if;
  return new;
end $$;

-- Only the official program can give the "official mentor" badge.
-- Members earn it through check_and_grant_official_status(), which stays as it is.

-- 1. The program's record: members can read it, and create it from their own
--    invitation, but not change it. (check_and_grant_official_status runs as
--    the owner and is not affected; admins keep their own policy.)
drop policy if exists "Users can update own status" on public.official_mentor_status;

create or replace function public.guard_official_enrollment()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or public.has_role(auth.uid(), 'admin'::public.app_role) then
    return new;
  end if;
  if not exists (
    select 1
    from public.official_mentor_invitations i
    join auth.users u on lower(u.email) = lower(i.email)
    where i.id = new.invitation_id and u.id = auth.uid() and i.expires_at > now()
  ) then
    raise exception 'A valid invitation is needed to join the official program';
  end if;
  new.profile_completed := false;
  new.email_verified := false;
  new.connection_invited := false;
  new.is_official := false;
  new.referral_commission_rate := 0.25;
  new.granted_at := null;
  return new;
end $$;

drop trigger if exists guard_official_enrollment on public.official_mentor_status;
create trigger guard_official_enrollment before insert on public.official_mentor_status
  for each row execute function public.guard_official_enrollment();

-- 2. The badge on the profile needs that record. This covers public.profiles too,
--    because the view writes to profiles_data.
create or replace function public.guard_official_badge()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if not new.is_official_mentor or auth.uid() is null
     or public.has_role(auth.uid(), 'admin'::public.app_role) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.is_official_mentor and old.user_id = new.user_id then
    return new;
  end if;
  if not exists (select 1 from public.official_mentor_status s where s.user_id = new.user_id and s.is_official) then
    raise exception 'The official badge is given by the official program';
  end if;
  return new;
end $$;

drop trigger if exists guard_official_badge on public.profiles_data;
create trigger guard_official_badge before insert or update on public.profiles_data
  for each row execute function public.guard_official_badge();

-- To undo: drop both triggers and both functions, and create again the policy
-- "Users can update own status" on public.official_mentor_status
-- for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid()).

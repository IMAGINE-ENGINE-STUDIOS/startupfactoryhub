-- An investment recorded by an investor counts toward a startup's funding only
-- after the startup confirms it.
create or replace function public.sync_company_funding_amount()
returns trigger language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  target := case when tg_op = 'DELETE' then old.company_id else new.company_id end;
  if target is not null then
    update companies set funding_amount = (select coalesce(sum(amount), 0) from investments
      where company_id = target and status = 'active' and verified), updated_at = now()
    where id = target;
  end if;
  if tg_op = 'UPDATE' and old.company_id is not null and old.company_id is distinct from new.company_id then
    update companies set funding_amount = (select coalesce(sum(amount), 0) from investments
      where company_id = old.company_id and status = 'active' and verified), updated_at = now()
    where id = old.company_id;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create or replace function public.guard_investment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  owner_id uuid;
  in_cohort boolean;
begin
  if me is null or has_role(me, 'admin'::app_role) then return new; end if;
  if new.company_id is null then new.verified := false; return new; end if;
  select user_id into owner_id from companies where id = new.company_id;
  -- An accelerator's own cohort startup already agreed to the program.
  in_cohort := exists (select 1 from cohort_startups s join accelerator_cohorts c on c.id = s.cohort_id
    join accelerator_profiles p on p.id = c.accelerator_id
    where p.user_id = new.investor_id and s.company_id = new.company_id);
  if tg_op = 'INSERT' then
    new.verified := in_cohort or me = owner_id;
    return new;
  end if;
  if me = owner_id then return new; end if;
  if new.amount is distinct from old.amount or new.company_id is distinct from old.company_id then
    new.verified := in_cohort;
  else
    new.verified := old.verified;
  end if;
  return new;
end $$;
revoke execute on function public.guard_investment() from public, anon, authenticated;
drop trigger if exists guard_investment on public.investments;
create trigger guard_investment before insert or update on public.investments
  for each row execute function public.guard_investment();

create or replace function public.notify_investment_to_confirm()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner_id uuid; company text; who text;
begin
  if new.company_id is null or new.verified or new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.verified is not distinct from new.verified and old.amount is not distinct from new.amount then return new; end if;
  select user_id, name into owner_id, company from companies where id = new.company_id;
  if owner_id is null or owner_id = new.investor_id or not exists (select 1 from auth.users u where u.id = owner_id) then return new; end if;
  select coalesce(nullif(btrim(full_name), ''), 'An investor') into who from profiles_data where user_id = new.investor_id;
  insert into notifications (user_id, title, message, type, data)
  values (owner_id, 'Confirm an investment',
    coalesce(who, 'An investor') || ' recorded an investment of $' || to_char(new.amount, 'FM999,999,999,999') || ' in ' || company || '. Confirm it on your dashboard so it counts toward your funding.',
    'event', jsonb_build_object('investment_id', new.id, 'company_id', new.company_id));
  return new;
end $$;
revoke execute on function public.notify_investment_to_confirm() from public, anon, authenticated;
drop trigger if exists notify_investment_to_confirm on public.investments;
create trigger notify_investment_to_confirm after insert or update on public.investments
  for each row execute function public.notify_investment_to_confirm();

-- The startup's answer.
create or replace function public.answer_investment(p_investment uuid, p_confirm boolean)
returns void language plpgsql security definer set search_path = public as $$
declare inv investments;
begin
  select i.* into inv from investments i join companies c on c.id = i.company_id
    where i.id = p_investment and c.user_id = auth.uid();
  if inv.id is null then raise exception 'Only the startup can answer this investment'; end if;
  if p_confirm then
    update investments set verified = true where id = p_investment;
  else
    update investments set verified = false, status = 'declined' where id = p_investment;
  end if;
  insert into notifications (user_id, title, message, type, data)
  select inv.investor_id, case when p_confirm then 'Investment confirmed' else 'Investment not confirmed' end,
    case when p_confirm then 'The startup confirmed the investment you recorded.' else 'The startup did not confirm the investment you recorded.' end,
    'event', jsonb_build_object('investment_id', inv.id, 'company_id', inv.company_id)
  where exists (select 1 from auth.users u where u.id = inv.investor_id);
end $$;
revoke execute on function public.answer_investment(uuid, boolean) from public, anon;
grant execute on function public.answer_investment(uuid, boolean) to authenticated;

-- What already counts keeps counting.
update public.investments set verified = true where status = 'active' and company_id is not null and not verified;

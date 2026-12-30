-- Lets the person who asked for a booking call it off. Row level security only
-- lets the host change a booking, so until this is applied the site answers
-- "That did not work" when the booker presses Cancel.
create or replace function public.cancel_my_booking(p_booking uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare
  b public.calendar_bookings;
begin
  update public.calendar_bookings
  set status = 'cancelled'
  where id = p_booking and booker_id = auth.uid()
    and status in ('pending', 'confirmed') and scheduled_at > now()
  returning * into b;
  if b.id is null then return false; end if;
  insert into public.notifications (user_id, title, message, type, data)
  values (b.host_id, 'Meeting cancelled',
    b.booker_name || ' cancelled the meeting on ' || to_char(b.scheduled_at, 'Mon DD, YYYY HH24:MI'),
    'warning', jsonb_build_object('booking_id', b.id, 'status', b.status, 'scheduled_at', b.scheduled_at));
  return true;
end $$;
revoke all on function public.cancel_my_booking(uuid) from public, anon;
grant execute on function public.cancel_my_booking(uuid) to authenticated;

-- As it is live today, plus one condition: nobody is told that their own
-- cancellation was "declined".
create or replace function public.notify_calendar_booking_status()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status is distinct from old.status and new.booker_id is not null
     and auth.uid() is distinct from new.booker_id then
    insert into public.notifications (user_id, title, message, type, data)
    values (
      new.booker_id,
      case when new.status = 'confirmed' then 'Meeting confirmed'
           when new.status = 'cancelled' then 'Meeting declined'
           else 'Meeting updated' end,
      case when new.status = 'confirmed' then 'Your meeting request was confirmed for ' || to_char(new.scheduled_at, 'Mon DD, YYYY HH24:MI')
           when new.status = 'cancelled' then 'Your meeting request for ' || to_char(new.scheduled_at, 'Mon DD, YYYY HH24:MI') || ' was declined'
           else 'Your meeting status changed to ' || new.status end,
      case when new.status = 'cancelled' then 'warning' else 'success' end,
      jsonb_build_object('booking_id', new.id, 'status', new.status, 'scheduled_at', new.scheduled_at)
    );
  end if;
  return new;
end $$;

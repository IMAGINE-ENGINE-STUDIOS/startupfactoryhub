-- Hackathon Portal (Build Week) — Step 11: EVENT CLOSED FLAG.
--
-- Founder order (2026-12-15): "Close NY city on the platform with a
-- close banner or tag very neon." (New York's Lovable code expired;
-- the city is closed.)
--
-- One data flag on the event record — is_closed — and the portal
-- follows the record, as it does for everything else: the home event
-- card and the rotating city banner carry a VERY neon CLOSED tag, the
-- closed city's lobby gets a full-width neon CLOSED banner at the
-- top, and new joins are blocked in the UI (the Join button is
-- replaced by the CLOSED tag and the join action refuses). Everything
-- else in a closed lobby — teams, projects, rooms, chat, voting —
-- stays exactly as it is: closing is about new joins only.
--
-- Idempotent: the column add is guarded, and the update simply sets
-- the flag on the New York record (re-running sets it again).

alter table public.hackathon_events
  add column if not exists is_closed boolean not null default false;

update public.hackathon_events
set is_closed = true
where slug = 'holiday-build-new-york-2026';

-- Hackathon Portal (Build Week) — public teams board.
--
-- Step 2 kept hackathon_teams / hackathon_team_members / hackathon_projects
-- readable only by the event's participants (rosters are private). The
-- founder's live test (2026-12-14) found the lobby's Teams section showed
-- nothing at all to a logged-out visitor. The board itself — team names,
-- looking-for-members flags, member COUNTS and the projects' public
-- title/pitch — is showcase material and should be visible to everyone;
-- only rosters and invite codes stay participant-only.
--
-- Same pattern as hackathon_team_counts / hackathon_participant_count:
-- a security-definer RPC that returns only the safe fields, granted to
-- anon + authenticated. No table policies change; no roster data leaks
-- (no user ids, no member rows, no invite_code column in the result).

create or replace function public.hackathon_public_teams(p_event_id uuid)
returns table (
  team_id uuid,
  name text,
  looking_for_members boolean,
  member_count int,
  project_title text,
  project_pitch text
)
language sql
security definer
set search_path = public
stable
as $$
  select
    t.id,
    t.name,
    t.looking_for_members,
    (select count(*)::int from public.hackathon_team_members m
      where m.team_id = t.id),
    p.title,
    p.pitch
  from public.hackathon_teams t
  left join public.hackathon_projects p on p.team_id = t.id
  where t.event_id = p_event_id
  order by t.created_at asc;
$$;

grant execute on function public.hackathon_public_teams(uuid) to anon, authenticated;

-- Hackathon Portal (Build Week) — Step 10: TEAM CHAT + GENIUS BOT.
--
-- Founder order (2026-12-15): "allow teams to chat in the platform on
-- the team profile. Add a chat bot."
--
-- Each team gets ONE private chat, living on its team profile in the
-- lobby. Only the team's own members can read or post (RLS below, via
-- Step 2's is_hackathon_team_member helper). History is append-only:
-- there are deliberately no UPDATE/DELETE policies.
--
-- The bot is GENIUS (the platform's brand word — never any other name)
-- and lives ENTIRELY in the database: bot rows are ordinary messages
-- with user_id null and is_bot true, written by security-definer
-- trigger functions, so the bot answers even when no client is online:
--   * a team is created        → Genius posts the welcome message;
--   * a member row lands       → Genius notes "X joined the team";
--   * a member posts a /command → Genius replies (/help, /schedule,
--     /prize, /code; anything else gets a pointer to /help).
-- The command trigger only ever fires on human messages (is_bot =
-- false), so the bot can never reply to itself — no loops.
--
-- /schedule and /code read the EVENT RECORD (the same record the whole
-- portal runs on): edit the record and the bot's answers follow.

create table if not exists public.hackathon_team_messages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.hackathon_teams(id) on delete cascade,
  event_id uuid not null references public.hackathon_events(id) on delete cascade,
  -- The author. Null exactly for bot rows (is_bot = true).
  user_id uuid references auth.users(id) on delete cascade,
  is_bot boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists hackathon_team_messages_team_idx
  on public.hackathon_team_messages (team_id, created_at);

alter table public.hackathon_team_messages enable row level security;

-- ------------------------------------------------------------- policies
-- Read: only members of THAT team (Step 2's definer helper, so the
-- policy never recurses into the members table).
drop policy if exists "Team members can read their team chat" on public.hackathon_team_messages;
create policy "Team members can read their team chat"
  on public.hackathon_team_messages for select to authenticated
  using (public.is_hackathon_team_member(team_id));

-- Write: a member posts ONLY as themselves, ONLY a human message,
-- ONLY into a team they belong to. Bot rows come from the definer
-- triggers below — no client can forge one (is_bot must be false here).
drop policy if exists "Team members can post as themselves" on public.hackathon_team_messages;
create policy "Team members can post as themselves"
  on public.hackathon_team_messages for insert to authenticated
  with check (
    user_id = auth.uid()
    and is_bot = false
    and public.is_hackathon_team_member(team_id)
  );

-- No update/delete policies on purpose: chat history is append-only.

grant select, insert on public.hackathon_team_messages to authenticated;

-- ------------------------------------------------------ event_id stamp
-- event_id is denormalized for the realtime filter and the bot's
-- schedule lookups; this stamp derives it from the team row itself, so
-- no client (and no bot function) can ever write a wrong one.

create or replace function public.hackathon_team_message_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select event_id into new.event_id
  from public.hackathon_teams where id = new.team_id;
  if new.event_id is null then
    raise exception 'Team not found';
  end if;
  return new;
end;
$$;

drop trigger if exists hackathon_team_messages_stamp on public.hackathon_team_messages;
create trigger hackathon_team_messages_stamp
  before insert on public.hackathon_team_messages
  for each row execute function public.hackathon_team_message_stamp();

revoke execute on function public.hackathon_team_message_stamp() from public;

-- ------------------------------------------------------------- the bot
-- Every bot insert goes through this one helper, so the bot's shape
-- (user_id null, is_bot true) exists in exactly one place.

create or replace function public.hackathon_bot_say(p_team_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
begin
  v_event := public.hackathon_event_of_team(p_team_id);
  if v_event is null then
    return;
  end if;
  insert into public.hackathon_team_messages (team_id, event_id, user_id, is_bot, body)
  values (p_team_id, v_event, null, true, p_body);
end;
$$;

revoke execute on function public.hackathon_bot_say(uuid, text) from public;

-- (a) A new team gets its welcome the moment it exists.
create or replace function public.hackathon_bot_team_welcome()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.hackathon_bot_say(
    new.id,
    'Welcome to ' || new.name || '! This is your team''s private chat — only your teammates can see it. '
      || 'I''m Genius, your team bot. Try /help for commands, /schedule for the week''s times, '
      || '/prize for the prize, and /code for your Lovable code.'
  );
  return new;
end;
$$;

drop trigger if exists hackathon_teams_bot_welcome on public.hackathon_teams;
create trigger hackathon_teams_bot_welcome
  after insert on public.hackathon_teams
  for each row execute function public.hackathon_bot_team_welcome();

revoke execute on function public.hackathon_bot_team_welcome() from public;

-- (b) A member row lands → the bot notes the arrival (display name from
-- the member's public profile; a plain line when no name is on file).
create or replace function public.hackathon_bot_member_joined()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  select full_name into v_name
  from public.profiles where user_id = new.user_id;
  perform public.hackathon_bot_say(
    new.team_id,
    case
      when v_name is not null and btrim(v_name) <> ''
        then v_name || ' joined the team'
      else 'A new builder joined the team'
    end
  );
  return new;
end;
$$;

drop trigger if exists hackathon_team_members_bot_joined on public.hackathon_team_members;
create trigger hackathon_team_members_bot_joined
  after insert on public.hackathon_team_members
  for each row execute function public.hackathon_bot_member_joined();

revoke execute on function public.hackathon_bot_member_joined() from public;

-- (c) Commands. Fires ONLY on human messages whose body starts with
-- '/' (see the trigger's WHEN clause) — bot rows never reach this
-- function, so a reply can never trigger another reply.
create or replace function public.hackathon_bot_command()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cmd text;
  v_reply text;
  ev public.hackathon_events%rowtype;
  v_fmt constant text := 'Dy, Mon FMDD, HH12:MI AM';
begin
  v_cmd := lower(split_part(btrim(new.body), ' ', 1));

  if v_cmd = '/help' then
    v_reply :=
      'Here''s what I can do: /help — this list. /schedule — the week''s times. '
      || '/prize — what the winners get. /code — your Lovable instructions and code. '
      || 'Anything else you type is just chat with your team.';
  elsif v_cmd in ('/schedule', '/prize', '/code') then
    select * into ev from public.hackathon_events where id = new.event_id;
    if not found then
      return new;
    end if;
    if v_cmd = '/schedule' then
      v_reply :=
        'Schedule for ' || ev.name || ' (times in ' || ev.timezone || '): '
        || 'Build Week begins ' || to_char(ev.starts_at at time zone ev.timezone, v_fmt)
        || ' · Submissions close ' || to_char(ev.submissions_close_at at time zone ev.timezone, v_fmt)
        || ' · Demo Day ' || to_char(ev.demo_day_at at time zone ev.timezone, v_fmt)
        || ' · Voting closes ' || to_char(ev.voting_closes_at at time zone ev.timezone, v_fmt) || '.';
    elsif v_cmd = '/prize' then
      v_reply :=
        'The prize: 1 year Members Club membership + partner perks — $19,495 total value, '
        || 'for every member of the winning team.';
    else -- /code
      if ev.lovable_code is not null then
        v_reply :=
          'Your Lovable perk: a free Pro Plan 1 (100 credits). Go to lovable.dev, tap "Get started" '
          || 'to create an account (or open Settings → Plans & Credits), pick Pro Plan 1 monthly, '
          || 'and enter this code at checkout: ' || ev.lovable_code
          || '. Keep the code inside the event — participants only.';
      else
        v_reply :=
          'Your city''s Lovable code is still locked — it appears here the moment it is set on your event.';
      end if;
    end if;
  else
    v_reply := 'I don''t know that command yet. Type /help to see what I can do.';
  end if;

  perform public.hackathon_bot_say(new.team_id, v_reply);
  return new;
end;
$$;

drop trigger if exists hackathon_team_messages_bot_command on public.hackathon_team_messages;
create trigger hackathon_team_messages_bot_command
  after insert on public.hackathon_team_messages
  for each row
  when (new.is_bot = false and new.body like '/%')
  execute function public.hackathon_bot_command();

revoke execute on function public.hackathon_bot_command() from public;

-- ------------------------------------------------------------ realtime
-- The chat table joins the realtime publication (Step 9's guarded
-- pattern): members hear their own team's messages live (realtime
-- honors RLS, so the socket can never leak another team's chat), and
-- the client's 30-second poll covers everyone regardless.

do $$
begin
  alter publication supabase_realtime add table public.hackathon_team_messages;
exception when others then
  raise notice 'hackathon team chat: realtime add hackathon_team_messages skipped: %', sqlerrm;
end;
$$;

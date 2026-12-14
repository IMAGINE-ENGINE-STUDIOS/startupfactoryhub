-- Hackathon Portal (Build Week) — GitHub OAuth upgrade: verified handles.
--
-- Builds on Step 3 (20261214020000_hackathon_github.sql), which added
-- hackathon_participants.github_username as a self-declared, typed-in
-- handle. The founder has since enabled the GitHub provider in Supabase
-- Auth, so the lobby now offers a real "Connect GitHub" button
-- (supabase.auth.linkIdentity): GitHub itself confirms who the member
-- is, and the login it reports is stored in github_username with this
-- flag set. A typed-in handle keeps the flag false, so rosters and
-- project pages can mark OAuth handles as verified by GitHub and typed
-- ones as unverified.
--
-- No policy changes: Step 3's own-row UPDATE policy ("Members can update
-- their own participant row") already covers writing this column on the
-- member's own row, and the flag is only ever written by that same
-- client flow alongside the handle.

alter table public.hackathon_participants
  add column if not exists github_verified boolean not null default false;

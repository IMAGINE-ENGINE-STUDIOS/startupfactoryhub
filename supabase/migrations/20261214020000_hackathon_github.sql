-- Hackathon Portal (Build Week) — Step 3: GitHub connect + repo activity.
--
-- Builds on Step 1 (20261214000000_hackathon_portal.sql) and Step 2
-- (20261214010000_hackathon_teams_projects.sql).
--
-- Two data additions, both self-serve (no admin approval anywhere):
--   * hackathon_projects.repo_url — the team's GitHub repo, pasted by any
--     team member in the project editor. The existing Step 2 policies
--     already let team members update their own project row, so no policy
--     change is needed for this column. The client validates the repo live
--     against the public GitHub API before saving; activity (commits,
--     contributors) is read client-side from api.github.com and only
--     exists for PUBLIC repos — a private repo keeps its link, it just
--     shows no activity. No GitHub token is stored anywhere.
--   * hackathon_participants.github_username — a participant's own GitHub
--     handle, shown next to their name on team rosters and project pages.
--     Step 1 granted participants select/insert/delete on their own row
--     but no UPDATE — this migration adds the update grant and an
--     own-row-only UPDATE policy so a member can set (or clear) their
--     handle and nothing else about anyone else.
--
-- Why a pasted handle and not one-click GitHub OAuth: the project has no
-- GitHub OAuth app / Supabase GitHub provider enabled (the only GitHub
-- integration in the repo, the imagine-github edge function, is an
-- admin-only sync with a server-held token). A verified one-click connect
-- needs a GitHub OAuth app created and the GitHub provider enabled in
-- Supabase Auth — a founder/dashboard step. Until then the handle is
-- self-declared and the client checks the account exists on GitHub.

alter table public.hackathon_projects
  add column if not exists repo_url text;

alter table public.hackathon_participants
  add column if not exists github_username text;

-- A member can update ONLY their own participant row (set/clear their
-- GitHub handle). The with check pins user_id to the caller, so the row
-- can never be reassigned to someone else.
drop policy if exists "Members can update their own participant row" on public.hackathon_participants;
create policy "Members can update their own participant row"
  on public.hackathon_participants for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant update on public.hackathon_participants to authenticated;

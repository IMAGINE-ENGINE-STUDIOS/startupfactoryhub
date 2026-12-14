-- Hackathon Portal (Build Week) — Step 5: team 3D model.
--
-- Builds on Step 2 (20261214010000_hackathon_teams_projects.sql):
-- hackathon_projects gains the team's own 3D model link. The project
-- editor (team members only, under Step 2's existing policies — no
-- policy change needed) saves a public .glb URL; the project page
-- renders it with the platform's <model-viewer> stack in 3D + AR.
-- The starter Model Library itself is catalog data in the app
-- (src/lib/modelLibrary.ts), not a table.

alter table public.hackathon_projects
  add column if not exists model_url text;

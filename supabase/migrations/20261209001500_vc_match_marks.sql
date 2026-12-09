-- VC match marks: when the team has already introduced a startup to a fund,
-- the match in the Admin VC Networks tab is marked "Introduced". A row in
-- this table means the introduction was made for that company + network.
-- Admins manage the marks from the VC Networks tab; the service role has
-- full access.

create table if not exists public.vc_match_marks (
  company_id uuid not null references public.companies(id) on delete cascade,
  network_id text not null,
  created_at timestamptz not null default now(),
  primary key (company_id, network_id)
);

alter table public.vc_match_marks enable row level security;

drop policy if exists "Admins can read vc match marks" on public.vc_match_marks;
create policy "Admins can read vc match marks"
  on public.vc_match_marks
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can insert vc match marks" on public.vc_match_marks;
create policy "Admins can insert vc match marks"
  on public.vc_match_marks
  for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can delete vc match marks" on public.vc_match_marks;
create policy "Admins can delete vc match marks"
  on public.vc_match_marks
  for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Service role full access to vc match marks" on public.vc_match_marks;
create policy "Service role full access to vc match marks"
  on public.vc_match_marks
  for all
  to service_role
  using (true)
  with check (true);

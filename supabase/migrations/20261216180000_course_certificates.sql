-- SFH course certificates — founder order 2026-12-16.
-- SFH issues its OWN certificate when a member completes 100% of an embedded
-- course in the Learn tab. Public verification by exact certificate ID only
-- (security-definer RPC, limited fields — no public table listing).

create table if not exists public.course_certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_id text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_name text not null,
  course_key text not null,
  course_title text not null,
  source_name text not null,
  lessons_completed int not null,
  total_hours numeric not null,
  xp_earned int not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_key)
);

alter table public.course_certificates enable row level security;

drop policy if exists "owners read own certificates" on public.course_certificates;
create policy "owners read own certificates"
  on public.course_certificates for select
  using (auth.uid() = user_id);

drop policy if exists "owners insert own certificates" on public.course_certificates;
create policy "owners insert own certificates"
  on public.course_certificates for insert
  with check (auth.uid() = user_id);

create or replace function public.verify_certificate(p_certificate_id text)
returns table (
  member_name text,
  course_title text,
  source_name text,
  issued_at timestamptz,
  total_hours numeric,
  xp_earned int,
  lessons_completed int
)
language sql
security definer
set search_path = public
as $$
  select member_name, course_title, source_name, issued_at, total_hours, xp_earned, lessons_completed
  from public.course_certificates
  where certificate_id = p_certificate_id
  limit 1;
$$;

grant execute on function public.verify_certificate(text) to anon, authenticated;

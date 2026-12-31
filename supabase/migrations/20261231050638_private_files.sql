-- A pitch deck is public only when its owner says so. Resumes and study room
-- files are for the people involved. The site opens them with signed links.
alter table public.companies add column if not exists pitch_deck_public boolean not null default false;

create or replace function public.can_open_deck(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from companies c where c.user_id = auth.uid() and c.id::text = split_part(p_name, '/', 1))
    or split_part(p_name, '/', 1) = auth.uid()::text
    or has_role(auth.uid(), 'admin'::app_role)
    or exists (select 1 from companies c where c.pitch_deck_public and position(p_name in c.pitch_deck_url) > 0)
    -- Startups listed for investors on the public pages.
    or exists (select 1 from pre_profiles p where position(p_name in p.pitch_deck_url) > 0)
    -- An accelerator and the startups of its own cohorts.
    or exists (select 1 from cohort_startups s join accelerator_cohorts ac on ac.id = s.cohort_id
      join accelerator_profiles ap on ap.id = ac.accelerator_id
      where ap.user_id = auth.uid() and s.company_id::text = split_part(p_name, '/', 1));
$$;
revoke execute on function public.can_open_deck(text) from public;
grant execute on function public.can_open_deck(text) to anon, authenticated;

create or replace function public.can_open_resume(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
    or has_role(auth.uid(), 'admin'::app_role)
    -- Whoever posted the job the resume was sent to.
    or exists (select 1 from job_applications a join jobs j on j.id = a.job_id join companies c on c.id = j.company_id
      where c.user_id = auth.uid() and position(p_name in a.resume_url) > 0)
    or exists (select 1 from public_job_applications a join jobs j on j.id = a.job_id join companies c on c.id = j.company_id
      where c.user_id = auth.uid() and position(p_name in a.resume_url) > 0);
$$;
revoke execute on function public.can_open_resume(text) from public, anon;
grant execute on function public.can_open_resume(text) to authenticated;

drop policy if exists "Users can view pitch decks" on storage.objects;
drop policy if exists "Pitch decks open to their owner or when made public" on storage.objects;
create policy "Pitch decks open to their owner or when made public" on storage.objects
  for select to anon, authenticated using (bucket_id = 'pitch-decks' and public.can_open_deck(name));

drop policy if exists "Resumes open to their owner and the job poster" on storage.objects;
create policy "Resumes open to their owner and the job poster" on storage.objects
  for select to authenticated using (bucket_id = 'public-resumes' and public.can_open_resume(name));

drop policy if exists "Members can see study room banners" on storage.objects;
create policy "Members can see study room banners" on storage.objects
  for select to authenticated using (bucket_id = 'study-room-files' and (storage.foldername(name))[1] = 'banners');

-- The three file stores are private; the site opens their files with signed links.
update storage.buckets set public = false where id in ('pitch-decks', 'public-resumes', 'study-room-files');

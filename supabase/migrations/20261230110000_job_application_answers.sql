-- Lets a company answer the members who apply to its jobs.
-- There was no update rule, so accepting or rejecting changed no row while the
-- page reported success; only applicants from the public link could be answered.
drop policy if exists "Company owners can answer applications for their jobs" on public.job_applications;
create policy "Company owners can answer applications for their jobs"
  on public.job_applications for update to authenticated
  using (job_id in (select j.id from public.jobs j join public.companies c on c.id = j.company_id where c.user_id = (select auth.uid())))
  with check (job_id in (select j.id from public.jobs j join public.companies c on c.id = j.company_id where c.user_id = (select auth.uid())));

-- The answer is all they may change; the application itself stays as it was sent.
revoke update on public.job_applications from anon, authenticated;
grant update (status) on public.job_applications to authenticated;

-- Two triggers ran the same function, so each public application counted twice.
drop trigger if exists on_public_job_application_created on public.public_job_applications;

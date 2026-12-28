-- /invest-ignition data layer (founder order 2026-12-28):
-- 1) Seed the Aerospace cohort's two deck-verified revenue companies
--    (MoboKey, LuftCar) with the revenue category + their deck statements.
-- 2) Pre-profile rows for them (claimable at login, like the Ignition 85).
-- 3) get_invest_showcase(): the ONLY read path for the /invest-ignition page.
--    Security definer; returns rows ONLY to signed-in investors or admins
--    (checked server-side via has_role). Claimed companies come from
--    companies.revenue_generating; unclaimed applicants from pre_profiles
--    with revenue_category='revenue_generating' (claimed ones are excluded —
--    their live company row represents them). No hardcoded lists: any
--    company that receives the Revenue Generating check appears here.

UPDATE public.public_cohort_applications
SET revenue_category = 'revenue_generating', has_revenue = true,
    revenue_note = '$1.0M+ Revenue to date (USD) — 10,000+ devices, 500+ clients (deck)'
WHERE cohort_id = '21bbf578-1347-43f8-bc56-d31fbd4af03d' AND startup_name ILIKE '%mobokey%';

UPDATE public.public_cohort_applications
SET revenue_category = 'revenue_generating', has_revenue = true,
    revenue_note = '19-vehicle purchase order; LuftPAATH SaaS engagement with FDOT/TxDOT; AdventHealth LOI; $2M previously raised (deck)'
WHERE cohort_id = '21bbf578-1347-43f8-bc56-d31fbd4af03d' AND startup_name ILIKE '%luftcar%';

INSERT INTO public.pre_profiles (email, startup_name, founder_name, industry, stage, website, pitch_deck_url, video_pitch_url, description, revenue_category, revenue_note, application_id)
SELECT a.email, a.startup_name, a.founder_name, a.industry, 'mvp'::company_stage, a.website, a.pitch_deck_url, a.video_pitch_url, a.why_applying, 'revenue_generating',
       CASE WHEN a.startup_name ILIKE '%mobokey%'
            THEN '$1.0M+ Revenue to date (USD) — 10,000+ devices, 500+ clients (deck)'
            ELSE '19-vehicle purchase order; LuftPAATH SaaS engagement with FDOT/TxDOT; AdventHealth LOI; $2M previously raised (deck)' END,
       a.id
FROM public.public_cohort_applications a
WHERE a.cohort_id = '21bbf578-1347-43f8-bc56-d31fbd4af03d'
  AND (a.startup_name ILIKE '%mobokey%' OR a.startup_name ILIKE '%luftcar%')
ON CONFLICT (email) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_invest_showcase()
RETURNS TABLE (
  source text,
  company_id uuid,
  user_id uuid,
  name text,
  founder_name text,
  industry text,
  stage text,
  website text,
  pitch_deck_url text,
  description text,
  logo_url text,
  revenue_note text,
  revenue_rank int,
  cohort_name text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM (
    SELECT
      'company'::text AS source,
      c.id AS company_id,
      c.user_id AS user_id,
      c.name AS name,
      app.founder_name AS founder_name,
      c.industry AS industry,
      c.stage::text AS stage,
      c.website AS website,
      c.pitch_deck_url AS pitch_deck_url,
      c.description AS description,
      c.logo_url AS logo_url,
      app.revenue_note AS revenue_note,
      app.revenue_rank AS revenue_rank,
      coh.name AS cohort_name
    FROM public.companies c
    LEFT JOIN LATERAL (
      SELECT a.founder_name, a.revenue_note, a.revenue_rank, a.cohort_id
      FROM public.public_cohort_applications a
      JOIN auth.users u ON lower(u.email) = lower(a.email)
      WHERE u.id = c.user_id AND a.revenue_category = 'revenue_generating'
      ORDER BY a.revenue_rank NULLS LAST
      LIMIT 1
    ) app ON true
    LEFT JOIN  public.accelerator_cohorts coh ON coh.id = app.cohort_id
    WHERE c.revenue_generating = true
      AND auth.uid() IS NOT NULL
      AND (public.has_role(auth.uid(), 'investor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))

    UNION ALL

    SELECT
      'pre_profile'::text AS source,
      NULL::uuid AS company_id,
      NULL::uuid AS user_id,
      pp.startup_name AS name,
      pp.founder_name AS founder_name,
      pp.industry AS industry,
      pp.stage::text AS stage,
      pp.website AS website,
      pp.pitch_deck_url AS pitch_deck_url,
      pp.description AS description,
      NULL::text AS logo_url,
      pp.revenue_note AS revenue_note,
      app.revenue_rank AS revenue_rank,
      coh.name AS cohort_name
    FROM public.pre_profiles pp
    LEFT JOIN public.public_cohort_applications app ON app.id = pp.application_id
    LEFT JOIN  public.accelerator_cohorts coh ON coh.id = app.cohort_id
    WHERE pp.revenue_category = 'revenue_generating'
      AND pp.claimed_at IS NULL
      AND auth.uid() IS NOT NULL
      AND (public.has_role(auth.uid(), 'investor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
  ) s
  ORDER BY s.revenue_rank NULLS LAST, s.name;
$$;

REVOKE ALL ON FUNCTION public.get_invest_showcase() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_invest_showcase() TO authenticated;

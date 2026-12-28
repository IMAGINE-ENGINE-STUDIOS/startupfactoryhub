-- /invest-ignition v2 (founder order 2026-12-28 02:14 ET): the portal shows
-- THREE categories — Revenue Generating, Traction, Idea.
--   revenue_generating: the verified check (companies.revenue_generating or
--     an application categorized revenue_generating, deck-verified).
--   traction: applications categorized paying_traction (paying customers,
--     no verified revenue amount).
--   idea: cohort applicants at idea stage (pre-profile stage = 'idea', or a
--     claimed company at idea stage with a cohort application on file) that
--     are not in the two categories above.
-- Category precedence: revenue_generating > traction > idea. Same investor /
-- admin gate as v1. Everything still derives from the data — no lists.

DROP FUNCTION IF EXISTS public.get_invest_showcase();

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
  cohort_name text,
  category text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM (
    -- Claimed companies: category from their application (or the RG check)
    SELECT
      'company'::text AS x_source, c.id AS x_company_id, c.user_id AS x_user_id, c.name AS x_name, app.founder_name AS x_founder_name, c.industry AS x_industry,
      c.stage::text AS x_stage, c.website AS x_website, c.pitch_deck_url AS x_pitch_deck_url, c.description AS x_description, c.logo_url AS x_logo_url,
      app.revenue_note AS x_revenue_note, app.revenue_rank AS x_revenue_rank, coh.name AS x_cohort_name,
      CASE
        WHEN c.revenue_generating OR app.revenue_category = 'revenue_generating' THEN 'revenue_generating'
        WHEN app.revenue_category = 'paying_traction' THEN 'traction'
        ELSE 'idea'
      END AS x_category
    FROM public.companies c
    JOIN LATERAL (
      SELECT a.founder_name, a.revenue_note, a.revenue_rank, a.cohort_id, a.revenue_category
      FROM public.public_cohort_applications a
      JOIN auth.users u ON lower(u.email) = lower(a.email)
      WHERE u.id = c.user_id
      ORDER BY CASE a.revenue_category WHEN 'revenue_generating' THEN 0 WHEN 'paying_traction' THEN 1 ELSE 2 END,
               a.revenue_rank NULLS LAST
      LIMIT 1
    ) app ON true
    LEFT JOIN public.accelerator_cohorts coh ON coh.id = app.cohort_id
    WHERE (c.revenue_generating = true
           OR app.revenue_category IN ('revenue_generating', 'paying_traction')
           OR c.stage = 'idea')
      AND auth.uid() IS NOT NULL
      AND (public.has_role(auth.uid(), 'investor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))

    UNION ALL

    -- Unclaimed applicants from their pre-profiles
    SELECT
      'pre_profile'::text AS x_source, NULL::uuid AS x_company_id, NULL::uuid AS x_user_id, pp.startup_name AS x_name, pp.founder_name AS x_founder_name, pp.industry AS x_industry,
      pp.stage::text AS x_stage, pp.website AS x_website, pp.pitch_deck_url AS x_pitch_deck_url, pp.description AS x_description, NULL::text AS x_logo_url,
      pp.revenue_note AS x_revenue_note, app.revenue_rank AS x_revenue_rank, coh.name AS x_cohort_name,
      CASE
        WHEN pp.revenue_category = 'revenue_generating' THEN 'revenue_generating'
        WHEN pp.revenue_category = 'paying_traction' THEN 'traction'
        ELSE 'idea'
      END AS x_category
    FROM public.pre_profiles pp
    LEFT JOIN public.public_cohort_applications app ON app.id = pp.application_id
    LEFT JOIN public.accelerator_cohorts coh ON coh.id = app.cohort_id
    WHERE pp.claimed_at IS NULL
      AND (pp.revenue_category IN ('revenue_generating', 'paying_traction') OR pp.stage = 'idea')
      AND auth.uid() IS NOT NULL
      AND (public.has_role(auth.uid(), 'investor'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
  ) s
  ORDER BY CASE s.x_category WHEN 'revenue_generating' THEN 0 WHEN 'traction' THEN 1 ELSE 2 END,
           s.x_revenue_rank NULLS LAST, s.x_name;
$$;

REVOKE ALL ON FUNCTION public.get_invest_showcase() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_invest_showcase() TO authenticated;


-- 1. A graduate that has no account on the platform can be added to an accelerator's portfolio.
ALTER TABLE public.cohort_startups ALTER COLUMN company_id DROP NOT NULL;

-- 2. The funding an accelerator gives a startup it accepted is recorded as an investment.
--    Today the insert is refused, because only the role "investor" may insert.
DROP POLICY IF EXISTS "Accelerators record cohort investments" ON public.investments;
CREATE POLICY "Accelerators record cohort investments" ON public.investments
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = investor_id
  AND source = 'accelerator'
  AND EXISTS (
    SELECT 1
    FROM public.cohort_startups s
    JOIN public.accelerator_cohorts c ON c.id = s.cohort_id
    JOIN public.accelerator_profiles p ON p.id = c.accelerator_id
    WHERE p.user_id = auth.uid() AND s.company_id = investments.company_id
  )
);


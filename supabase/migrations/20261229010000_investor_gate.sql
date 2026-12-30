-- /invest-ignition pre-entry gate: investor profile + signed agreement.
-- One row per user; the portal (get_invest_showcase) is only called by the
-- client once status = 'signed'. Owner-only RLS — no public/admin access.
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.investor_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  investor_legal_name text,
  entity_form text,
  org_state text,
  principal_address text,
  signer_name text,
  signer_title text,
  notices_email text,
  signature_image text,
  signed_contract_html text,
  status text NOT NULL DEFAULT 'profile' CHECK (status IN ('profile', 'signed')),
  profile_completed_at timestamptz,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.investor_agreements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "investor_agreements_select_own" ON public.investor_agreements;
CREATE POLICY "investor_agreements_select_own"
  ON public.investor_agreements FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "investor_agreements_insert_own" ON public.investor_agreements;
CREATE POLICY "investor_agreements_insert_own"
  ON public.investor_agreements FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "investor_agreements_update_own" ON public.investor_agreements;
CREATE POLICY "investor_agreements_update_own"
  ON public.investor_agreements FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admin read (Amendment 5): admins can list/open every signed agreement in
-- the Admin Dashboard. Same has_role pattern as the platform's other admin
-- policies (e.g. village_purchases). No other non-owner access exists.
DROP POLICY IF EXISTS "investor_agreements_select_admin" ON public.investor_agreements;
CREATE POLICY "investor_agreements_select_admin"
  ON public.investor_agreements FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

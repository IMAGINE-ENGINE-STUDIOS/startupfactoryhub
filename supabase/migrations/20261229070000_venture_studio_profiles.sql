-- Venture Studio Projects (founder order 2026-12-29): startup profiles for the
-- studio's own ventures — Beyond Hardware + Lightware Technologies as claimable
-- pre-profiles (same mechanism as the Ignition 85), Wonderlands World finished
-- on its existing company row. All three carry the "Venture Studio Project" tag.
-- Applied live via Management API SQL on 2026-12-29; this file is the repo record.

-- 1) pre_profiles learn logo + tags, and the claim engine carries them into the
--    company it creates (Ignition pre-profiles leave both empty, so their
--    behaviour is unchanged).
ALTER TABLE public.pre_profiles
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.apply_pre_profile_claim(p_user_id uuid, p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pp public.pre_profiles%ROWTYPE;
  v_company_id uuid;
  v_rg boolean;
BEGIN
  SELECT * INTO pp FROM public.pre_profiles WHERE email = lower(p_email);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;
  IF pp.claimed_by IS NOT NULL AND pp.claimed_by <> p_user_id THEN
    RETURN jsonb_build_object('status', 'claimed_by_other');
  END IF;

  v_rg := pp.revenue_category = 'revenue_generating';

  SELECT id INTO v_company_id FROM public.companies WHERE user_id = p_user_id ORDER BY created_at LIMIT 1;
  IF v_company_id IS NULL THEN
    INSERT INTO public.companies (user_id, name, description, industry, stage, website, pitch_deck_url, revenue_generating, logo_url, tags)
    VALUES (p_user_id, pp.startup_name, pp.description, pp.industry, pp.stage, pp.website, pp.pitch_deck_url, v_rg, pp.logo_url, coalesce(pp.tags, '{}'))
    RETURNING id INTO v_company_id;
  ELSE
    UPDATE public.companies c SET
      name = CASE WHEN coalesce(c.name, '') = '' THEN pp.startup_name ELSE c.name END,
      description = CASE WHEN coalesce(c.description, '') = '' THEN pp.description ELSE c.description END,
      industry = CASE WHEN coalesce(c.industry, '') = '' THEN pp.industry ELSE c.industry END,
      website = CASE WHEN coalesce(c.website, '') = '' THEN pp.website ELSE c.website END,
      pitch_deck_url = CASE WHEN coalesce(c.pitch_deck_url, '') = '' THEN pp.pitch_deck_url ELSE c.pitch_deck_url END,
      logo_url = CASE WHEN coalesce(c.logo_url, '') = '' THEN pp.logo_url ELSE c.logo_url END,
      tags = (SELECT coalesce(array_agg(DISTINCT t), '{}') FROM unnest(coalesce(c.tags, '{}') || coalesce(pp.tags, '{}')) AS t),
      revenue_generating = c.revenue_generating OR v_rg
    WHERE c.id = v_company_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = p_user_id) THEN
    INSERT INTO public.profiles (user_id, email, full_name) VALUES (p_user_id, lower(p_email), pp.founder_name);
  ELSE
    UPDATE public.profiles SET full_name = pp.founder_name
    WHERE user_id = p_user_id AND coalesce(full_name, '') = '';
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, 'startup'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  UPDATE public.pre_profiles
  SET claimed_by = p_user_id, claimed_at = now(), claimed_company_id = v_company_id, updated_at = now()
  WHERE id = pp.id;

  RETURN jsonb_build_object('status', 'claimed', 'company_id', v_company_id);
END;
$$;

REVOKE ALL ON FUNCTION public.apply_pre_profile_claim(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.apply_pre_profile_claim(uuid, text) FROM anon, authenticated;

-- 2) Wonderlands World — finish the existing company row (owner: Ricardo Font).
UPDATE public.companies SET
  description = 'Wonderlands World is an outdoor-living platform and design company based in Orlando, Florida. Pools, spas, outdoor kitchens and complete backyard projects are designed on its own platform (the Wonderlands Tool) and installed by independent contractors on its network. $330K in signed contracts to date; currently raising a $500K seed round.',
  industry = 'software',
  website = 'https://wonderlandsworld.com',
  location = 'Orlando, FL',
  city = 'Orlando',
  state = 'FL',
  country = 'USA',
  team_size = 4,
  logo_url = 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/wonderlands-world.png',
  pitch_deck_url = 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/pitch-decks/wonderlands-world-pitch-deck-2026.pptx',
  tags = (SELECT coalesce(array_agg(DISTINCT t), '{}') FROM unnest(coalesce(tags, '{}') || ARRAY['Venture Studio Project']) AS t),
  updated_at = now()
WHERE id = '95cf7445-3aae-45f2-954b-f1a130196ac9';

-- 3) Lightware Technologies — pre-profile keyed to its CFO's email
--    (Dominic Catrambone, catrambone279@gmail.com; his account exists and owns
--    no company, so the profile claims cleanly at his next login).
INSERT INTO public.pre_profiles (email, startup_name, founder_name, industry, stage, website, pitch_deck_url, description, logo_url, tags)
VALUES (
  'catrambone279@gmail.com',
  'Lightware Technologies',
  'Khalia Padilla',
  'semiconductor',
  'prototype'::company_stage,
  'https://lightwaretechnologies.com',
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/pitch-decks/lightware-technologies-deck.pdf',
  'Lightware Technologies builds precision laser and photonic systems for high-bandwidth connectivity and wireless energy transmission. Its proprietary chip architectures integrate photonic and electronic functionality across four pillars — photonics, semiconductors, quantum and energy — including power-over-fiber technology protected by a provisional patent. The company works under a NASA research agreement and a NASA-sponsored research grant, and is raising a staged equity round.',
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/lightware-technologies.png',
  ARRAY['Venture Studio Project']
) ON CONFLICT (email) DO NOTHING;

-- 4) Beyond Hardware — pre-profile keyed to the studio mailbox
--    (info@startupfactoryhub.com; no platform account exists for it, so the
--    profile claims cleanly when the studio signs up with it. Founder can
--    re-key to a person later.)
INSERT INTO public.pre_profiles (email, startup_name, founder_name, industry, stage, website, pitch_deck_url, description, logo_url, tags)
VALUES (
  'info@startupfactoryhub.com',
  'Beyond Hardware',
  'Khalia Padilla',
  'space',
  'prototype'::company_stage,
  'https://imagineengine.space/beyond-hardware',
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/pitch-decks/beyond-hardware-tech-package-v4.pdf',
  'Beyond Hardware is a maneuverable modular satellite platform for low Earth orbit: an orbital data center on a fiber-optic SpaceFibre backbone with the DockLink Ø500 standard docking interface, so new modules can dock after launch to add compute, payloads and capability. Hybrid electric and chemical propulsion, 3D-printed structure, five-year design life. An Imagine Engine Studios Corp — Aerospace Division venture; design baseline completed December 2026. Lead Engineer: Eli Fuchs. Program Director: Khalia Padilla.',
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/beyond-hardware.jpg',
  ARRAY['Venture Studio Project']
) ON CONFLICT (email) DO NOTHING;

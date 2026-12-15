/**
 * SFH Merch — the MEMBERSHIPS shelf of the market (founder order
 * 2026-12-15: "Add the memberships on the market too").
 *
 * The plans are market items on /merch, but they are NOT merch:
 * they never enter the merch cart and never land in merch_orders.
 * Each card's Join action routes to the platform's existing
 * membership page (/membership — BasicPlanBrochure), where the
 * shopper picks their tier and checks out through the platform's
 * Stripe flow (the create-membership-checkout edge function).
 *
 * Names and monthly prices are read from the platform's own source
 * of truth, src/lib/membership-tiers.ts, so this shelf can never
 * drift from what the subscribe flow actually charges.
 */

import { MEMBERSHIP_TIERS } from '@/lib/membership-tiers';

export interface MerchMembership {
  /** The tier key in src/lib/membership-tiers.ts. */
  tierKey: keyof typeof MEMBERSHIP_TIERS;
  name: string;
  /** Monthly price, in cents. */
  monthlyPriceCents: number;
  /** One short line under the name. */
  blurb: string;
}

/** Where every Join button goes: the platform's membership page. */
export const MEMBERSHIP_JOIN_PATH = '/membership';

const plan = (
  tierKey: MerchMembership['tierKey'],
  blurb: string,
): MerchMembership => ({
  tierKey,
  name: MEMBERSHIP_TIERS[tierKey].name,
  monthlyPriceCents: MEMBERSHIP_TIERS[tierKey].price * 100,
  blurb,
});

export const MERCH_MEMBERSHIPS: MerchMembership[] = [
  plan('members_club', 'The member home base — community, events and the factory floor.'),
  plan('community', 'Accelerator access · mentors · programs.'),
  plan('self_paced_office', 'Everything in Community, plus a dedicated desk.'),
  plan('advisor', 'Referral commission, Investment Committee introductions, speaking opportunities.'),
  plan('global_access', 'Everything in Resident, plus a private office.'),
  plan('corporate', 'Membership for companies building with the factory.'),
  plan('institutional', 'Membership for institutions and large organizations.'),
];

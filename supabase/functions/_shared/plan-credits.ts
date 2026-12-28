// Pure rules for turning Stripe payments into credits.
const MONTH = 30.44 * 86400;

/** Which monthly grants of a billing period are due by `now` (all seconds):
 * [0] for a monthly plan, up to [0..11] for a yearly one. Never more than
 * the period holds, so a 31-day month is not paid twice. */
export function dueMonths(start: number, end: number, now: number): number[] {
  if (!Number.isFinite(start) || now < start) return [];
  const inPeriod = Number.isFinite(end) && end > start ? Math.max(1, Math.round((end - start) / MONTH)) : 1;
  const due = Math.min(inPeriod, Math.floor((now - start) / MONTH) + 1);
  return Array.from({ length: due }, (_, i) => i);
}

interface PaidSession {
  id: string;
  mode?: string | null;
  payment_status?: string | null;
  metadata?: Record<string, string> | null;
}

/** Credits a checkout session is worth to this member; 0 when it is not a
 * paid credit pack of theirs. The metadata is written by our own checkout. */
export function packCredits(s: PaidSession, userId: string): number {
  if (s.mode !== "payment" || s.payment_status !== "paid") return 0;
  if (s.metadata?.kind !== "ai_credit_pack" || s.metadata.user_id !== userId) return 0;
  return Math.max(0, Math.floor(Number(s.metadata.credits) || 0));
}

/** $0.06 per credit, counted in cents so no credit is lost to rounding. */
export const creditsForCents = (cents: number) => Math.floor(cents / 6);

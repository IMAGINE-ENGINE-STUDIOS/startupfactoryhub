// Global Credit gate: 1 credit per AI action unless it costs us more (see
// plan-credits.ts). Takes the credits before the work starts and gives them back when the work fails, so a member never
// pays for an error. Kept free of Deno and npm imports so it can be tested.
export type Json = Record<string, unknown>;

export interface CreditDeps {
  /** The signed-in member behind this request, or null. */
  member(req: Request): Promise<{ id: string } | null>;
  isAdmin(userId: string): Promise<boolean>;
  /** New balance, or a negative number when there is not enough. */
  consume(userId: string, amount: number, reason: string): Promise<number>;
  refund(userId: string, amount: number, reason: string, ref: string): Promise<void>;
  /** True when the member was charged for `reason` in the last `minutes`. */
  chargedRecently(userId: string, reason: string, minutes: number): Promise<boolean>;
}

export interface Credit {
  /** Give the credit back: nothing was generated (a cached answer, say). */
  refund(): Promise<void>;
}

export interface GateOptions {
  /** Ledger reason, e.g. "tool:translate". */
  reason: string;
  /** Credits it costs; 1 when left out. */
  amount?: number;
  /** Says whether this request is a later part of an action already paid
   * for. Only honoured when the member was charged in the last minutes. */
  continues?: (body: Json) => boolean;
}

export const noCredits = (amount: number) =>
  `${amount > 1 ? `This costs ${amount} credits, and you don't have enough.` : "You're out of credits."} Buy more or choose a monthly plan to keep going. You also get 5 free credits every day.`;
const CONTINUE_MINUTES = 10;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const reply = (body: Json, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export function creditGate(
  deps: CreditDeps,
  opts: GateOptions,
  handler: (req: Request, credit: Credit) => Promise<Response> | Response,
) {
  const amount = opts.amount ?? 1;
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    let userId: string;
    let charged = false;
    try {
      const member = await deps.member(req);
      if (!member) return reply({ error: "Please sign in first." }, 401);
      userId = member.id;

      let free = await deps.isAdmin(userId);
      if (!free && opts.continues) {
        const body = await req.clone().json().catch(() => ({}));
        free = opts.continues(body ?? {}) &&
          await deps.chargedRecently(userId, opts.reason, CONTINUE_MINUTES);
      }
      if (!free) {
        if (await deps.consume(userId, amount, opts.reason) < 0) {
          return reply({ error: noCredits(amount), code: "no_credits" }, 402);
        }
        charged = true;
      }
    } catch (e) {
      console.error("credit gate failed", opts.reason, e);
      return reply({ error: "Could not check your credits. Please try again." }, 500);
    }

    const credit: Credit = {
      refund: async () => {
        if (!charged) return;
        charged = false;
        try {
          await deps.refund(userId, amount, `${opts.reason}:refund`, `${opts.reason}:refund:${crypto.randomUUID()}`);
        } catch (e) {
          console.error("credit refund failed", opts.reason, userId, e);
        }
      },
    };

    try {
      const res = await handler(req, credit);
      if (res.status < 400) return res;
      await credit.refund();
      // 402 is kept for "this member has no credits"; from the handler it
      // means our own AI provider account ran dry.
      return res.status === 402
        ? reply({ error: "The AI service is unavailable right now. You were not charged. Please try again later." }, 503)
        : res;
    } catch (e) {
      await credit.refund();
      console.error(opts.reason, "failed", e);
      return reply({ error: "Something went wrong. You were not charged." }, 500);
    }
  };
}

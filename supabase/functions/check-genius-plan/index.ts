import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { dueMonths, packCredits } from "../_shared/plan-credits.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const log = (s: string, d?: unknown) => console.log(`[CHECK-GENIUS-PLAN] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

// Stripe product -> plan key + monthly AI credits (higher wins when several are active).
const PLANS: Record<string, { plan: string; credits: number }> = {
  prod_VO19wW9Qe9JhxQ: { plan: "imagine_starter", credits: 180 },
  prod_VO1AspAEw0Txl0: { plan: "imagine_pro", credits: 600 },
  prod_VNGzBi4OgZ7Hgl: { plan: "imagine_starter", credits: 300 },
  prod_VNGzC3vqRTiZMN: { plan: "imagine_pro", credits: 700 },
  prod_VONbDTht6tFgwo: { plan: "imagine_studio", credits: 1400 },
  prod_VNHFv9mfca4xTZ: { plan: "imagine_studio", credits: 1600 },
  // Legacy plans converted to credits
  prod_UyMR3vZjOO9AGS: { plan: "starter", credits: 180 },
  prod_UyMS4Bfe7DgCzR: { plan: "pro", credits: 600 },
  prod_VBmemZuuco0yOB: { plan: "members_club", credits: 830 },
  prod_VBmgE3TZ1f0O7F: { plan: "members_club", credits: 830 },
  // SFH membership tiers — Global Credit standard (founder, 2026-11-03):
  // monthly credits = plan price / $0.06, floored to the nearest ten.
  prod_U3oDmSPMy4Lher: { plan: "community", credits: 5830 },
  prod_U5ckFYb3Xqa9SZ: { plan: "community", credits: 5830 },
  prod_U3oENLbFqHIiRA: { plan: "venture_resident", credits: 9160 },
  prod_U5ckRlglYZ8Ffn: { plan: "venture_resident", credits: 9160 },
  prod_VRmbmRgvi4SxOH: { plan: "venture_advisor", credits: 9160 },
  prod_VRmbX0aH067NJx: { plan: "venture_advisor", credits: 9160 },
  prod_U5cjB9wci6HRRg: { plan: "global_venture_partner", credits: 15830 },
  prod_U5clE9BMHJn7es: { plan: "global_venture_partner", credits: 15830 },
  prod_U5ck4Q7g8fNZ9L: { plan: "corporate", credits: 25000 },
  prod_U5clTYgMxNAnYI: { plan: "corporate", credits: 25000 },
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const { data: userData, error: userError } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userError) throw new Error(`Auth error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    await supabase.rpc("ai_credits_sync", { _user_id: user.id });

    let plan = "free", monthly = 0;
    let periodEnd: string | null = null, customerId: string | null = null, subscriptionId: string | null = null;
    let cancelAtPeriodEnd = false;
    let billingChecked = true;

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (stripeKey) try {
      const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
      const now = Date.now() / 1000;
      // A failed write must not look like "nothing to grant": throw, and the
      // next check tries again (every grant is idempotent by its ref).
      const grant = async (amount: number, reason: string, ref: string) => {
        const { data, error } = await supabase.rpc("ai_credits_grant", { _user_id: user.id, _amount: amount, _reason: reason, _ref: ref });
        if (error) throw new Error(`Credit grant failed: ${error.message}`);
        if (data) log("Granted credits", { reason, amount });
      };

      // One email can hold several Stripe customers; the plan may be on any.
      const customers = await stripe.customers.list({ email: user.email, limit: 10 });
      customerId = customers.data[0]?.id ?? null;
      for (const customer of customers.data) {
        const subs = await stripe.subscriptions.list({ customer: customer.id, status: "active", limit: 20 });
        for (const sub of subs.data) {
          const item = sub.items.data[0] as any;
          const p = PLANS[item?.price?.product as string];
          if (!p) continue;
          const start = Number(item.current_period_start ?? (sub as any).current_period_start);
          const end = Number(item.current_period_end ?? (sub as any).current_period_end);
          // Every month due so far, so a yearly member who was away misses none.
          for (const month of dueMonths(start, end, now)) {
            await grant(p.credits, "plan:" + p.plan, `plan:${sub.id}:${start}:${month}`);
          }
          if (p.credits > monthly) {
            monthly = p.credits; plan = p.plan; subscriptionId = sub.id; customerId = customer.id;
            periodEnd = end ? new Date(end * 1000).toISOString() : null;
            cancelAtPeriodEnd = !!sub.cancel_at_period_end;
          }
        }
      }

      // Paid credit packs. Looked up by the buyer's email, not by customer:
      // Stripe creates no customer for a one-time payment unless asked to.
      const packs = await stripe.checkout.sessions.list({
        customer_details: { email: user.email }, status: "complete", limit: 100,
      });
      const sessions = [...packs.data];
      // Coming back from checkout, the app also names the session it paid.
      const body = await req.json().catch(() => ({}));
      const sessionId = String(body?.credits_session ?? "");
      if (/^cs_\w+$/.test(sessionId) && !sessions.some((s) => s.id === sessionId)) {
        const s = await stripe.checkout.sessions.retrieve(sessionId).catch(() => null);
        if (s) sessions.push(s);
      }
      for (const s of sessions) {
        const credits = packCredits(s, user.id);
        if (credits > 0) await grant(credits, "credits_purchase", "pack:" + s.id);
      }
    } catch (e) {
      // Stripe is down or slow: still show the balance, and leave the saved
      // plan alone. The next check grants whatever is due.
      billingChecked = false;
      log("ERROR billing check", { message: (e as Error).message });
    }

    if (billingChecked) await supabase.from("user_ai_credits").update({ plan, plan_credits_monthly: monthly, last_plan_period_end: periodEnd }).eq("user_id", user.id);
    if (billingChecked) await supabase.from("genius_ai_plans").upsert(
      { user_id: user.id, plan, stripe_customer_id: customerId, stripe_subscription_id: subscriptionId, status: "active", current_period_end: periodEnd },
      { onConflict: "user_id" },
    );
    const { data: row } = await supabase.from("user_ai_credits").select("balance, plan, plan_credits_monthly, last_plan_period_end").eq("user_id", user.id).maybeSingle();
    if (!billingChecked && row) {
      plan = row.plan ?? plan; monthly = Number(row.plan_credits_monthly ?? 0); periodEnd = row.last_plan_period_end;
    }

    return new Response(JSON.stringify({
      plan, monthly_credits: monthly, balance: Number(row?.balance ?? 0),
      current_period_end: periodEnd, cancel_at_period_end: cancelAtPeriodEnd, has_customer: !!customerId,
      // legacy fields
      limit: monthly, turns_used: 0, input_tokens: 0, output_tokens: 0, period_start: null,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    log("ERROR", { message: (error as Error).message });
    return new Response(JSON.stringify({ error: (error as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

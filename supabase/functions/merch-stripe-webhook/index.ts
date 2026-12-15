import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { printfulFetch } from "../_shared/printful.ts";

/**
 * merch-stripe-webhook — payment success → Printful order
 * (founder order 2026-12-15).
 *
 * The repo has NO Stripe webhook function; its proven pattern is
 * verify-event-payment & friends: retrieve the Checkout session
 * server-side with the secret key and act only when Stripe itself
 * says payment_status is 'paid'. This function follows that pattern
 * and accepts two arrivals of the same fact:
 *   1. the buyer's browser returning to /merch?checkout=success,
 *      which posts { sessionId } here; and
 *   2. a real Stripe webhook delivery (checkout.session.completed) —
 *      if STRIPE_WEBHOOK_SECRET is set and the delivery is signed,
 *      the signature is verified first; either way only the session
 *      id is taken from the delivery and the session is re-read from
 *      Stripe before anything is fulfilled.
 *
 * Fulfillment is idempotent: the merch order's printful_order_id is
 * the lock — a second arrival (browser + webhook, or a retry) finds
 * it set and creates nothing.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, stripe-signature, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

type SupabaseAdmin = ReturnType<typeof createClient>;

interface OrderItem {
  name: string;
  qty: number;
  priceCents: number;
  printfulSyncVariantId: number | null;
  printfulVariantId: number | null;
}

async function fulfill(
  supabaseAdmin: SupabaseAdmin,
  session: Stripe.Checkout.Session,
): Promise<Response> {
  if (session.payment_status !== "paid") {
    return json({ paid: false, status: session.payment_status });
  }

  const orderId = session.metadata?.merch_order_id;
  let query = supabaseAdmin.from("merch_orders").select("*");
  query = orderId
    ? query.eq("id", orderId)
    : query.eq("stripe_session_id", session.id);
  const { data: order, error: orderError } = await query.single();
  if (orderError || !order) {
    throw new Error(`Merch order not found for session ${session.id}`);
  }

  if (order.printful_order_id) {
    return json({
      paid: true,
      orderId: order.id,
      printfulOrderId: order.printful_order_id,
      alreadyProcessed: true,
    });
  }

  const items = (order.items ?? []) as OrderItem[];
  const address = order.shipping_address ?? {};
  try {
    const created = await printfulFetch<{ id: number; status: string }>("/orders", {
      method: "POST",
      body: JSON.stringify({
        recipient: {
          name: order.buyer_name,
          email: order.buyer_email,
          address1: address.street,
          city: address.city,
          ...(address.state_code ? { state_code: address.state_code } : {}),
          country_code: address.country_code,
          zip: address.zip,
        },
        items: items.map((item) => ({
          sync_variant_id: item.printfulSyncVariantId,
          quantity: item.qty,
          retail_price: (item.priceCents / 100).toFixed(2),
        })),
      }),
    });

    const confirmed = await printfulFetch<{ id: number; status: string }>(
      `/orders/${created.id}/confirm`,
      { method: "POST" },
    );

    await supabaseAdmin
      .from("merch_orders")
      .update({
        payment_status: "paid",
        status: "paid",
        printful_order_id: String(confirmed.id),
        printful_status: confirmed.status,
      })
      .eq("id", order.id);

    return json({ paid: true, orderId: order.id, printfulOrderId: String(confirmed.id) });
  } catch (e) {
    // Paid but not fulfilled: say so on the row, never pretend.
    await supabaseAdmin
      .from("merch_orders")
      .update({
        payment_status: "paid",
        status: "fulfillment_failed",
        printful_status: `create failed: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500),
      })
      .eq("id", order.id);
    return json(
      {
        paid: true,
        orderId: order.id,
        error: `Printful order failed: ${e instanceof Error ? e.message : String(e)}`,
      },
      200,
    );
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const rawBody = await req.text();
    const signature = req.headers.get("stripe-signature");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

    let sessionId: string | null = null;
    if (signature && webhookSecret) {
      // A signed Stripe webhook delivery: verify, then take only the id.
      const event = await stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        webhookSecret,
      );
      if (event.type !== "checkout.session.completed") {
        return json({ received: true, ignored: event.type });
      }
      sessionId = (event.data.object as Stripe.Checkout.Session).id;
    } else {
      const body = JSON.parse(rawBody || "{}");
      if (body?.type === "checkout.session.completed") {
        // An unsigned delivery (no webhook secret configured): still
        // only the id is trusted — the session is re-read below.
        sessionId = body.data?.object?.id ?? null;
      } else {
        sessionId = body?.sessionId ?? null;
      }
    }
    if (!sessionId) return json({ error: "sessionId is required" }, 400);

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.source !== "merch" && !session.metadata?.merch_order_id) {
      return json({ error: "Not a merch checkout session" }, 400);
    }
    return await fulfill(supabaseAdmin, session);
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : String(error) },
      500,
    );
  }
});

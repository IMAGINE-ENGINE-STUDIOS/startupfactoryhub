import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

/**
 * merch-printful-webhook — Printful tells us how an order is doing
 * (founder order 2026-12-15). Registered by merch-printful-sync for
 * two event types:
 *   - package_shipped: the order gets status 'shipped' and the
 *     shipment's tracking number + URL land on the row;
 *   - order_updated: printful_status mirrors Printful's own status
 *     (pending, inproduction, fulfilled, canceled, …).
 * Printful retries deliveries, so every write is a plain update of
 * the same facts — receiving an event twice changes nothing.
 * Always answers 200 so Printful never retries a fact we recorded.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const event = await req.json().catch(() => null);
    const type = event?.type as string | undefined;
    const data = event?.data ?? {};
    const printfulOrderId =
      data.order?.id != null ? String(data.order.id) : null;
    if (!type || !printfulOrderId) {
      return json({ received: true, ignored: "no order id" });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    if (type === "package_shipped") {
      const shipment = data.shipment ?? {};
      await supabaseAdmin
        .from("merch_orders")
        .update({
          status: "shipped",
          printful_status: "shipped",
          tracking_number: shipment.tracking_number ?? null,
          tracking_url: shipment.tracking_url ?? null,
        })
        .eq("printful_order_id", printfulOrderId);
    } else if (type === "order_updated") {
      const status = data.order?.status as string | undefined;
      if (status) {
        await supabaseAdmin
          .from("merch_orders")
          .update({ printful_status: status })
          .eq("printful_order_id", printfulOrderId);
      }
    }

    return json({ received: true });
  } catch (error) {
    // Record what we could; a 200 keeps Printful from retry-storming.
    console.error("[MERCH-PRINTFUL-WEBHOOK]", error);
    return json({ received: true });
  }
});

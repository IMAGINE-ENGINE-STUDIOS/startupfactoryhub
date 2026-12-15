import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  printfulConfigured,
  printfulFetch,
  printfulMoneyToCents,
} from "../_shared/printful.ts";
import {
  merchCatalogById,
  merchVariantKey,
} from "../_shared/merchCatalog.ts";

/**
 * merch-checkout — the live /merch checkout (founder order 2026-12-15:
 * Printful connected, shipping charged to the customer).
 *
 * The browser sends the cart (catalog ids + the option labels the
 * buyer picked) and the buyer + shipping details from the drawer form.
 * Everything money-shaped is decided HERE, server-side:
 *   - prices come from _shared/merchCatalog.ts (the mirror of
 *     src/data/merchProducts.ts), never from the request;
 *   - each line is resolved to its Printful variant through
 *     merch_printful_variants — a line with no mapping is refused;
 *   - shipping is Printful's own cheapest rate for the address
 *     (POST /shipping/rates) and is charged to the customer as its
 *     own Stripe line, exactly as the founder ordered.
 * The order row is written first (status 'awaiting_payment'), then a
 * Stripe Checkout session (mode 'payment', the membership function's
 * pattern) carries metadata.merch_order_id; merch-stripe-webhook
 * fulfills it with Printful once Stripe says paid.
 *
 * Guests check out with no account (founder order): a signed-in
 * shopper's user id is taken from their token when one is sent, and
 * is otherwise simply null.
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

interface CartLine {
  productId: string;
  color: string;
  size: string | null;
  qty: number;
}

interface ShippingAddressInput {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

interface PrintfulCountry {
  name: string;
  code: string;
  states: Array<{ name: string; code: string }> | null;
}

const loose = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");

/** Free-text country/state from the form → Printful's codes. */
async function resolvePlace(address: ShippingAddressInput): Promise<{
  countryCode: string;
  stateCode: string | null;
}> {
  const rawCountry = address.country.trim();
  if (/^[A-Za-z]{2}$/.test(rawCountry)) {
    return { countryCode: rawCountry.toUpperCase(), stateCode: address.state.trim() || null };
  }
  const countries = await printfulFetch<PrintfulCountry[]>("/countries");
  const country = countries.find((c) => loose(c.name) === loose(rawCountry));
  if (!country) {
    throw new Error(
      `We can't ship to "${rawCountry}" yet — enter the country name as Printful lists it (for example "United States").`,
    );
  }
  let stateCode: string | null = address.state.trim() || null;
  if (country.states?.length && stateCode) {
    const state = country.states.find(
      (s) => loose(s.name) === loose(stateCode!) || s.code.toLowerCase() === stateCode!.toLowerCase(),
    );
    if (state) stateCode = state.code;
  }
  return { countryCode: country.code, stateCode };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "POST only" }, 405);
    if (!printfulConfigured()) {
      return json({ error: "PRINTFUL_API_TOKEN is not set in the function secrets." }, 500);
    }

    const body = await req.json().catch(() => null);
    const lines: CartLine[] = Array.isArray(body?.items) ? body.items : [];
    const buyerName = String(body?.buyer?.name ?? "").trim();
    const buyerEmail = String(body?.buyer?.email ?? "").trim();
    const address: ShippingAddressInput = {
      street: String(body?.shippingAddress?.street ?? "").trim(),
      city: String(body?.shippingAddress?.city ?? "").trim(),
      state: String(body?.shippingAddress?.state ?? "").trim(),
      zip: String(body?.shippingAddress?.zip ?? "").trim(),
      country: String(body?.shippingAddress?.country ?? "").trim(),
    };
    if (!lines.length) return json({ error: "Your cart is empty." }, 400);
    if (!buyerName || !/.+@.+\..+/.test(buyerEmail)) {
      return json({ error: "A buyer name and a valid email are required." }, 400);
    }
    if (!address.street || !address.city || !address.zip || !address.country) {
      return json({ error: "A full shipping address is required." }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    // A signed-in shopper's id comes from their token — never the body.
    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
      if (token && token !== anonKey) {
        const { data } = await supabaseAdmin.auth.getUser(token);
        userId = data.user?.id ?? null;
      }
    }

    // Resolve every line to a Printful variant before any money moves.
    const productIds = [...new Set(lines.map((l) => l.productId))];
    const { data: variantRows, error: variantError } = await supabaseAdmin
      .from("merch_printful_variants")
      .select("product_id, variant_key, printful_variant_id, printful_sync_variant_id")
      .in("product_id", productIds);
    if (variantError) throw new Error(`Variant lookup failed: ${variantError.message}`);
    const variantByKey = new Map(
      (variantRows ?? []).map((r) => [`${r.product_id}::${r.variant_key}`, r] as const),
    );

    const resolved = lines.map((line) => {
      const entry = merchCatalogById(line.productId);
      if (!entry) throw new Error(`Unknown product: ${line.productId}`);
      const qty = Math.max(1, Math.min(99, Math.floor(line.qty) || 1));
      const variantKey = merchVariantKey(line.color, line.size);
      const variant = variantByKey.get(`${line.productId}::${variantKey}`);
      if (!variant) {
        throw new Error(
          `${entry.name} (${variantKey}) isn't available for fulfillment yet — run the Printful sync or pick another option.`,
        );
      }
      return {
        productId: entry.id,
        name: entry.name,
        color: line.color,
        size: line.size,
        qty,
        priceCents: entry.priceCents,
        variantKey,
        printfulVariantId: variant.printful_variant_id,
        printfulSyncVariantId: variant.printful_sync_variant_id,
      };
    });

    // Shipping: Printful's own cheapest rate for this address + cart,
    // charged to the customer (founder order).
    const { countryCode, stateCode } = await resolvePlace(address);
    const rates = await printfulFetch<
      Array<{ id: string; name: string; rate: string; currency: string }>
    >("/shipping/rates", {
      method: "POST",
      body: JSON.stringify({
        recipient: {
          address1: address.street,
          city: address.city,
          ...(stateCode ? { state_code: stateCode } : {}),
          country_code: countryCode,
          zip: address.zip,
        },
        items: resolved.map((r) => ({ variant_id: r.printfulVariantId, quantity: r.qty })),
      }),
    });
    if (!rates.length) {
      return json({ error: "Printful has no shipping rate for that address." }, 400);
    }
    const cheapest = rates.reduce((a, b) =>
      parseFloat(a.rate) <= parseFloat(b.rate) ? a : b,
    );
    const shippingCents = printfulMoneyToCents(cheapest.rate);
    const itemsTotalCents = resolved.reduce((sum, r) => sum + r.priceCents * r.qty, 0);

    // The order row first — the Stripe session points back at it.
    const { data: order, error: orderError } = await supabaseAdmin
      .from("merch_orders")
      .insert({
        user_id: userId,
        items: resolved,
        total_cents: itemsTotalCents + shippingCents,
        status: "awaiting_payment",
        payment_status: "unpaid",
        shipping_cents: shippingCents,
        buyer_name: buyerName,
        buyer_email: buyerEmail,
        shipping_address: {
          street: address.street,
          city: address.city,
          state: address.state,
          zip: address.zip,
          country: address.country,
          state_code: stateCode,
          country_code: countryCode,
        },
      })
      .select("id")
      .single();
    if (orderError || !order) {
      throw new Error(`Order save failed: ${orderError?.message ?? "unknown"}`);
    }

    const origin = req.headers.get("origin") ?? "https://startupfactoryhub.com";
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: buyerEmail,
      line_items: [
        ...resolved.map((r) => ({
          quantity: r.qty,
          price_data: {
            currency: "usd",
            unit_amount: r.priceCents,
            product_data: {
              name: r.name,
              description: merchVariantKey(r.color, r.size),
              images: [`${origin}/images/merch/${r.productId}.png`],
            },
          },
        })),
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: shippingCents,
            product_data: { name: `Shipping — ${cheapest.name}` },
          },
        },
      ],
      success_url: `${origin}/merch?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/merch?checkout=cancelled`,
      metadata: { source: "merch", merch_order_id: order.id },
    });

    const { error: linkError } = await supabaseAdmin
      .from("merch_orders")
      .update({ stripe_session_id: session.id })
      .eq("id", order.id);
    if (linkError) throw new Error(`Order link failed: ${linkError.message}`);

    return json({ url: session.url, orderId: order.id });
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : String(error) },
      500,
    );
  }
});

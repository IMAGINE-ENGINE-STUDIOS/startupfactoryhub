import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  printfulConfigured,
  printfulFetch,
  printfulMoneyToCents,
} from "../_shared/printful.ts";
import {
  MERCH_CATALOG,
  merchVariantKey,
  normalizeMerchName,
  normalizeOptionLabel,
  type MerchCatalogEntry,
} from "../_shared/merchCatalog.ts";

/**
 * merch-printful-sync — builds (and rebuilds) the merch_printful_variants
 * mapping from the LIVE Printful store (founder order 2026-12-15).
 *
 * For every product in the Printful store it finds the catalog entry
 * with the same name (src/data/merchProducts.ts, mirrored in
 * _shared/merchCatalog.ts), then for every sync variant it works out
 * the variant_key the checkout will ask for — the catalog's own
 * color/size labels — and upserts the row. Idempotent: run it as many
 * times as you like; the same store always produces the same mapping.
 *
 * It also registers the Printful webhook for order/shipping updates
 * (merch-printful-webhook) the first time it runs — best effort: if
 * registration fails the sync still succeeds and the summary says so.
 *
 * Returns { productsMatched, variantsStored, unmatched, webhook, details }.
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

interface StoreProductSummary {
  id: number;
  name: string;
}

interface SyncVariant {
  id: number;
  variant_id: number;
  name: string;
  retail_price: string;
  // Printful v1: the catalog ids live on the variant's embedded
  // product object — sync_product itself carries NO product_id.
  product: { variant_id: number; product_id: number };
}

interface CatalogVariant {
  id: number;
  size: string;
  color: string;
  price: string;
}

/** Find the catalog's own label for a Printful option value, if it has one. */
function catalogLabel(labels: string[] | undefined, printfulValue: string): string | null {
  if (!labels) return null;
  const wanted = normalizeOptionLabel(printfulValue);
  return labels.find((l) => normalizeOptionLabel(l) === wanted) ?? null;
}

async function registerWebhook(supabaseUrl: string): Promise<string> {
  const url = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/merch-printful-webhook`;
  const types = ["order_updated", "package_shipped"];
  try {
    const current = await printfulFetch<{ url?: string; types?: string[] }>("/webhooks")
      .catch(() => null);
    if (current?.url === url) return "already registered";
    await printfulFetch("/webhooks", {
      method: "POST",
      body: JSON.stringify({ url, types }),
    });
    return "registered";
  } catch (e) {
    return `not registered (${e instanceof Error ? e.message : String(e)})`;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!printfulConfigured()) {
      return json({ error: "PRINTFUL_API_TOKEN is not set in the function secrets." }, 500);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const storeProducts = await printfulFetch<StoreProductSummary[]>("/store/products");
    const byNormalizedName = new Map(
      MERCH_CATALOG.map((p) => [normalizeMerchName(p.name), p] as const),
    );

    const unmatched: string[] = [];
    const details: Array<Record<string, unknown>> = [];
    let variantsStored = 0;

    for (const storeProduct of storeProducts) {
      const entry: MerchCatalogEntry | undefined = byNormalizedName.get(
        normalizeMerchName(storeProduct.name),
      );
      if (!entry) {
        unmatched.push(storeProduct.name);
        continue;
      }

      const detail = await printfulFetch<{
        sync_product: { id: number; name: string };
        sync_variants: SyncVariant[];
      }>(`/store/products/${storeProduct.id}`);

      // The catalog product id comes from the first sync variant's
      // embedded product object (sync_product has no product_id in v1).
      const catalogProductId = detail.sync_variants?.[0]?.product?.product_id;
      if (!catalogProductId) {
        throw new Error(
          `Printful store product "${storeProduct.name}" (id ${storeProduct.id}) has no sync variants carrying a catalog product_id — cannot build its variant mapping.`,
        );
      }

      const catalog = await printfulFetch<{ variants: CatalogVariant[] }>(
        `/products/${catalogProductId}`,
      );
      const catalogVariants = new Map(catalog.variants.map((v) => [v.id, v] as const));

      let storedForProduct = 0;
      const offCatalog: string[] = [];
      for (const sv of detail.sync_variants) {
        const cv = catalogVariants.get(sv.variant_id);
        if (!cv) {
          offCatalog.push(sv.name);
          continue;
        }
        // The key checkout will send is built from the catalog's own
        // labels; a variant whose color/size the catalog doesn't offer
        // keeps its Printful labels so the data stays visible (and is
        // named in the summary) instead of silently vanishing.
        const colorLabel = catalogLabel(entry.colors, cv.color) ?? cv.color;
        const sizeLabel = entry.sizes
          ? catalogLabel(entry.sizes, cv.size) ?? cv.size
          : null;
        const variantKey = merchVariantKey(colorLabel, sizeLabel);
        const onCatalog =
          catalogLabel(entry.colors, cv.color) !== null &&
          (!entry.sizes || catalogLabel(entry.sizes, cv.size) !== null);
        if (!onCatalog) offCatalog.push(sv.name);

        const { error } = await supabaseAdmin
          .from("merch_printful_variants")
          .upsert(
            {
              product_id: entry.id,
              printful_product_id: storeProduct.id,
              variant_key: variantKey,
              printful_variant_id: sv.variant_id,
              printful_sync_variant_id: sv.id,
              printful_cost_cents: printfulMoneyToCents(cv.price),
            },
            { onConflict: "product_id,variant_key" },
          );
        if (error) throw new Error(`Variant upsert failed for ${entry.id}: ${error.message}`);
        storedForProduct++;
      }
      variantsStored += storedForProduct;
      details.push({
        product: entry.name,
        variantsStored: storedForProduct,
        ...(offCatalog.length ? { variantsOutsideCatalogOptions: offCatalog } : {}),
      });
    }

    // Catalog products with no Printful twin are unmatched too.
    const matchedNames = new Set(
      storeProducts.map((p) => normalizeMerchName(p.name)),
    );
    for (const entry of MERCH_CATALOG) {
      if (!matchedNames.has(normalizeMerchName(entry.name))) {
        unmatched.push(entry.name);
      }
    }

    const webhook = await registerWebhook(Deno.env.get("SUPABASE_URL") ?? "");

    return json({
      productsMatched: details.length,
      variantsStored,
      unmatched,
      webhook,
      details,
    });
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : String(error) },
      500,
    );
  }
});

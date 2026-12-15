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
 * Where the catalog data comes from, per product: the sync variant's
 * embedded product object carries the CATALOG product id (sync_product
 * itself has none in v1). Newer catalog products are NOT covered by
 * the v1 catalog endpoint at all — GET /products/{id} 404s for them —
 * so the lookup is:
 *   1. the v1 catalog LIST (GET /products), fetched once per run: if
 *      the id is listed there, its variants come from the list item
 *      when it carries them, else from GET /products/{id};
 *   2. otherwise (or if the v1 lookup fails) the v2 catalog:
 *      GET /v2/catalog-products/{id} + .../catalog-variants, adapted
 *      onto the same internal shape.
 * The summary records each product's `source` ("v1" | "v2"). One bad
 * product never blocks the rest: a product found in NEITHER catalog —
 * or failing any other way — is named in `unmatched` with the reason,
 * and the function only throws on total failures (no token, or the
 * store product list itself unreachable).
 *
 * Shipping caveat, stated rather than hidden: merch-checkout prices
 * shipping with the v1 POST /shipping/rates, keyed by
 * printful_variant_id. For v2-sourced products that id is a v2 catalog
 * variant id, which the v1 rates endpoint may not know — those
 * products are listed in the summary's `shippingRateRisk`. Orders are
 * unaffected: they are placed with printful_sync_variant_id, which
 * every sync variant carries regardless of catalog source.
 *
 * It also registers the Printful webhook for order/shipping updates
 * (merch-printful-webhook) the first time it runs — best effort: if
 * registration fails the sync still succeeds and the summary says so.
 *
 * Returns { productsMatched, variantsStored, sources, v1CatalogList,
 * unmatched, shippingRateRisk, webhook, details }.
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

/** A catalog variant normalized from either API version. */
interface NormalizedCatalogVariant {
  id: number;
  size: string;
  color: string;
  priceCents: number | null;
}

interface CatalogProductV1 {
  id: number;
  variants?: Array<{ id: number; size: string; color: string; price: string }>;
}

interface CatalogVariantV2 {
  id: number;
  size?: string | null;
  color?: string | null;
  price?: string | number | null;
  techniques?: Array<{ price?: string | number | null }>;
}

/** Find the catalog's own label for a Printful option value, if it has one. */
function catalogLabel(labels: string[] | undefined, printfulValue: string): string | null {
  if (!labels) return null;
  const wanted = normalizeOptionLabel(printfulValue);
  return labels.find((l) => normalizeOptionLabel(l) === wanted) ?? null;
}

/**
 * Fallback match for v2-sourced products whose sync variant id does
 * not appear in the v2 variant list: the sync variant's name spells
 * out its color/size, so match on those words instead.
 */
function nameMatchesVariant(syncVariantName: string, v: NormalizedCatalogVariant): boolean {
  if (!v.color && !v.size) return false;
  const name = normalizeOptionLabel(syncVariantName);
  const tokens = name.split(" ");
  const colorOk = !v.color || name.includes(normalizeOptionLabel(v.color));
  const sizeOk = !v.size || tokens.includes(normalizeOptionLabel(v.size));
  return colorOk && sizeOk;
}

const fromV1 = (v: { id: number; size: string; color: string; price: string }): NormalizedCatalogVariant => ({
  id: v.id,
  size: v.size ?? "",
  color: v.color ?? "",
  priceCents: printfulMoneyToCents(v.price),
});

const fromV2 = (v: CatalogVariantV2): NormalizedCatalogVariant => {
  const rawPrice = v.price ?? v.techniques?.[0]?.price ?? null;
  return {
    id: v.id,
    size: v.size ?? "",
    color: v.color ?? "",
    priceCents: rawPrice == null ? null : printfulMoneyToCents(rawPrice),
  };
};

/**
 * Printful API v2 — different base path AND a different envelope
 * ({ data } instead of v1's { code, result }), so it gets its own
 * small helper on the same token/store secrets. Never logs the token.
 */
async function printfulFetchV2<T = any>(path: string): Promise<T> {
  const token = Deno.env.get("PRINTFUL_API_TOKEN") ?? "";
  const storeId = Deno.env.get("PRINTFUL_STORE_ID") ?? "";
  const res = await fetch(`https://api.printful.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(storeId ? { "X-PF-Store-Id": storeId } : {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    const detail =
      body?.error?.message ??
      body?.errors?.[0]?.detail ??
      body?.message ??
      `HTTP ${res.status}`;
    throw new Error(`Printful v2 GET ${path} failed: ${detail}`);
  }
  return (body.data ?? body) as T;
}

/** v2 catalog variants paginate — walk the pages (bounded). */
async function fetchCatalogVariantsV2(catalogProductId: number): Promise<CatalogVariantV2[]> {
  const all: CatalogVariantV2[] = [];
  const limit = 100;
  for (let page = 0; page < 20; page++) {
    const batch = await printfulFetchV2<CatalogVariantV2[]>(
      `/v2/catalog-products/${catalogProductId}/catalog-variants?limit=${limit}&offset=${page * limit}`,
    );
    all.push(...batch);
    if (batch.length < limit) break;
  }
  return all;
}

/**
 * Resolve one catalog product's variants, v1 first, v2 as fallback.
 * `v1ById` is the once-per-run v1 catalog list (null when the list
 * itself could not be loaded — then every product tries its v1 detail
 * endpoint directly before falling back).
 */
async function resolveCatalogVariants(
  catalogProductId: number,
  v1ById: Map<number, CatalogProductV1> | null,
): Promise<{ source: "v1" | "v2"; variants: NormalizedCatalogVariant[] }> {
  let v1Reason: string;
  if (v1ById && !v1ById.has(catalogProductId)) {
    v1Reason = "not in the v1 catalog list";
  } else {
    try {
      const embedded = v1ById?.get(catalogProductId)?.variants;
      const raw = embedded?.length
        ? embedded
        : (await printfulFetch<{ variants?: CatalogProductV1["variants"] }>(
            `/products/${catalogProductId}`,
          )).variants ?? [];
      if (raw.length) return { source: "v1", variants: raw.map(fromV1) };
      v1Reason = "v1 catalog returned no variants";
    } catch (e) {
      v1Reason = e instanceof Error ? e.message : String(e);
    }
  }

  // v2 fallback — the product lookup doubles as an existence check.
  await printfulFetchV2(`/v2/catalog-products/${catalogProductId}`);
  const v2Variants = await fetchCatalogVariantsV2(catalogProductId);
  if (!v2Variants.length) {
    throw new Error(`no variants from v1 (${v1Reason}) or the v2 catalog`);
  }
  return { source: "v2", variants: v2Variants.map(fromV2) };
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

    // Total-failure step: without the store's product list there is
    // nothing to sync, so this one is allowed to throw.
    const storeProducts = await printfulFetch<StoreProductSummary[]>("/store/products");
    const byNormalizedName = new Map(
      MERCH_CATALOG.map((p) => [normalizeMerchName(p.name), p] as const),
    );

    // The v1 catalog LIST, fetched once: an id→product map used to
    // decide per product whether v1 covers it at all (its detail
    // endpoint 404s for v2-only products). A failed list is not
    // fatal — products then try v1 detail first, v2 second.
    let v1ById: Map<number, CatalogProductV1> | null = null;
    try {
      const list = await printfulFetch<CatalogProductV1[] | { items?: CatalogProductV1[] }>("/products");
      const items = Array.isArray(list) ? list : list.items ?? [];
      v1ById = new Map(items.map((p) => [p.id, p] as const));
    } catch {
      v1ById = null;
    }

    const unmatched: Array<{ name: string; reason: string }> = [];
    const shippingRateRisk: string[] = [];
    const details: Array<Record<string, unknown>> = [];
    const sources = { v1: 0, v2: 0 };
    let variantsStored = 0;

    for (const storeProduct of storeProducts) {
      const entry: MerchCatalogEntry | undefined = byNormalizedName.get(
        normalizeMerchName(storeProduct.name),
      );
      if (!entry) {
        unmatched.push({
          name: storeProduct.name,
          reason: "Printful store product with no SFH catalog entry of the same name",
        });
        continue;
      }

      // Per-product isolation: anything that goes wrong from here is
      // recorded against this product and the sync moves on.
      try {
        const detail = await printfulFetch<{
          sync_product: { id: number; name: string };
          sync_variants: SyncVariant[];
        }>(`/store/products/${storeProduct.id}`);

        // The catalog product id comes from the first sync variant's
        // embedded product object (sync_product has no product_id in v1).
        const catalogProductId = detail.sync_variants?.[0]?.product?.product_id;
        if (!catalogProductId) {
          unmatched.push({
            name: entry.name,
            reason: "store product has no sync variants carrying a catalog product_id",
          });
          continue;
        }

        const { source, variants } = await resolveCatalogVariants(catalogProductId, v1ById);
        sources[source]++;
        const catalogVariants = new Map(variants.map((v) => [v.id, v] as const));

        let storedForProduct = 0;
        const offCatalog: string[] = [];
        for (const sv of detail.sync_variants) {
          let cv = catalogVariants.get(sv.variant_id);
          if (!cv && source === "v2") {
            cv = variants.find((v) => nameMatchesVariant(sv.name, v));
          }
          if (!cv) {
            offCatalog.push(sv.name);
            continue;
          }
          // An API that leaves an option blank on a product with
          // exactly one choice for it can only mean that choice.
          const effColor = cv.color || (entry.colors.length === 1 ? entry.colors[0] : "");
          const effSize = cv.size || (entry.sizes?.length === 1 ? entry.sizes[0] : "");
          // The key checkout will send is built from the catalog's own
          // labels; a variant whose color/size the catalog doesn't offer
          // keeps its Printful labels so the data stays visible (and is
          // named in the summary) instead of silently vanishing.
          const colorLabel = catalogLabel(entry.colors, effColor) ?? effColor;
          const sizeLabel = entry.sizes
            ? catalogLabel(entry.sizes, effSize) ?? effSize
            : null;
          const variantKey = merchVariantKey(colorLabel, sizeLabel);
          const onCatalog =
            catalogLabel(entry.colors, effColor) !== null &&
            (!entry.sizes || catalogLabel(entry.sizes, effSize) !== null);
          if (!onCatalog) offCatalog.push(sv.name);

          const { error } = await supabaseAdmin
            .from("merch_printful_variants")
            .upsert(
              {
                product_id: entry.id,
                printful_product_id: storeProduct.id,
                variant_key: variantKey,
                printful_variant_id: cv.id,
                printful_sync_variant_id: sv.id,
                printful_cost_cents: cv.priceCents,
              },
              { onConflict: "product_id,variant_key" },
            );
          if (error) throw new Error(`Variant upsert failed for ${entry.id}: ${error.message}`);
          storedForProduct++;
        }
        variantsStored += storedForProduct;
        if (source === "v2") {
          shippingRateRisk.push(
            `${entry.name}: printful_variant_id values are v2 catalog ids; merch-checkout prices shipping with the v1 POST /shipping/rates, which may not know v2-only variants — the shipping quote for this product is unverified against v1 rates. Orders still place via printful_sync_variant_id.`,
          );
        }
        details.push({
          product: entry.name,
          source,
          variantsStored: storedForProduct,
          ...(offCatalog.length ? { variantsOutsideCatalogOptions: offCatalog } : {}),
          ...(source === "v2"
            ? { shippingRates: "v2 catalog ids — v1 /shipping/rates unverified" }
            : {}),
        });
      } catch (e) {
        unmatched.push({
          name: entry.name,
          reason: e instanceof Error ? e.message : String(e),
        });
      }
    }

    // Catalog products with no Printful twin are unmatched too.
    const matchedNames = new Set(
      storeProducts.map((p) => normalizeMerchName(p.name)),
    );
    for (const entry of MERCH_CATALOG) {
      if (!matchedNames.has(normalizeMerchName(entry.name))) {
        unmatched.push({
          name: entry.name,
          reason: "SFH catalog product with no Printful store product of the same name",
        });
      }
    }

    const webhook = await registerWebhook(Deno.env.get("SUPABASE_URL") ?? "");

    return json({
      productsMatched: details.length,
      variantsStored,
      sources,
      v1CatalogList: v1ById ? v1ById.size : null,
      unmatched,
      shippingRateRisk,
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

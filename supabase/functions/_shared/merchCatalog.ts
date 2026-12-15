/**
 * SFH Merch — the server-side mirror of the storefront catalog.
 *
 * The storefront catalog lives in src/data/merchProducts.ts and is
 * the ONE place the founder edits products. Edge functions cannot
 * import from src/, so the fields fulfillment needs — id, the exact
 * Printful product name, listed price, and the option labels a buyer
 * can pick — are mirrored here. KEEP THIS IN STEP with
 * src/data/merchProducts.ts: same ids, same names, same prices, same
 * color/size labels. Prices are read from THIS file at checkout, so a
 * buyer can never name their own price.
 */

export interface MerchCatalogEntry {
  id: string;
  /** Exact Printful store product name (== the storefront name). */
  name: string;
  priceCents: number;
  /** Option labels exactly as the storefront presents them. */
  colors: string[];
  sizes?: string[];
}

export const MERCH_CATALOG: MerchCatalogEntry[] = [
  { id: "kiss-cut-stickers", name: "SFH Kiss-Cut Stickers", priceCents: 400, colors: ["White"] },
  { id: "white-glossy-mug", name: "SFH White Glossy Mug", priceCents: 1000, colors: ["White"] },
  { id: "classic-dad-hat", name: "SFH Classic Dad Hat", priceCents: 2400, colors: ["Black", "Navy", "White"] },
  { id: "clear-case-iphone", name: "SFH Clear Case for iPhone", priceCents: 1600, colors: ["Clear"] },
  {
    id: "tri-blend-tee",
    name: "SFH Tri-Blend Tee",
    priceCents: 2200,
    colors: ["Black", "Navy", "Heather Grey", "White"],
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  {
    id: "youth-hoodie",
    name: "SFH All-Over Print Youth Hoodie",
    priceCents: 6400,
    colors: ["All-Over Print"],
    sizes: ["8", "10", "12", "14", "16", "18", "20"],
  },
  { id: "latte-mug-25oz", name: "SFH Latte Mug · 25oz", priceCents: 2600, colors: ["White"] },
  { id: "peached-dad-cap", name: "SFH Peached Cotton Dad Cap", priceCents: 2700, colors: ["Black", "Navy", "White"] },
  {
    id: "framed-poster",
    name: "SFH Matte Framed Poster",
    priceCents: 5600,
    colors: ["Yellow"],
    sizes: [
      "8″×10″",
      "8″×12″",
      "11″×14″",
      "12″×12″",
      "12″×16″",
      "12″×18″",
      "16″×16″",
      "16″×20″",
      "16″×24″",
    ],
  },
  {
    id: "varsity-bomber-jacket",
    name: "SFH Varsity Bomber Jacket",
    priceCents: 8900,
    colors: ["Black"],
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
  },
  { id: "retro-trucker-hat", name: "SFH Retro Trucker Hat", priceCents: 2300, colors: ["White"] },
  {
    id: "recycled-sweatshirt",
    name: "SFH All-Over Print Recycled Sweatshirt",
    priceCents: 6000,
    colors: ["All-Over Print"],
    sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  },
  { id: "classic-snapback", name: "SFH Classic Snapback", priceCents: 2900, colors: ["White"] },
  {
    id: "packable-anorak",
    name: "SFH Champion Packable Anorak",
    priceCents: 7300,
    colors: ["Gold"],
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  { id: "backpack", name: "SFH Backpack — Members & Startups", priceCents: 6300, colors: ["All-Over Print"] },
];

export const merchCatalogById = (id: string): MerchCatalogEntry | undefined =>
  MERCH_CATALOG.find((p) => p.id === id);

/** Loose name match: case/punctuation/spacing never block a match. */
export const normalizeMerchName = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * Loose option-label match (also bridges Printful's "Gray" vs our
 * "Grey"). Dimension joiners are erased so a poster size matches
 * however Printful spells it — "8″×10″", "8 x 10" and "8x10" all
 * normalize to "8 10" (the ×, a standalone "x", and a digit-glued "x"
 * carry no information once the numbers are separate tokens).
 */
export const normalizeOptionLabel = (label: string): string =>
  label
    .toLowerCase()
    .replace(/grey/g, "gray")
    .replace(/(\d)x(\d)/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter((t) => t !== "x")
    .join(" ");

/**
 * The variant key both the sync and the checkout agree on, built from
 * the CATALOG's option labels: color alone for one-size products,
 * "Color / Size" when the product has sizes. Checkout builds it from
 * the labels the buyer picked (which are catalog labels by
 * construction); the sync builds it from the labels
 * resolveMerchVariantLabels resolves for the Printful variant — so
 * both sides always produce the same key for the same variant.
 */
export const merchVariantKey = (color: string, size: string | null | undefined): string =>
  size ? `${color} / ${size}` : color;

/** Find the catalog's own label for a Printful option value, if it has one. */
export const merchCatalogLabel = (
  labels: string[] | undefined,
  printfulValue: string,
): string | null => {
  if (!labels) return null;
  const wanted = normalizeOptionLabel(printfulValue);
  return labels.find((l) => normalizeOptionLabel(l) === wanted) ?? null;
};

export interface ResolvedVariantLabels {
  colorLabel: string;
  sizeLabel: string | null;
  /** True when every dimension resolved to a catalog label. */
  onCatalog: boolean;
}

/**
 * THE canonical label rule — how a Printful variant's color/size
 * become the catalog labels its variant key is built from:
 *   - a dimension with exactly ONE catalog option always resolves to
 *     that option (Printful names base colors its own way — "White"
 *     for an all-over-print blank, a frame color for the poster —
 *     but with one choice there is nothing else it can mean);
 *   - otherwise the catalog label whose normalized form matches
 *     Printful's value (see normalizeOptionLabel);
 *   - if nothing matches, the Printful value is kept as-is and
 *     onCatalog is false, so the caller can store it under Printful's
 *     label and flag it instead of silently losing the variant.
 */
export const resolveMerchVariantLabels = (
  entry: MerchCatalogEntry,
  printfulColor: string,
  printfulSize: string,
): ResolvedVariantLabels => {
  let colorLabel: string;
  let colorOk: boolean;
  if (entry.colors.length === 1) {
    colorLabel = entry.colors[0];
    colorOk = true;
  } else {
    const matched = merchCatalogLabel(entry.colors, printfulColor);
    colorLabel = matched ?? printfulColor;
    colorOk = matched !== null;
  }

  let sizeLabel: string | null = null;
  let sizeOk = true;
  if (entry.sizes) {
    if (entry.sizes.length === 1) {
      sizeLabel = entry.sizes[0];
    } else {
      const matched = merchCatalogLabel(entry.sizes, printfulSize);
      sizeLabel = matched ?? printfulSize;
      sizeOk = matched !== null;
    }
  }

  return { colorLabel, sizeLabel, onCatalog: colorOk && sizeOk };
};

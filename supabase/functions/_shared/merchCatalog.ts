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
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  { id: "latte-mug-25oz", name: "SFH Latte Mug · 25oz", priceCents: 2600, colors: ["White"] },
  { id: "peached-dad-cap", name: "SFH Peached Cotton Dad Cap", priceCents: 2700, colors: ["Black", "Navy", "White"] },
  { id: "framed-poster", name: "SFH Matte Framed Poster", priceCents: 5600, colors: ["Matte Black Frame"] },
  {
    id: "varsity-bomber-jacket",
    name: "SFH Varsity Bomber Jacket",
    priceCents: 8900,
    colors: ["Black"],
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  { id: "retro-trucker-hat", name: "SFH Retro Trucker Hat", priceCents: 2300, colors: ["Black", "Black / White"] },
  {
    id: "recycled-sweatshirt",
    name: "SFH All-Over Print Recycled Sweatshirt",
    priceCents: 6000,
    colors: ["All-Over Print"],
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  { id: "classic-snapback", name: "SFH Classic Snapback", priceCents: 2900, colors: ["Black", "Navy", "Grey", "Red"] },
  {
    id: "packable-anorak",
    name: "SFH Champion Packable Anorak",
    priceCents: 7300,
    colors: ["Black", "Navy"],
    sizes: ["S", "M", "L", "XL", "2XL"],
  },
  { id: "backpack", name: "SFH Backpack — Members & Startups", priceCents: 6300, colors: ["All-Over Print"] },
];

export const merchCatalogById = (id: string): MerchCatalogEntry | undefined =>
  MERCH_CATALOG.find((p) => p.id === id);

/** Loose name match: case/punctuation/spacing never block a match. */
export const normalizeMerchName = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Loose option-label match (also bridges Printful's "Gray" vs our "Grey"). */
export const normalizeOptionLabel = (label: string): string =>
  label
    .toLowerCase()
    .replace(/grey/g, "gray")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

/**
 * The variant key both the sync and the checkout agree on, built from
 * the option labels the buyer picked: color alone for one-size
 * products, "Color / Size" when the product has sizes.
 */
export const merchVariantKey = (color: string, size: string | null | undefined): string =>
  size ? `${color} / ${size}` : color;

/**
 * SFH Merch — the marketplace catalog, in ONE place.
 *
 * Founder order (2026-12-15): a marketplace of dropshipping merchandise
 * with the SFH brand, fulfilled on demand (Printful). Every product is
 * edited here — name, line, colors, sizes, price — and nowhere else.
 *
 * PRICING (founder rule, 2026-12-15: "30% margin"): the gain is 30% ON
 * the cost, never a share of the final price:
 *
 *   listed price = Printful base cost × 1.30, rounded to the nearest $
 *
 * `baseCostCents` is Printful's published base cost for the blank named
 * in `blank` (US catalog, smallest size, one print/embroidery placement
 * included, before shipping — read from Printful's public catalog
 * pricing, December 2026). `priceCents` is the listed price that rule
 * produces. Change either number here and the whole store follows.
 */

export interface MerchColor {
  name: string;
  /** Display swatch only — the card tints its panel with it. */
  hex: string;
}

export interface MerchProduct {
  id: string;
  name: string;
  /** One short line under the name. */
  tagline: string;
  category: string;
  /** The Printful blank this product is fulfilled as (pricing basis). */
  blank: string;
  colors: MerchColor[];
  /** Omit for one-size products. */
  sizes?: string[];
  /** Printful published base cost, in cents. */
  baseCostCents: number;
  /** Listed price, in cents — baseCostCents × 1.30, rounded to the $. */
  priceCents: number;
}

/** The SFH logo the platform's own emails use — the only artwork v1 needs. */
export const SFH_LOGO_URL =
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/StartupfactoryHubLogo.png';

const APPAREL_SIZES = ['S', 'M', 'L', 'XL', '2XL'];

export const MERCH_PRODUCTS: MerchProduct[] = [
  {
    id: 'classic-hoodie',
    name: 'SFH Classic Hoodie',
    tagline: 'The heavyweight build-week hoodie, SFH logo on the chest.',
    category: 'Apparel',
    blank: 'Gildan 18500 Heavy Blend Hoodie (Printful)',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Sport Grey', hex: '#9aa0a3' },
      { name: 'White', hex: '#f4f4f2' },
      { name: 'Maroon', hex: '#571c2b' },
    ],
    sizes: APPAREL_SIZES,
    baseCostCents: 2263, // $22.63
    priceCents: 2900, // $22.63 × 1.30 = $29.42 → $29
  },
  {
    id: 'logo-tee',
    name: 'SFH Logo Tee',
    tagline: 'The everyday tee — soft, light, and unmistakably SFH.',
    category: 'Apparel',
    blank: 'Bella + Canvas 3001 Unisex Jersey Tee (Printful)',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Athletic Heather', hex: '#a7adb3' },
      { name: 'White', hex: '#f4f4f2' },
      { name: 'Army', hex: '#4b4f3a' },
    ],
    sizes: APPAREL_SIZES,
    baseCostCents: 1192, // $11.92
    priceCents: 1500, // $11.92 × 1.30 = $15.50 → $15
  },
  {
    id: 'crewneck-sweatshirt',
    name: 'SFH Crewneck Sweatshirt',
    tagline: 'A clean crewneck for demo days and late build nights.',
    category: 'Apparel',
    blank: 'Gildan 18000 Heavy Blend Crewneck Sweatshirt (Printful)',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Sport Grey', hex: '#9aa0a3' },
      { name: 'White', hex: '#f4f4f2' },
    ],
    sizes: APPAREL_SIZES,
    baseCostCents: 1917, // $19.17
    priceCents: 2500, // $19.17 × 1.30 = $24.92 → $25
  },
  {
    id: 'snapback-cap',
    name: 'SFH Snapback Cap',
    tagline: 'Flat brim, structured crown, embroidered SFH mark.',
    category: 'Headwear',
    blank: 'Yupoong 6089M Snapback, embroidered (Printful)',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Grey', hex: '#6d7278' },
      { name: 'Red', hex: '#a31621' },
    ],
    baseCostCents: 1723, // $17.23
    priceCents: 2200, // $17.23 × 1.30 = $22.40 → $22
  },
  {
    id: 'beanie',
    name: 'SFH Beanie',
    tagline: 'Cuffed knit beanie with the embroidered SFH logo.',
    category: 'Headwear',
    blank: 'Otto Cap 82-480 Cuffed Beanie, embroidered (Printful)',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Grey', hex: '#6d7278' },
    ],
    baseCostCents: 1434, // $14.34
    priceCents: 1900, // $14.34 × 1.30 = $18.64 → $19
  },
  {
    id: 'ceramic-mug',
    name: 'SFH Ceramic Mug',
    tagline: '11 oz of founder fuel, SFH logo wrapped around.',
    category: 'Drinkware',
    blank: 'White Glossy Mug, 11 oz (Printful)',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 607, // $6.07
    priceCents: 800, // $6.07 × 1.30 = $7.89 → $8
  },
  {
    id: 'sticker-pack',
    name: 'SFH Sticker Pack',
    tagline: 'Kiss-cut SFH stickers for laptops, notebooks, everything.',
    category: 'Accessories',
    blank: 'Kiss Cut Stickers, 3″×3″ (Printful)',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 234, // $2.34
    priceCents: 300, // $2.34 × 1.30 = $3.04 → $3
  },
  {
    id: 'tote-bag',
    name: 'SFH Tote Bag',
    tagline: 'The organic cotton carry-all for laptops and library runs.',
    category: 'Accessories',
    blank: 'Econscious EC8000 Organic Cotton Tote (Printful)',
    colors: [
      { name: 'Natural', hex: '#e5ddc8' },
      { name: 'Black', hex: '#17171c' },
    ],
    baseCostCents: 1587, // $15.87
    priceCents: 2100, // $15.87 × 1.30 = $20.63 → $21
  },
  {
    id: 'notebook',
    name: 'SFH Notebook',
    tagline: 'Hardcover bound notebook — pitch notes, build logs, big plans.',
    category: 'Stationery',
    blank: 'Hardcover Bound Notebook (Printful)',
    colors: [{ name: 'Black', hex: '#17171c' }],
    baseCostCents: 1350, // $13.50
    priceCents: 1800, // $13.50 × 1.30 = $17.55 → $18
  },
];

export const merchProductById = (id: string): MerchProduct | undefined =>
  MERCH_PRODUCTS.find((p) => p.id === id);

export const formatUsd = (cents: number): string =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

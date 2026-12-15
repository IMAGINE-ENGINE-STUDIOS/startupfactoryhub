/**
 * SFH Merch — the marketplace catalog, in ONE place.
 *
 * Founder order (2026-12-15): a marketplace of dropshipping merchandise
 * with the SFH brand, fulfilled on demand (Printful). Every product is
 * edited here — name, line, colors, sizes, price — and nowhere else.
 *
 * THE CATALOG (2026-12-15): the founder's own 15 Printful favorites,
 * picked by her in the Printful dashboard — they replace the starter
 * nine. `blank` names the exact Printful product each one fulfills as.
 *
 * PRICING (founder rule, final, 2026-12-15): 30% on the cost, then
 * another 30% on top:
 *
 *   listed price = Printful base cost × 1.30 × 1.30 (= × 1.69),
 *   rounded to the nearest $
 *
 * `baseCostCents` is Printful's published base cost for the blank named
 * in `blank` (US catalog, smallest size, one print/embroidery placement
 * included, before shipping). `priceCents` is the listed price that
 * rule produces. Change either number here and the whole store follows.
 *
 * `design` names the design asset from the SFH merch design set
 * (~/workspace/merch-designs/) that prints on the product.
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
  /** Design asset from the SFH merch design set printed on it. */
  design: string;
  /** Local copy of the Printful mockup (the product WITH its design). */
  image: string;
  colors: MerchColor[];
  /** Omit for one-size products. */
  sizes?: string[];
  /** Printful published base cost, in cents. */
  baseCostCents: number;
  /** Listed price, in cents — baseCostCents × 1.69, rounded to the $. */
  priceCents: number;
}

/** The SFH logo the platform's own emails use — the only artwork v1 needs. */
export const SFH_LOGO_URL =
  'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/company-logos/StartupfactoryHubLogo.png';

const APPAREL_SIZES = ['S', 'M', 'L', 'XL', '2XL'];

/** Youth sizes, exactly as Printful names them for the youth hoodie. */
const YOUTH_SIZES = ['8', '10', '12', '14', '16', '18', '20'];

/** The recycled sweatshirt's full run, 2XS–6XL, as Printful names them. */
const EXTENDED_SIZES = ['2XS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'];

/** Framed poster sizes, exactly as Printful names them (″ = U+2033). */
const POSTER_SIZES = [
  '8″×10″',
  '8″×12″',
  '11″×14″',
  '12″×12″',
  '12″×16″',
  '12″×18″',
  '16″×16″',
  '16″×20″',
  '16″×24″',
];

export const MERCH_PRODUCTS: MerchProduct[] = [
  {
    id: 'kiss-cut-stickers',
    image: '/images/merch/kiss-cut-stickers.png',
    name: 'SFH Kiss-Cut Stickers',
    tagline: 'Kiss-cut SFH stickers for laptops, notebooks, everything.',
    category: 'Accessories',
    blank: 'Kiss-Cut Stickers (Printful)',
    design: 'sticker.png',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 224, // $2.24
    priceCents: 400, // $2.24 × 1.69 = $3.79 → $4
  },
  {
    id: 'white-glossy-mug',
    image: '/images/merch/white-glossy-mug.png',
    name: 'SFH White Glossy Mug',
    tagline: '11 oz of founder fuel, SFH logo wrapped around.',
    category: 'Drinkware',
    blank: 'White Glossy Mug (Printful)',
    design: 'mug-wrap.png',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 607, // $6.07
    priceCents: 1000, // $6.07 × 1.69 = $10.26 → $10
  },
  {
    id: 'classic-dad-hat',
    image: '/images/merch/classic-dad-hat.png',
    name: 'SFH Classic Dad Hat',
    tagline: 'The relaxed Yupoong dad hat with the embroidered SFH mark.',
    category: 'Headwear',
    blank: 'Classic Dad Hat | Yupoong 6245CM (Printful)',
    design: 'cap-mark.png',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'White', hex: '#f4f4f2' },
    ],
    baseCostCents: 1402, // $14.02
    priceCents: 2400, // $14.02 × 1.69 = $23.69 → $24
  },
  {
    id: 'clear-case-iphone',
    image: '/images/merch/clear-case-iphone.png',
    name: 'SFH Clear Case for iPhone',
    tagline: 'A clear case that keeps the phone — and the logo — visible.',
    category: 'Accessories',
    blank: 'Clear Case for iPhone (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'Clear', hex: '#e8ecee' }],
    baseCostCents: 957, // $9.57
    priceCents: 1600, // $9.57 × 1.69 = $16.17 → $16
  },
  {
    id: 'tri-blend-tee',
    image: '/images/merch/tri-blend-tee.png',
    name: 'SFH Tri-Blend Tee',
    tagline: 'The soft tri-blend crew — the everyday SFH tee.',
    category: 'Apparel',
    blank: 'Unisex Tri-Blend Crew T-Shirt | Next Level 6010 (Printful)',
    design: 'apparel-hero.png',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Heather Grey', hex: '#a7adb3' },
      { name: 'White', hex: '#f4f4f2' },
    ],
    sizes: APPAREL_SIZES,
    baseCostCents: 1329, // $13.29
    priceCents: 2200, // $13.29 × 1.69 = $22.46 → $22
  },
  {
    id: 'youth-hoodie',
    image: '/images/merch/youth-hoodie.png',
    name: 'SFH All-Over Print Youth Hoodie',
    tagline: 'The space design, all over — for the youngest builders.',
    category: 'Apparel',
    blank: 'All-Over Print Youth Hoodie (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'All-Over Print', hex: '#23233a' }],
    sizes: YOUTH_SIZES,
    baseCostCents: 3795, // $37.95
    priceCents: 6400, // $37.95 × 1.69 = $64.14 → $64
  },
  {
    id: 'latte-mug-25oz',
    image: '/images/merch/latte-mug-25oz.png',
    name: 'SFH Latte Mug · 25oz',
    tagline: 'The big 25 oz latte mug for long build sessions.',
    category: 'Drinkware',
    blank: 'White Ceramic Latte Mug, 25oz (Printful)',
    design: 'mug-wrap.png',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 1523, // $15.23
    priceCents: 2600, // $15.23 × 1.69 = $25.74 → $26
  },
  {
    id: 'peached-dad-cap',
    image: '/images/merch/peached-dad-cap.png',
    name: 'SFH Peached Cotton Dad Cap',
    tagline: 'Soft peached cotton twill, embroidered SFH mark.',
    category: 'Headwear',
    blank: 'Peached Cotton Twill Dad Cap | Yupoong 6245PT (Printful)',
    design: 'cap-mark.png',
    colors: [
      { name: 'Black', hex: '#17171c' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'White', hex: '#f4f4f2' },
    ],
    baseCostCents: 1600, // $16.00
    priceCents: 2700, // $16.00 × 1.69 = $27.04 → $27
  },
  {
    id: 'framed-poster',
    image: '/images/merch/framed-poster.png',
    name: 'SFH Matte Framed Poster',
    tagline: 'The SFH space panel, framed — for the office wall.',
    category: 'Wall Art',
    blank: 'Matte Colored Frame Posters (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'Yellow', hex: '#eab308' }],
    sizes: POSTER_SIZES,
    baseCostCents: 3295, // $32.95
    priceCents: 5600, // $32.95 × 1.69 = $55.69 → $56
  },
  {
    id: 'varsity-bomber-jacket',
    image: '/images/merch/varsity-bomber-jacket.png',
    name: 'SFH Varsity Bomber Jacket',
    tagline: 'The Shaka Wear varsity bomber — demo-day armor.',
    category: 'Apparel',
    blank: 'Unisex Varsity Bomber Jacket | Shaka Wear SHVBJ (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'Black', hex: '#17171c' }],
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
    baseCostCents: 5238, // $52.38
    priceCents: 8900, // $52.38 × 1.69 = $88.52 → $89
  },
  {
    id: 'retro-trucker-hat',
    image: '/images/merch/retro-trucker-hat.png',
    name: 'SFH Retro Trucker Hat',
    tagline: 'Mesh-back retro trucker with the embroidered SFH mark.',
    category: 'Headwear',
    blank: 'Retro Trucker Hat | Yupoong 6606 (Printful)',
    design: 'cap-mark.png',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 1356, // $13.56
    priceCents: 2300, // $13.56 × 1.69 = $22.92 → $23
  },
  {
    id: 'recycled-sweatshirt',
    image: '/images/merch/recycled-sweatshirt.png',
    name: 'SFH All-Over Print Recycled Sweatshirt',
    tagline: 'Recycled fabric, the space design all over.',
    category: 'Apparel',
    blank: 'All-Over Print Recycled Unisex Sweatshirt (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'All-Over Print', hex: '#23233a' }],
    sizes: EXTENDED_SIZES,
    baseCostCents: 3532, // $35.32
    priceCents: 6000, // $35.32 × 1.69 = $59.69 → $60
  },
  {
    id: 'classic-snapback',
    image: '/images/merch/classic-snapback.png',
    name: 'SFH Classic Snapback',
    tagline: 'Flat brim, structured crown, embroidered SFH mark.',
    category: 'Headwear',
    blank: 'Classic Snapback | Yupoong 6089M (Printful)',
    design: 'cap-mark.png',
    colors: [{ name: 'White', hex: '#f4f4f2' }],
    baseCostCents: 1723, // $17.23
    priceCents: 2900, // $17.23 × 1.69 = $29.12 → $29
  },
  {
    id: 'packable-anorak',
    image: '/images/merch/packable-anorak.png',
    name: 'SFH Champion Packable Anorak',
    tagline: 'The Champion anorak that packs down to nothing.',
    category: 'Apparel',
    blank: 'Unisex Champion Packable Anorak | CO200 (Printful)',
    design: 'apparel-hero.png',
    colors: [{ name: 'Gold', hex: '#d9a514' }],
    sizes: APPAREL_SIZES,
    baseCostCents: 4342, // $43.42
    priceCents: 7300, // $43.42 × 1.69 = $73.38 → $73
  },
  {
    id: 'backpack',
    image: '/images/merch/backpack.png',
    name: 'SFH Backpack — Members & Startups',
    tagline: 'The member & startup bag — the design all over, laptop-ready.',
    category: 'Accessories',
    blank: 'All-Over Print Backpack (Printful)',
    design: 'bag-members.png',
    colors: [{ name: 'All-Over Print', hex: '#23233a' }],
    baseCostCents: 3757, // $37.57
    priceCents: 6300, // $37.57 × 1.69 = $63.49 → $63
  },
];

export const merchProductById = (id: string): MerchProduct | undefined =>
  MERCH_PRODUCTS.find((p) => p.id === id);

export const formatUsd = (cents: number): string =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

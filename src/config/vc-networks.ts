// VC Networks — the venture scout networks Startup Factory Hub belongs to.
//
// Source of truth for the Admin "VC Networks" tab and, next, for the
// auto-match that runs when a startup completes its profile: each network
// carries its mandate and criteria in structured fields (sectors, stages,
// geography) so matching can compare a startup profile against them.
//
// Only networks with evidence are listed as active:
// - 7BC: Andrew Romans confirmed the scout role by email (Dec 2, 2026) and
//   added Khalia as co-GP on the Higgsfield AI SPV (Oct 30, 2026).
// - Advantary: Scout Independent Contractor Agreement v1.13 (DocuSign,
//   Dec 4, 2026) — an updated agreement replacing a prior scout agreement.
// - LevelUp: Khalia confirmed she is a LevelUp scout on Oct 17, 2026.
// A full search of info@ and the SFH Gmail on Dec 8, 2026 found no reply
// from the pending networks below. Flashpoint is the exception: the founder
// confirmed on Dec 8, 2026 that Flashpoint replied and sent a link — it
// reached her outside the two business mailboxes, so the link itself is
// still to be added here.
// - Ventioneers: application submitted Dec 9, 2026; the welcome email from
//   scouts@ventioneers.com the same night confirms Khalia is officially in
//   the scout network, with Scout Portal access.
// - LvlUp Ventures: Khalia confirmed on Dec 9, 2026 that LvlUp Ventures
//   accepted her as a scout. No acceptance email exists in info@ or the SFH
//   Gmail (both searched Dec 9, 2026) — it reached her outside those
//   mailboxes, the same pattern as Flashpoint. LvlUp Ventures (lvlup.vc) is
//   a different firm from LevelUp Equity Assets Partners above.

export interface VCNetwork {
  id: string;
  name: string;
  legalName?: string;
  status: "active" | "pending";
  role: string;
  mandate: string;
  sectors: string[];
  stages: string[];
  geography: string;
  checkSize: string;
  submission: string;
  scoutTerms: string;
  evidence: string;
  since: string;
  // Auto-match fields (used by src/lib/vc-match.ts to categorize startups):
  // keywords matched against a company's industry + description + name;
  // an empty list means the network is sector-agnostic. matchStages uses the
  // companies.stage values (idea, mvp, seed, series_a, series_b, series_c,
  // growth). excludeKeywords disqualifies a company outright.
  matchKeywords?: string[];
  matchStages?: string[];
  excludeKeywords?: string[];
  // Minimum annual revenue (USD) a company must be generating to qualify —
  // e.g. 7BC only takes companies generating $100M+. Revenue is not a
  // profile field; it comes from the deck analysis. When set, a company
  // with unknown or lower revenue does not match.
  minRevenue?: number;
  // Location filter: the company's location (profile location, or the HQ
  // found in its deck) must contain one of these keywords. Empty/omitted
  // means the fund takes companies from anywhere. E.g. Flashpoint only
  // invests in startups based in Europe or Israel.
  matchLocations?: string[];
}

// Location keyword sets used by the funds' matchLocations filters.
export const US_LOCATIONS: string[] = [
  "united states", "usa", "u.s.a", "america",
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado",
  "connecticut", "delaware", "florida", "georgia", "hawaii", "idaho",
  "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine",
  "maryland", "massachusetts", "michigan", "minnesota", "mississippi",
  "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey",
  "new mexico", "new york", "north carolina", "north dakota", "ohio",
  "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina",
  "south dakota", "tennessee", "texas", "utah", "vermont", "virginia",
  "washington", "west virginia", "wisconsin", "wyoming",
  "orlando", "miami", "austin", "houston", "dallas", "chicago", "boston",
  "seattle", "denver", "atlanta", "los angeles", "san francisco", "san diego",
  "las vegas", "phoenix", "portland", "nashville", "charlotte", "tampa",
];

export const EUROPE_ISRAEL_LOCATIONS: string[] = [
  "europe", "european union",
  "united kingdom", "uk", "london", "england", "scotland", "wales", "ireland", "dublin",
  "france", "paris", "germany", "berlin", "munich", "spain", "madrid", "barcelona",
  "portugal", "lisbon", "italy", "milan", "rome", "netherlands", "amsterdam",
  "belgium", "brussels", "luxembourg", "sweden", "stockholm", "norway", "oslo",
  "denmark", "copenhagen", "finland", "helsinki", "iceland",
  "poland", "warsaw", "czech", "prague", "austria", "vienna", "switzerland", "zurich",
  "estonia", "tallinn", "latvia", "riga", "lithuania", "vilnius",
  "romania", "bucharest", "bulgaria", "sofia", "hungary", "budapest",
  "greece", "athens", "croatia", "zagreb", "slovakia", "bratislava",
  "slovenia", "serbia", "belgrade", "ukraine", "kyiv", "montenegro", "albania",
  "israel", "tel aviv", "jerusalem", "haifa", "herzliya",
];

export const US_CANADA_LOCATIONS: string[] = [
  ...US_LOCATIONS,
  "canada", "canadian", "toronto", "vancouver", "montreal", "ottawa",
  "calgary", "waterloo", "ontario", "british columbia", "alberta", "quebec",
];

export const VC_NETWORKS: VCNetwork[] = [
  {
    id: "7bc",
    name: "7BC Venture Capital",
    status: "active",
    role: "Venture Scout / Co-GP",
    mandate:
      "Founders solving society's biggest challenges — frontier deep tech. 7BC takes only companies generating $100M+ in revenue (late-stage rounds and pre-IPO SPVs); below $100M in revenue a company does not qualify, whatever its stage.",
    sectors: ["AI", "Space", "Robotics", "Deep Tech"],
    stages: ["Growth", "Pre-IPO SPVs"],
    geography: "Global (US-based)",
    checkSize: "Fund IV and SPVs; SPV minimums around $5M",
    submission:
      "Direct to Andrew Romans (andrew@7bc.vc). Scout application filed Oct 17, 2026.",
    scoutTerms: "Carry on sourced deals (terms not public)",
    evidence:
      "Andrew Romans, Dec 2, 2026: “you confirmed you were ready to act as a scout and help with our fundraising.” Added as co-GP on the Higgsfield AI SPV on Oct 30, 2026.",
    since: "2026-10",
    matchKeywords: [
      "ai", "artificial intelligence", "machine learning", "space", "aerospace",
      "robotics", "deep tech", "quantum", "photonics", "defense", "satellite",
      "climate", "energy", "biotech", "health", "neuro",
    ],
    matchStages: ["series_b", "series_c", "growth"],
    minRevenue: 100000000,
  },
  {
    id: "advantary",
    name: "Advantary Capital",
    legalName: "Advantary Equity Partners LLC",
    status: "active",
    role: "Venture Scout (Independent Contractor)",
    mandate:
      "Companies and opportunities for Advantary's sponsor platform — capital commitment and structuring engagements, plus portfolio-company consulting through Advantary Services Group. A referral counts only if Advantary accepts it in writing and it is not already in Advantary's pipeline.",
    sectors: ["Sector-agnostic (per agreement)"],
    stages: ["Companies raising capital", "Companies engaging sponsor / consulting support"],
    geography: "United States (Delaware LLC)",
    checkSize: "Fee-based platform — no check size",
    submission:
      "Written introduction or Advantary's designated CRM (Agreement §1.3). Keep records of introductions in their CRM when requested (§1.4).",
    scoutTerms:
      "2% of the signing fee, structuring fee, portfolio-company consulting fee and ASG consulting fees Advantary receives on a referred opportunity (Agreement §2.1). 3% promotional rate if the updated agreement is signed by Dec 31, 2026.",
    evidence:
      "Scout Independent Contractor Agreement v1.13, sent by DocuSign on Dec 4, 2026 by Stephen M. Kuhn, Managing Partner. The updated agreement replaces a prior scout agreement (§7.5).",
    since: "2026",
    matchKeywords: [],
    matchStages: ["mvp", "seed", "series_a", "series_b", "series_c", "growth"],
  },
  {
    id: "levelup",
    name: "LevelUp",
    legalName: "LevelUp Equity Assets Partners",
    status: "active",
    role: "Venture Scout",
    mandate:
      "Venture scout deal sourcing — early-stage startups referred to LevelUp's investment team (CEO Malcolm Smith).",
    sectors: ["Early-stage startups"],
    stages: ["Pre-seed", "Seed"],
    geography: "United States",
    checkSize: "Not published",
    submission: "Direct to the LevelUp team (CEO Malcolm Smith).",
    scoutTerms: "Scout terms per program (not public)",
    evidence:
      "Khalia confirmed she is a LevelUp scout on Oct 17, 2026 — the relationship pre-dates the scout application campaign.",
    since: "2026",
    matchKeywords: [],
    matchStages: ["idea", "mvp", "seed"],
    matchLocations: US_LOCATIONS,
  },
  {
    id: "lvlup",
    name: "LvlUp Ventures",
    status: "active",
    role: "Venture Scout (VC-in-Residence network)",
    mandate:
      "LvlUp's venture scouts source early-stage startups and brief founders on the LvlUp fund that fits them. Funds: First Check Fund (idea stage through pre-seed, $1K–$10K checks, every industry and region), Seed Fund (up to $250K for startups with traction and early product-market fit, sector-agnostic), and the B2B SaaS Non-Dilutive Fund ($25K–$3.5M for US-incorporated B2B SaaS companies with $10K+ MRR and 6+ months operating). A deal is credited to the scout when the founder applies through the LvlUp Funding Application, selects “Venture Scout” and enters the scout's name and email. LvlUp Ventures is a different firm from LevelUp Equity Assets Partners.",
    sectors: ["Sector-agnostic", "B2B SaaS"],
    stages: ["Idea", "Pre-seed", "Seed"],
    geography: "Global — startups and scouts from any country",
    checkSize: "First Check $1K–$10K; Seed up to $250K (average $150K–$250K); B2B SaaS non-dilutive $25K–$3.5M",
    submission:
      "Founders apply through the LvlUp Funding Application (lvlup.vc/apply/funding-application) and select “Venture Scout” with Khalia's name and email so the deal is credited to her. Deal status is tracked in the LvlUp deal tracker after login.",
    scoutTerms:
      "Scouts earn on the deals they source that get funded, through equity and carry participation or cash payouts; compensation varies by fund and no percentage is published. Program expectation: at least 1 deal per month and monthly published content.",
    evidence:
      "Khalia confirmed on Dec 9, 2026 that LvlUp Ventures accepted her as a scout. No acceptance email exists in info@ or the SFH Gmail (both fully searched Dec 9, 2026) — the acceptance reached her outside those mailboxes. Note: LvlUp's own application form is currently a non-transmitting preview (“nothing was sent”), so no duplicate application exists from Dec 9, 2026.",
    since: "2026",
    matchKeywords: [],
    matchStages: ["idea", "mvp", "seed"],
  },
  {
    id: "deep-checks",
    name: "Deep Checks",
    status: "active",
    role: "Venture Scout",
    mandate:
      "Deep Checks (deepchecks.vc) is a founder-to-investor matching platform built by Julian Capital, a deeptech seed fund. A team of 40+ deeptech VCs reviews every submitted deck on a ~2.5-week cycle and forwards the strongest to thesis-fit investors writing $250K–$10M checks; Deep Checks itself can co-invest $200K into select startups. HARD RULE: the startup must make something physical — machines, parts, materials, chemicals — no pure software and no pure pharmaceuticals, no exceptions. Valuations below ~$30M, any country. Sectors: hardware, robotics, space, energy, materials, semiconductors/chips, defense, medtech (hardware), climate (hardware), batteries, quantum (hardware), transportation (hardware), food & agriculture (hardware), biotech.",
    sectors: ["Deeptech", "Hardware", "Robotics", "Space", "Energy", "Materials", "Semiconductors", "Defense", "Medtech", "Climate", "Batteries", "Quantum", "Biotech"],
    stages: ["Idea", "Pre-seed", "Seed"],
    geography: "Global — physical-product deeptech only",
    checkSize: "Network VCs write $250K–$10M per check; Deep Checks can co-invest $200K",
    submission:
      "Founders submit their deck at deepchecks.vc/submit (1-minute form). Scouts source and help diligence deeptech deals inside the scout community.",
    scoutTerms:
      "Curated, invite-only scout group of fewer than 25 people. Scouts get carry participation in deals they source and help diligence, plus monthly LP calls and the scout community.",
    evidence:
      "Khalia named Deep Checks among the scout networks she already belongs to on Dec 8, 2026, directed on Dec 9, 2026 that Deep Checks be counted with her networks, and confirmed the same day, when asked directly, that she IS a Deep Checks scout (\"Déjalo como Scout — sí lo soy\"). Separately, Deep Checks also appears on the SFH website as a Technology partner (src/config/partners.ts). No acceptance email exists in info@ or the SFH Gmail — the same pattern as Flashpoint and LvlUp. Deep Checks publishes no AUM, so it is not part of the $1.5B documented-capital total.",
    since: "2026",
    matchKeywords: ["robotics", "hardware", "space", "energy", "materials", "semiconductor", "chips", "defense", "batteries", "quantum", "medtech", "aerospace", "sensors", "drones", "manufacturing", "climate", "biotech"],
    matchStages: ["idea", "mvp", "seed"],
  },
  {
    id: "ganas",
    name: "Ganas Ventures",
    status: "active",
    role: "Deal Partner",
    mandate:
      "Ganas Ventures (ganas.vc) is a Latina-led fund investing $100K checks in pre-seed and seed, community-driven startups headquartered in the US or Latin America. Post-money valuation caps: $5M at pre-seed, $10M at seed. Delaware C Corps (or a Cayman holdco over a DE LLC). Sector-agnostic EXCEPT no physical products. Deal Partners refer through their unique link; a partner must stay active with at least one referral every 183 days, and conflicts of interest (own company, or being paid by the referred company) void the carry.",
    sectors: ["Sector-agnostic (no physical products)", "Community-driven"],
    stages: ["Pre-seed", "Seed"],
    geography: "US & Latin America HQ",
    checkSize: "$100K",
    submission:
      "Founders apply through Khalia's unique Ganas Deal Partner referral link (issued by Ganas after selection). First-referral credit only.",
    scoutTerms:
      "Deal Partners earn 20% of the fund's 20% carry — 4% of carry per funded deal they refer. Accredited and unaccredited partners accepted (Canada residents not supported).",
    evidence:
      "Application submitted Dec 9, 2026 via Ganas' public Airtable form (confirmation: \"We're excited to see you join the Ganas Deal Partner family!\"). Khalia confirmed on Dec 9, 2026 that Ganas accepted her as a Deal Partner and directed that Ganas be added to the partners logos and the active networks.",
    since: "2026",
    matchKeywords: [],
    matchStages: ["idea", "mvp", "seed"],
  },
  {
    id: "village-global",
    name: "Village Global",
    status: "pending",
    role: "Network Leader (applied)",
    mandate: "Network Leaders scout program — sector-agnostic early-stage founders; scouts are professors, angels, executives and active founder/CEOs.",
    sectors: ["Sector-agnostic"],
    stages: ["Pre-seed", "Seed"],
    geography: "Global",
    checkSize: "Not published",
    submission: "Application filed Oct 17, 2026 (Typeform).",
    scoutTerms: "Economic upside shared with scouts; scouts asked to co-invest (\"skin in the game\")",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "flashpoint",
    name: "Flashpoint VC",
    status: "active",
    role: "Venture Scout",
    mandate:
      "Scouts send warm introductions to live deals through Multitool, Flashpoint's Chrome plugin. If Flashpoint invests, the scout earns a commission with a 9-month tail, paid after closing and invoiced to Flashpoint. Deals must be companies whose founder the scout knows, that fit the criteria, and that are not in Flashpoint's CRM — or untouched there for 9+ months (existing-CRM deals pay half).",
    sectors: ["Fintech", "Built world", "Healthtech", "B2B SaaS"],
    stages: ["Series A–B (Venture Growth)", "Series A+ (Growth Debt)", "Series C+ (Direct Secondary)"],
    geography: "Europe / Israel only — the startup must be based in Europe or Israel (founder rule, Dec 9, 2026)",
    checkSize:
      "Tickets: $1–5M Venture Growth, $5–15M Growth Debt, $5–10M Direct Secondary. Company criteria: ARR $3M+ with 100%+ growth (Venture Growth); ARR $3M+, 50%+ growth, raising debt now (Growth Debt); ARR $20M+, 50%+ growth, not distressed, no pre-IPO (Direct Secondary). No hardware, biotech or gaming.",
    submission:
      "Warm intros through Multitool, Flashpoint's Chrome plugin. Program lead: Marton Medveczky (marton@flashpoint.capital). Program page: flashpointvc.com/tools/venture-scout-program. Scout Program Overview deck: https://docs.google.com/presentation/d/1kj5HA6BmrNc_dDjEvPh14fH1aILLoTFRkckNr00ebCo/edit?usp=drivesdk",
    scoutTerms:
      "Deal fee with 9-month tail, paid after closing against an invoice to Flashpoint: Venture Growth 2% (cap $30K; $15K if already in their CRM), Growth Debt 1% (cap $30K / $15K), Direct Secondary 1.5% (cap $50K / $25K).",
    evidence:
      "Founder confirmed Dec 8, 2026: Flashpoint replied to her scout application and shared the Scout Program Overview deck (Drive link she provided; deck read and verified Dec 8, 2026 — Flashpoint-branded, program lead Marton Medveczky). The reply is not in info@ or the SFH Gmail (both fully searched Dec 8, 2026).",
    since: "2026-10",
    matchKeywords: [
      "fintech", "financial", "payments", "banking", "healthtech", "health tech",
      "saas", "b2b", "built world", "construction", "proptech", "insurtech",
      "enterprise software",
    ],
    matchStages: ["series_a", "series_b", "series_c", "growth"],
    excludeKeywords: ["hardware", "biotech", "gaming"],
    matchLocations: EUROPE_ISRAEL_LOCATIONS,
  },
  {
    id: "ventioneers",
    name: "Ventioneers",
    status: "active",
    role: "Venture Scout",
    mandate:
      "Scout network for an early-stage fund in AI, robotics and deep tech. Scouts refer high-quality startups through the Scout Portal; if Ventioneers invests, the scout earns a share of the deal's total carry and receives a carry share agreement once the deal closes. They look for companies already VC-backed or with strong traction (revenue, signed LOIs/MOUs, or strategic partnerships); 2+ founders preferred.",
    sectors: ["Deep tech", "AI-enabled B2B SaaS", "Robotics", "AI"],
    stages: ["Seed", "Series A", "Series B", "Series C", "Pre-IPO"],
    geography: "United States / Canada",
    checkSize:
      "Not published — the scout's carry is framed as equivalent to writing a $5K–$100K angel check into the round, with no capital from the scout.",
    submission:
      "Scout Portal at ventioneers.com (Submit a Deal form: company name, website, founder LinkedIn, round details, lead & notable investors, deck link).",
    scoutTerms:
      "20%–50% of the total carry on each referred deal Ventioneers invests in, based on the quality and fit of the opportunity. Carry share agreement issued when the deal closes.",
    evidence:
      "Application submitted Dec 9, 2026; welcome email from scouts@ventioneers.com (Dec 9, 2026, 12:36 AM ET): “Welcome to the Scout Network, Khalia! You're officially part of the Ventioneers scout network.”",
    since: "2026-12",
    matchKeywords: [
      "saas", "b2b", "deep tech", "robotics", "artificial intelligence",
      "enterprise software",
    ],
    matchStages: ["seed", "series_a", "series_b", "series_c", "growth"],
    matchLocations: US_CANADA_LOCATIONS,
  },
  {
    id: "legendary",
    name: "Legendary Ventures",
    status: "pending",
    role: "Venture Scout (applied)",
    mandate: "Scouts program — consumer and retail innovation.",
    sectors: ["Consumer", "Retail tech"],
    stages: ["Pre-seed", "Seed"],
    geography: "United States",
    checkSize: "Not published",
    submission: "Application filed Oct 17, 2026.",
    scoutTerms: "Not public",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "ada-ventures",
    name: "Ada Ventures",
    status: "pending",
    role: "Scout (expression of interest)",
    mandate: "Scout expression of interest — the program re-opens each April. Ada backs UK tech founders post-product / pre-revenue, pre-Series A.",
    sectors: ["UK tech"],
    stages: ["Pre-seed (post-product, pre-revenue)", "Pre-Series A"],
    geography: "United Kingdom",
    checkSize: "£250K–£500K first cheques",
    submission: "Expression of interest filed Oct 17, 2026 (Notion form).",
    scoutTerms: "Upfront fee for sourced investments + longer-term carry-linked incentive",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "hesperian",
    name: "Hesperian Ventures",
    status: "pending",
    role: "Venture Scout (applied)",
    mandate: "Scout program — early-stage technology.",
    sectors: ["Technology"],
    stages: ["Pre-seed", "Seed"],
    geography: "United States",
    checkSize: "Not published",
    submission: "Application filed Oct 17, 2026.",
    scoutTerms: "Not public",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "brinc",
    name: "Brinc Scout Network",
    status: "pending",
    role: "Scout (applied)",
    mandate: "Scout roles sourcing and evaluating startups for Brinc's accelerator programs (Web3 / gaming scout postings).",
    sectors: ["Web3", "Gaming", "Accelerator pipeline"],
    stages: ["Pre-seed", "Seed"],
    geography: "Global (Asia-focused)",
    checkSize: "Not published",
    submission: "Application filed Oct 18, 2026 (Google Form).",
    scoutTerms: "Not public",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "grishin",
    name: "Grishin Robotics",
    status: "pending",
    role: "Venture Scout (applied)",
    mandate: "Venture scout — robotics and frontier technology.",
    sectors: ["Robotics", "AI", "Frontier tech"],
    stages: ["Seed", "Series A"],
    geography: "United States / Global",
    checkSize: "Not published",
    submission: "Application filed Oct 18, 2026.",
    scoutTerms: "Not public",
    evidence: "No reply found in info@ or SFH Gmail as of Dec 8, 2026.",
    since: "2026-10",
  },
  {
    id: "mana",
    name: "Mana Ventures",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate:
      "No scout application exists — Mana takes specific deal submissions through its Submit Scout Deal form, and the scout earns carry on deals Mana funds.",
    sectors: ["Early-stage startups"],
    stages: ["Seed", "Series A"],
    geography: "United States / Global",
    checkSize: "Not published",
    submission: "Submit Scout Deal form at manaventures.vc.",
    scoutTerms: "20–50% carry on submitted deals that Mana funds (per program page, Oct 2026)",
    evidence:
      "Deal channel used in Oct 2026: LuftCar submitted Oct 19, 2026 and Copernic Space submitted Oct 21, 2026 — both confirmed.",
    since: "2026-10",
    matchKeywords: [],
    matchStages: ["seed", "series_a"],
  },
  {
    id: "the-syndicate",
    name: "The Syndicate",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate:
      "Angel syndicate deal submissions — startups raising early rounds are presented to the syndicate's investors.",
    sectors: ["Early-stage startups"],
    stages: ["MVP", "Seed", "Series A"],
    geography: "United States / Global",
    checkSize: "Syndicate allocations vary by deal",
    submission: "Deal submission through The Syndicate platform.",
    scoutTerms: "Per platform terms",
    evidence:
      "Deal channel used in Oct 2026: LuftCar submitted Oct 19, 2026 and Copernic Space submitted Oct 21, 2026 — both confirmed.",
    since: "2026-10",
    matchKeywords: [],
    matchStages: ["mvp", "seed", "series_a"],
  },
  {
    id: "allied",
    name: "Allied Venture Partners",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate:
      "Deal submissions with a chosen allocation — Startup Factory Hub's allocation on file is $80,000.",
    sectors: ["Early-stage startups"],
    stages: ["Seed", "Series A"],
    geography: "United States / Global",
    checkSize: "SFH allocation: $80,000",
    submission: "Deal submission through Allied Venture Partners.",
    scoutTerms: "Per platform terms",
    evidence:
      "Deal channel used in Oct 2026: LuftCar submitted Oct 19, 2026 and Copernic Space submitted Oct 21, 2026 — both confirmed, at the $80,000 allocation Khalia chose.",
    since: "2026-10",
    matchKeywords: [],
    matchStages: ["seed", "series_a"],
  },
  {
    id: "proof-vc",
    name: "Proof VC",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate: "Deal referrals through Proof VC's web contact form.",
    sectors: ["Early-stage startups"],
    stages: ["Seed", "Series A"],
    geography: "United States",
    checkSize: "Not published",
    submission: "Web contact form at Proof VC.",
    scoutTerms: "Per firm terms",
    evidence:
      "Deal channel used in Oct 2026: Copernic Space referred through the contact form on Oct 21, 2026 — confirmed.",
    since: "2026-10",
    matchKeywords: [],
    matchStages: ["seed", "series_a"],
    matchLocations: US_LOCATIONS,
  },
  {
    id: "shl-capital",
    name: "SHL Capital",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate:
      "Email deal referrals to Sahil Lavingia's SHL Capital — early-stage software and SaaS companies.",
    sectors: ["SaaS", "Software"],
    stages: ["MVP", "Seed", "Series A"],
    geography: "United States / Global",
    checkSize: "Not published",
    submission: "Email referral to sahil@gumroad.com.",
    scoutTerms: "Per firm terms",
    evidence:
      "Deal channel used in Oct 2026: Copernic Space referral email sent from info@ on Oct 21, 2026 and verified in Sent.",
    since: "2026-10",
    matchKeywords: ["saas", "software"],
    matchStages: ["mvp", "seed", "series_a"],
  },
  {
    id: "laconia",
    name: "Laconia",
    status: "active",
    role: "Deal referral channel (no scout application)",
    mandate:
      "Deal referrals to Laconia Capital — seed-stage B2B software companies; referrals by email to the cooperative address.",
    sectors: ["B2B software", "SaaS"],
    stages: ["Seed", "Series A"],
    geography: "United States",
    checkSize: "Not published",
    submission: "Email referral to cooperative@laconia.vc, or Laconia's startup submission form.",
    scoutTerms: "Per firm terms",
    evidence:
      "Deal channel used in Oct 2026: Copernic Space referral email sent from info@ on Oct 21, 2026 and verified in Sent.",
    since: "2026-10",
    matchKeywords: ["b2b", "saas", "software"],
    matchStages: ["seed", "series_a"],
    matchLocations: US_LOCATIONS,
  },
];

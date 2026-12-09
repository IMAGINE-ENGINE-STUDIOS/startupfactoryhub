// Deck analysis for VC matching: when a startup completes its profile or
// uploads/changes its pitch deck, the client fires this function
// (fire-and-forget). It reads the deck from the public pitch-decks bucket,
// extracts the numbers profiles don't carry (revenue, ARR, growth, raise),
// scores the company against the VC Networks criteria and stores the result
// in company_deck_analysis + vc_network_matches for the Admin VC Networks tab.
//
// Auth: the service-role key, a platform admin's JWT, or the JWT of the
// user who owns the company (the triggers fire from the owner's session in
// PitchDeckUpload / CompanyProfileManager). Everyone else is rejected.
//
// Signal extraction is deterministic regex rules first; when the shared AI
// helper (../_shared/ai.ts) has a provider key configured, one AI call fills
// any gaps. Values are only ever taken from the profile/deck text — unknown
// stays null, never invented.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { aiKeysConfigured, routeChat } from "../_shared/ai.ts";

const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const MAX_DECK_TEXT = 60_000;

// ---------------------------------------------------------------------------
// Criteria — mirror of the ACTIVE networks in src/config/vc-networks.ts
// (matchKeywords / matchStages / excludeKeywords / minRevenue). Keep in sync
// with that file; it stays the source of truth for display, this is the
// server-side scoring copy.
// ---------------------------------------------------------------------------
interface NetworkCriteria {
  id: string;
  matchKeywords: string[];
  matchStages: string[];
  excludeKeywords?: string[];
  minRevenue?: number;
  matchLocations?: string[];
}

const US_LOCATIONS: string[] = [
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

const EUROPE_ISRAEL_LOCATIONS: string[] = [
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

const US_CANADA_LOCATIONS: string[] = [
  ...US_LOCATIONS,
  "canada", "canadian", "toronto", "vancouver", "montreal", "ottawa",
  "calgary", "waterloo", "ontario", "british columbia", "alberta", "quebec",
];

const CRITERIA: NetworkCriteria[] = [
  {
    id: "7bc",
    matchKeywords: [
      "ai", "artificial intelligence", "machine learning", "space", "aerospace",
      "robotics", "deep tech", "quantum", "photonics", "defense", "satellite",
      "climate", "energy", "biotech", "health", "neuro",
    ],
    matchStages: ["series_b", "series_c", "growth"],
    minRevenue: 100_000_000, // 7BC only takes companies generating $100M+
  },
  { id: "advantary", matchKeywords: [], matchStages: ["mvp", "seed", "series_a", "series_b", "series_c", "growth"] },
  { id: "levelup", matchKeywords: [], matchStages: ["idea", "mvp", "seed"], matchLocations: US_LOCATIONS },
  { id: "lvlup", matchKeywords: [], matchStages: ["idea", "mvp", "seed"] }, // LvlUp Ventures: sector-agnostic, any country
  { id: "ganas", matchKeywords: [], matchStages: ["idea", "mvp", "seed"] }, // Ganas: sector-agnostic, no physical products, US/LatAm
  {
    id: "deep-checks", // Deep Checks: physical-product deeptech only, no pure software
    matchKeywords: [
      "robotics", "hardware", "space", "energy", "materials", "semiconductor",
      "chips", "defense", "batteries", "quantum", "medtech", "aerospace",
      "sensors", "drones", "manufacturing", "climate", "biotech",
    ],
    matchStages: ["idea", "mvp", "seed"],
  },
  {
    id: "flashpoint",
    matchKeywords: [
      "fintech", "financial", "payments", "banking", "healthtech", "health tech",
      "saas", "b2b", "built world", "construction", "proptech", "insurtech",
      "enterprise software",
    ],
    matchStages: ["series_a", "series_b", "series_c", "growth"],
    excludeKeywords: ["hardware", "biotech", "gaming"],
    matchLocations: EUROPE_ISRAEL_LOCATIONS, // Flashpoint: Europe / Israel only
  },
  {
    id: "ventioneers", // 20–50% of total carry per funded referral; US/Canada only
    matchKeywords: [
      "saas", "b2b", "deep tech", "robotics", "artificial intelligence",
      "enterprise software",
    ],
    matchStages: ["seed", "series_a", "series_b", "series_c", "growth"],
    matchLocations: US_CANADA_LOCATIONS,
  },
  { id: "mana", matchKeywords: [], matchStages: ["seed", "series_a"] },
  { id: "the-syndicate", matchKeywords: [], matchStages: ["mvp", "seed", "series_a"] },
  { id: "allied", matchKeywords: [], matchStages: ["seed", "series_a"] },
  { id: "proof-vc", matchKeywords: [], matchStages: ["seed", "series_a"], matchLocations: US_LOCATIONS },
  { id: "shl-capital", matchKeywords: ["saas", "software"], matchStages: ["mvp", "seed", "series_a"] },
  { id: "laconia", matchKeywords: ["b2b", "saas", "software"], matchStages: ["seed", "series_a"], matchLocations: US_LOCATIONS },
];

// Flashpoint bars (from their scout deck, in vc-networks.ts): every strategy
// needs ARR $3M+; Venture Growth wants 100%+ growth, Growth Debt / Direct
// Secondary 50%+.
const FLASHPOINT_MIN_ARR = 3_000_000;

// ---------------------------------------------------------------------------
// Signals
// ---------------------------------------------------------------------------
interface Signals {
  revenue_usd: number | null;
  arr_usd: number | null;
  growth_pct: number | null;
  sector_keywords: string[];
  stage_signal: string | null;
  geography: string | null;
  business_model: string | null;
  raising_usd: number | null;
  valuation_usd: number | null;
  hq_location: string | null;
}

const emptySignals = (): Signals => ({
  revenue_usd: null,
  arr_usd: null,
  growth_pct: null,
  sector_keywords: [],
  stage_signal: null,
  geography: null,
  business_model: null,
  raising_usd: null,
  valuation_usd: null,
  hq_location: null,
});

function amountToUsd(numStr: string, suffix?: string): number | null {
  const n = parseFloat(numStr.replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  const mult = suffix ? ({ k: 1e3, m: 1e6, b: 1e9 } as Record<string, number>)[suffix.toLowerCase()] ?? 1 : 1;
  return Math.round(n * mult);
}

/** Dollar amounts appearing within ~90 chars after (or just before) a keyword. */
function amountsNear(text: string, keywords: string[], skipIf?: RegExp): number[] {
  const out: number[] = [];
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    let idx = 0;
    while ((idx = lower.indexOf(kw, idx)) !== -1) {
      const win = text.slice(Math.max(0, idx - 30), idx + kw.length + 90);
      if (!skipIf || !skipIf.test(win)) {
        let m: RegExpExecArray | null;
        const dollar = /\$\s*([\d][\d,]*(?:\.\d+)?)\s*([kmb])?\b/gi;
        while ((m = dollar.exec(win))) {
          const v = amountToUsd(m[1], m[2]);
          if (v != null) out.push(v);
        }
        const spelled = /([\d][\d,]*(?:\.\d+)?)\s*(million|billion|thousand)\b/gi;
        while ((m = spelled.exec(win))) {
          const v = amountToUsd(m[1], m[2][0]);
          if (v != null) out.push(v);
        }
      }
      idx += kw.length;
    }
  }
  return out;
}

function percentsNear(text: string, keywords: string[]): number[] {
  const out: number[] = [];
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    let idx = 0;
    while ((idx = lower.indexOf(kw, idx)) !== -1) {
      const win = text.slice(Math.max(0, idx - 30), idx + kw.length + 90);
      let m: RegExpExecArray | null;
      const re = /(\d+(?:\.\d+)?)\s*%/g;
      while ((m = re.exec(win))) {
        const v = parseFloat(m[1]);
        if (Number.isFinite(v) && v > 0 && v <= 10_000) out.push(v);
      }
      idx += kw.length;
    }
  }
  return out;
}

const SECTOR_VOCAB = [
  "fintech", "healthtech", "health tech", "edtech", "proptech", "insurtech",
  "cleantech", "agtech", "foodtech", "legaltech", "hrtech", "cybersecurity",
  "ecommerce", "e-commerce", "logistics", "mobility", "gaming", "biotech",
  "hardware", "software", "saas", "b2b", "b2c", "marketplace", "ai",
  "artificial intelligence", "machine learning", "space", "aerospace",
  "robotics", "quantum", "photonics", "defense", "satellite", "climate",
  "energy", "blockchain", "web3", "crypto", "construction", "payments",
  "banking", "financial", "enterprise software", "deep tech", "neuro",
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function keywordHit(text: string, keyword: string): boolean {
  return new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i").test(text);
}

function ruleSignals(company: any, deckText: string): Signals {
  const s = emptySignals();
  const profileText = [company.name, company.industry ?? "", company.description ?? "", company.location ?? "", ...(company.looking_for ?? [])].join(" ");
  const text = `${profileText}\n${deckText}`;

  const arr = amountsNear(text, ["arr", "annual recurring revenue", "recurring revenue"]);
  if (arr.length) s.arr_usd = Math.max(...arr);

  // "revenue" windows that are really ARR don't count as revenue.
  const revenue = amountsNear(text, ["revenue", "sales", "turnover", "top line"], /arr|recurring/i);
  if (revenue.length) s.revenue_usd = Math.max(...revenue);

  const growth = percentsNear(text, ["growth", "growing", "grew", "yoy", "year over year", "year-over-year"]);
  if (growth.length) s.growth_pct = Math.max(...growth);

  const raising = amountsNear(text, ["raising", "raise of", "seeking", "round of", "our ask", "the ask"]);
  if (raising.length) s.raising_usd = Math.max(...raising);
  else if (typeof company.funding_amount === "number" && company.funding_amount > 0) s.raising_usd = company.funding_amount;

  const valuation = amountsNear(text, ["valuation", "valued at", "pre-money", "post-money", "pre money", "post money"]);
  if (valuation.length) s.valuation_usd = Math.max(...valuation);

  // HQ as stated in the deck: "headquartered in X", "based in X", "HQ: X".
  const hqPatterns = [
    /(?:headquartered|based|located|hq)\s*(?:in|:)\s*([A-Z][A-Za-z]+(?:[ ,]+[A-Z][A-Za-z]+){0,3})/,
    /\bHQ\s*[-–—]\s*([A-Z][A-Za-z]+(?:[ ,]+[A-Z][A-Za-z]+){0,3})/,
  ];
  for (const re of hqPatterns) {
    const m = deckText.match(re);
    if (m) { s.hq_location = m[1].trim().replace(/\s+/g, " "); break; }
  }

  const lower = text.toLowerCase().replace(/[_-]+/g, " ");
  s.sector_keywords = SECTOR_VOCAB.filter((k) => keywordHit(lower, k));

  const stagePatterns: [RegExp, string][] = [
    [/series\s*c\b/i, "series_c"],
    [/series\s*b\b/i, "series_b"],
    [/series\s*a\b/i, "series_a"],
    [/pre[-\s]?seed/i, "idea"],
    [/seed\s+(round|stage|funding)/i, "seed"],
    [/growth\s+stage/i, "growth"],
  ];
  for (const [re, stage] of stagePatterns) {
    if (re.test(deckText)) { s.stage_signal = stage; break; }
  }

  s.geography = company.location || null;

  const models: [string, string][] = [
    ["saas", "SaaS"], ["subscription", "Subscription"], ["marketplace", "Marketplace"],
    ["b2b", "B2B"], ["b2c", "B2C"], ["hardware", "Hardware"], ["platform", "Platform"],
  ];
  for (const [kw, label] of models) {
    if (keywordHit(lower, kw)) { s.business_model = label; break; }
  }
  return s;
}

const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;

/** One AI pass over profile + deck text to fill gaps the rules missed. */
async function aiSignals(company: any, deckText: string, base: Signals): Promise<Signals> {
  if (!aiKeysConfigured() || !deckText) return base;
  try {
    const profileText = [company.name, company.industry ?? "", company.description ?? "", company.location ?? "", company.stage ?? ""].join(" · ");
    const { resp } = await routeChat("standard", {
      messages: [
        {
          role: "system",
          content:
            "You extract facts from startup pitch decks. Reply with ONLY a JSON object with keys: revenue_usd, arr_usd, growth_pct, raising_usd, valuation_usd (numbers or null), sector_keywords (array of short lowercase strings), stage_signal (one of idea|mvp|seed|series_a|series_b|series_c|growth or null), geography (string or null), hq_location (the city and country where the company is headquartered, exactly as stated, or null), business_model (string or null). Use ONLY values stated in the text. If a value is not stated, use null. Never guess, round up, or estimate.",
        },
        { role: "user", content: `PROFILE:\n${profileText}\n\nDECK TEXT:\n${deckText.slice(0, 24_000)}` },
      ],
      max_tokens: 900,
      temperature: 0.1,
      response_format: { type: "json_object" },
    });
    if (!resp.ok) return base;
    const data = await resp.json().catch(() => ({}));
    const content: string = data?.choices?.[0]?.message?.content || "";
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) return base;
    const parsed = JSON.parse(m[0]);
    const out = { ...base };
    // Rules win for numbers they found; AI only fills gaps.
    if (out.revenue_usd == null) out.revenue_usd = numOrNull(parsed.revenue_usd);
    if (out.arr_usd == null) out.arr_usd = numOrNull(parsed.arr_usd);
    if (out.growth_pct == null) out.growth_pct = numOrNull(parsed.growth_pct);
    if (out.raising_usd == null) out.raising_usd = numOrNull(parsed.raising_usd);
    if (out.valuation_usd == null) out.valuation_usd = numOrNull(parsed.valuation_usd);
    if (!out.hq_location && typeof parsed.hq_location === "string") out.hq_location = parsed.hq_location;
    if (!out.stage_signal && typeof parsed.stage_signal === "string") out.stage_signal = parsed.stage_signal;
    if (!out.geography && typeof parsed.geography === "string") out.geography = parsed.geography;
    if (!out.business_model && typeof parsed.business_model === "string") out.business_model = parsed.business_model;
    if (Array.isArray(parsed.sector_keywords)) {
      const extra = parsed.sector_keywords.filter((k: unknown) => typeof k === "string").map((k: string) => k.toLowerCase());
      out.sector_keywords = [...new Set([...out.sector_keywords, ...extra])];
    }
    return out;
  } catch (e) {
    console.error("[analyze-startup] AI pass failed, keeping rule signals", e);
    return base;
  }
}

// ---------------------------------------------------------------------------
// Scoring — same strong/possible logic as src/lib/vc-match.ts, extended with
// the deck signals (revenue bar, Flashpoint ARR/growth bars, deck text in
// the keyword haystack).
// ---------------------------------------------------------------------------
const STAGE_LABELS: Record<string, string> = {
  idea: "Idea", mvp: "MVP", seed: "Seed", series_a: "Series A",
  series_b: "Series B", series_c: "Series C", growth: "Growth",
};

interface ScoredMatch { network_id: string; fit: "strong" | "possible"; reasons: string[] }

function scoreCompany(company: any, signals: Signals, deckText: string): ScoredMatch[] {
  const haystack = [
    company.name, company.industry ?? "", company.description ?? "",
    ...(company.looking_for ?? []),
    signals.sector_keywords.join(" "), signals.business_model ?? "", signals.geography ?? "",
    deckText,
  ].join(" ").toLowerCase().replace(/[_-]+/g, " ");

  const stage = company.stage || signals.stage_signal;
  const revenue = signals.revenue_usd ?? signals.arr_usd;
  const matches: ScoredMatch[] = [];

  for (const network of CRITERIA) {
    // Revenue bar (7BC $100M+): unknown revenue cannot clear it.
    if (network.minRevenue) {
      if (revenue == null || revenue < network.minRevenue) continue;
    }
    // Location filter (Flashpoint: Europe / Israel only; LevelUp / Proof VC
    // / Laconia: United States). Deck HQ wins over the profile location;
    // unknown location cannot pass.
    let locationReason: string | null = null;
    if (network.matchLocations && network.matchLocations.length > 0) {
      const locRaw = signals.hq_location || company.location || signals.geography || "";
      const locText = String(locRaw).toLowerCase().replace(/[_-]+/g, " ");
      const hit = network.matchLocations.find((k) => keywordHit(locText, k));
      if (!hit) continue;
      locationReason = `Location match: ${locRaw}`;
    }
    // Flashpoint: every strategy requires ARR $3M+ when ARR is known.
    if (network.id === "flashpoint" && signals.arr_usd != null && signals.arr_usd < FLASHPOINT_MIN_ARR) continue;

    let excluded = false;
    for (const ex of network.excludeKeywords ?? []) {
      if (keywordHit(haystack, ex)) { excluded = true; break; }
    }
    if (excluded) continue;

    const reasons: string[] = [];
    let sectorHit = false;
    if (network.matchKeywords.length === 0) {
      sectorHit = true;
      reasons.push("Sector-agnostic — any sector qualifies");
    } else {
      const hit = network.matchKeywords.find((k) => keywordHit(haystack, k));
      if (hit) {
        sectorHit = true;
        reasons.push(`Sector match: “${hit}”`);
      }
    }

    let stageHit = false;
    if (stage && network.matchStages.includes(stage)) {
      stageHit = true;
      reasons.push(`Stage match: ${STAGE_LABELS[stage] ?? stage}`);
    }

    if (network.minRevenue && revenue != null) {
      reasons.unshift(
        `Revenue $${Math.round(revenue / 1_000_000)}M (from deck) — clears the fund's $${Math.round(network.minRevenue / 1_000_000)}M revenue bar`,
      );
    }
    if (network.id === "flashpoint" && signals.arr_usd != null) {
      reasons.push(`ARR $${(signals.arr_usd / 1_000_000).toFixed(1)}M (from deck) — clears Flashpoint's $3M ARR bar`);
    }
    if (locationReason) reasons.push(locationReason);

    if (!sectorHit && !stageHit) continue;
    let fit: "strong" | "possible" = sectorHit && stageHit ? "strong" : "possible";
    if (fit === "possible") {
      reasons.push(sectorHit ? "Stage is outside the fund's core range" : "Sector is not clearly in the fund's mandate");
    }

    // Flashpoint growth bars: below 50% fits no strategy; 50–99% fits
    // Growth Debt / Secondary but not Venture Growth (100%+), so cap at
    // possible with the reason stated.
    if (network.id === "flashpoint" && signals.growth_pct != null) {
      if (signals.growth_pct < 50) continue;
      if (signals.growth_pct < 100) {
        fit = "possible";
        reasons.push(`Growth ${signals.growth_pct}% (from deck) — below the 100%+ Venture Growth bar; fits the 50%+ Growth Debt / Secondary bars`);
      } else {
        reasons.push(`Growth ${signals.growth_pct}% (from deck) — clears the 100%+ growth bar`);
      }
    }

    matches.push({ network_id: network.id, fit, reasons });
  }
  return matches;
}

// ---------------------------------------------------------------------------
// Deck download + text extraction
// ---------------------------------------------------------------------------
async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  // Same Deno-compatible pdf-parse entry the parse-document function uses.
  const pdfParse = (await import("npm:pdf-parse@1.1.1/lib/pdf-parse.js")).default;
  const data = await pdfParse(arrayBuffer);
  return String(data?.text || "");
}

function isPdfBytes(buf: ArrayBuffer): boolean {
  const head = new Uint8Array(buf.slice(0, 4));
  return head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46; // %PDF
}

async function fetchDeckText(
  admin: any,
  company: any,
): Promise<{ text: string; status: "done" | "profile_only"; error: string | null }> {
  const url: string | null = company.pitch_deck_url || null;
  if (!url) return { text: "", status: "profile_only", error: null };

  const marker = "/storage/v1/object/public/pitch-decks/";
  try {
    if (url.includes(marker)) {
      const path = decodeURIComponent(url.split(marker)[1].split("?")[0]);
      const { data, error } = await admin.storage.from("pitch-decks").download(path);
      if (error || !data) return { text: "", status: "profile_only", error: `Deck download failed: ${error?.message || "not found"}` };
      const buf = await data.arrayBuffer();
      if (!isPdfBytes(buf) && !path.toLowerCase().endsWith(".pdf")) {
        return { text: "", status: "profile_only", error: "Stored deck is not a PDF" };
      }
      const text = await extractPdfText(buf);
      if (!text.trim()) return { text: "", status: "profile_only", error: "Deck PDF had no extractable text (image-based?)" };
      return { text: text.slice(0, MAX_DECK_TEXT), status: "done", error: null };
    }

    // External deck link (DocSend, Drive, Pitch.com, ...): best effort.
    const resp = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "follow" });
    if (!resp.ok) return { text: "", status: "profile_only", error: `External deck fetch returned ${resp.status}` };
    const contentType = resp.headers.get("content-type") || "";
    if (contentType.includes("pdf") || url.toLowerCase().split("?")[0].endsWith(".pdf")) {
      const buf = await resp.arrayBuffer();
      const text = await extractPdfText(buf);
      if (!text.trim()) return { text: "", status: "profile_only", error: "External deck PDF had no extractable text" };
      return { text: text.slice(0, MAX_DECK_TEXT), status: "done", error: null };
    }
    if (contentType.includes("html") || contentType.includes("text")) {
      const html = await resp.text();
      const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      // Link pages (DocSend etc.) rarely expose the deck itself; only use
      // the page text when there is real substance to it.
      if (text.length > 500) return { text: text.slice(0, MAX_DECK_TEXT), status: "done", error: null };
      return { text: "", status: "profile_only", error: "External deck link did not expose readable deck content" };
    }
    return { text: "", status: "profile_only", error: `External deck content type not readable: ${contentType}` };
  } catch (e) {
    return { text: "", status: "profile_only", error: `Deck read failed: ${e instanceof Error ? e.message : String(e)}` };
  }
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let companyId = "";
  try {
    const body = await req.json().catch(() => ({}));
    companyId = String(body.company_id || "");
    if (!companyId) return json({ error: "company_id is required" }, 400);

    const { data: company, error: companyError } = await admin
      .from("companies")
      .select("*")
      .eq("id", companyId)
      .maybeSingle();
    if (companyError) throw new Error(companyError.message);
    if (!company) return json({ error: "Company not found" }, 404);

    // Auth: service-role key, platform admin, or the company's owner.
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const isServiceKey = token.length > 0 && token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!isServiceKey) {
      if (!token) return json({ error: "Sign in first" }, 401);
      const { data: u } = await admin.auth.getUser(token);
      const user = u?.user;
      if (!user) return json({ error: "Sign in first" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (!isAdmin && company.user_id !== user.id) {
        return json({ error: "Only an admin or the company owner can run this analysis" }, 403);
      }
    }

    const deck = await fetchDeckText(admin, company);
    let signals = ruleSignals(company, deck.text);
    signals = await aiSignals(company, deck.text, signals);
    const matches = scoreCompany(company, signals, deck.text);

    const { error: upsertError } = await admin
      .from("company_deck_analysis")
      .upsert(
        {
          company_id: company.id,
          deck_url: company.pitch_deck_url || null,
          deck_text: deck.text || null,
          signals,
          status: deck.status,
          error: deck.error,
          analyzed_at: new Date().toISOString(),
        },
        { onConflict: "company_id" },
      );
    if (upsertError) throw new Error(upsertError.message);

    const { error: deleteError } = await admin.from("vc_network_matches").delete().eq("company_id", company.id);
    if (deleteError) throw new Error(deleteError.message);
    if (matches.length) {
      const rows = matches.map((m) => ({
        company_id: company.id,
        network_id: m.network_id,
        fit: m.fit,
        reasons: m.reasons,
        signals,
        updated_at: new Date().toISOString(),
      }));
      const { error: insertError } = await admin.from("vc_network_matches").insert(rows);
      if (insertError) throw new Error(insertError.message);
    }

    return json({ company_id: company.id, status: deck.status, signals, matches });
  } catch (e) {
    console.error("[analyze-startup]", e);
    if (companyId) {
      await admin
        .from("company_deck_analysis")
        .upsert(
          {
            company_id: companyId,
            signals: {},
            status: "error",
            error: e instanceof Error ? e.message : String(e),
            analyzed_at: new Date().toISOString(),
          },
          { onConflict: "company_id" },
        )
        .then(() => {}, () => {});
    }
    return json({ error: e instanceof Error ? e.message : "Analysis failed" }, 500);
  }
});

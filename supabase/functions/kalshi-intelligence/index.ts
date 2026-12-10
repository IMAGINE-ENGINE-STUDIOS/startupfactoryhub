// Kalshi Intelligence — read-only predictive-analysis board for the SFH
// Intelligence tab. Pulls public Kalshi market data (no auth required),
// filters it down to startup / tech / investment-relevant prediction series,
// and reshapes it as implied probabilities. This is NOT an exchange surface:
// no orders, no trading — probabilities only.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const KALSHI_BASE = "https://external-api.kalshi.com/trade-api/v2";
const FETCH_TIMEOUT_MS = 12000;
const BOARD_CACHE_MS = 60_000;
const MAX_SERIES = 40;
const MAX_PREDICTIONS = 120;
const SERIES_CATEGORIES = ["Companies", "Science and Technology", "Financials"];

// Genius forecast layer: SFH's own AI estimates, computed with Gemini
// (gemini-2.5-flash via the Generative Language REST API, the same direct
// call shape _shared/ai.ts uses). Forecasts are published next to Kalshi's
// market numbers so their accuracy can be measured over time.
const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 20_000;
const FORECAST_TOP_N = 10;
const FORECAST_CACHE_MS = 6 * 60 * 60_000; // 6 hours
const COVERAGE_CACHE_MS = 24 * 60 * 60_000; // 24 hours
const FAILURE_RETRY_MS = 5 * 60_000; // backoff after a failed Gemini batch

// ---------------------------------------------------------------------------
// Types (loose — Kalshi payloads are large; we only read the fields we need)
// ---------------------------------------------------------------------------

interface KalshiSeries {
  ticker: string;
  title?: string;
  category?: string;
  categories?: string[];
  tags?: string[] | null;
  volume_fp?: string | number;
}

interface KalshiMarket {
  ticker: string;
  event_ticker: string;
  title?: string;
  yes_sub_title?: string;
  custom_strike?: Record<string, unknown> | null;
  status?: string;
  last_price_dollars?: string | number;
  previous_price_dollars?: string | number;
  yes_bid_dollars?: string | number;
  yes_ask_dollars?: string | number;
  volume_fp?: string | number;
  volume_24h_fp?: string | number;
  open_interest_fp?: string | number;
  close_time?: string;
  rules_primary?: string;
}

interface KalshiEvent {
  event_ticker: string;
  series_ticker: string;
  title?: string;
  sub_title?: string;
  category?: string;
  settlement_sources?: { name: string; url: string }[];
  markets?: KalshiMarket[];
}

export type PredictionKind =
  | "fundraising"
  | "ipo"
  | "mna"
  | "leadership"
  | "product"
  | "ai"
  | "company";

export type PredictionEntity = "investment" | "startup" | "tech";

export interface GeniusForecast {
  probability: number; // 0..1
  reason: string;
  generated_at: string; // ISO — when the forecast batch was computed
}

export interface PredictionRow {
  market_ticker: string;
  event_ticker: string;
  series_ticker: string;
  company: string;
  question: string;
  probability: number; // 0..1
  change24: number | null; // percentage points vs previous price
  volume: number;
  volume24h: number;
  openInterest: number;
  closeTime: string | null;
  kind: PredictionKind;
  entity: PredictionEntity;
  genius: GeniusForecast | null;
}

export interface GeniusQuestion {
  id: string;
  question: string;
  category: string;
  resolves_by: string; // ISO date
  resolution_source: string;
}

export interface CoverageItem extends GeniusQuestion {
  genius: GeniusForecast | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function num(v: string | number | undefined | null): number {
  if (v === undefined || v === null || v === "") return 0;
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

async function kalshiFetch(path: string): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${KALSHI_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Kalshi ${res.status} on ${path}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Implied probability: midpoint of yes bid/ask when both are live, else last price. */
export function impliedProbability(m: KalshiMarket): number {
  const bid = num(m.yes_bid_dollars);
  const ask = num(m.yes_ask_dollars);
  if (bid > 0 && ask > 0) return (bid + ask) / 2;
  return num(m.last_price_dollars);
}

/** 24h-style change in percentage points vs the previous price; null when there is no prior quote at all. */
export function changePoints(m: KalshiMarket, probability: number): number | null {
  const prev = num(m.previous_price_dollars);
  const last = num(m.last_price_dollars);
  if (prev === 0 && last === 0) return null;
  return Math.round((probability - prev) * 1000) / 10;
}

const INVESTMENT_RE =
  /Sequoia|Goldman|Morgan Stanley|JPMorgan|Bank of America|Raymond James|Stifel|Needham|BlackRock|Venture Global|Carlyle|KKR|Apollo|Bain Capital|Andreessen|a16z|Tiger Global|SoftBank/i;

const FUNDRAISING_RE = /underwriter|lead.*bank|lead[- ]?left|bank.*public|IPO bank/i;

/**
 * Relevance gate: a series belongs on this board only if it is about company
 * outcomes a founder or investor would track — IPOs, fundraising/underwriting,
 * M&A, AI moves, product launches. Sports/politics/weather never pass.
 */
export function isRelevantSeries(s: KalshiSeries): boolean {
  const tags = s.tags ?? [];
  const title = s.title ?? "";
  if (tags.includes("IPOs")) return true;
  if (tags.includes("M&A")) return true;
  if (tags.includes("AI")) return true;
  if (tags.includes("Product launches")) return true;
  if ((s.ticker ?? "").startsWith("KXIPO")) return true;
  if (/IPO|acquisition|merger/i.test(title)) return true;
  if (FUNDRAISING_RE.test(s.ticker ?? "") || FUNDRAISING_RE.test(title)) return true;
  return false;
}

export function classifyKind(s: KalshiSeries): PredictionKind {
  const tags = s.tags ?? [];
  const title = s.title ?? "";
  const ticker = s.ticker ?? "";
  // Fundraising first: underwriter / lead-bank series also carry IPO tags,
  // but their signal is who funds the exit, not the IPO itself.
  if (FUNDRAISING_RE.test(ticker) || FUNDRAISING_RE.test(title)) return "fundraising";
  if (tags.includes("IPOs") || /IPO/i.test(title) || ticker.startsWith("KXIPO")) return "ipo";
  if (tags.includes("M&A") || /acquisition|merger/i.test(title)) return "mna";
  if (tags.includes("CEOs") || tags.includes("Leadership")) return "leadership";
  if (tags.includes("Product launches")) return "product";
  if (tags.includes("AI")) return "ai";
  return "company";
}

export function classifyEntity(
  company: string,
  seriesTitle: string,
  kind: PredictionKind,
): PredictionEntity {
  if (INVESTMENT_RE.test(company) || INVESTMENT_RE.test(seriesTitle)) return "investment";
  if (kind === "ipo") return "startup";
  return "tech";
}

export function cleanSeriesTitle(title: string): string {
  return title
    .replace(/^when will\s+/i, "")
    .replace(/^will\s+/i, "")
    .replace(/\?+$/, "")
    .trim();
}

export function companyOf(m: KalshiMarket, series: KalshiSeries): string {
  const strike = m.custom_strike ?? {};
  const fromStrike =
    (typeof strike.Company === "string" && strike.Company) ||
    (typeof strike.company === "string" && strike.company) ||
    "";
  if (fromStrike) return fromStrike;
  if (m.yes_sub_title) return m.yes_sub_title;
  return cleanSeriesTitle(series.title ?? series.ticker);
}

export function toRow(m: KalshiMarket, series: KalshiSeries): PredictionRow {
  const probability = impliedProbability(m);
  const company = companyOf(m, series);
  const kind = classifyKind(series);
  return {
    market_ticker: m.ticker,
    event_ticker: m.event_ticker,
    series_ticker: series.ticker,
    company,
    question: m.title ?? "",
    probability,
    change24: changePoints(m, probability),
    volume: num(m.volume_fp),
    volume24h: num(m.volume_24h_fp),
    openInterest: num(m.open_interest_fp),
    closeTime: m.close_time ?? null,
    kind,
    entity: classifyEntity(company, series.title ?? "", kind),
    genius: null,
  };
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

let boardCache: { at: number; payload: unknown } | null = null;

async function buildBoard() {
  // 1. Series lists for the three company-facing categories.
  const byTicker = new Map<string, KalshiSeries>();
  await Promise.all(
    SERIES_CATEGORIES.map(async (category) => {
      const data = await kalshiFetch(
        `/series?category=${encodeURIComponent(category)}&include_volume=true`,
      );
      for (const s of (data.series ?? []) as KalshiSeries[]) {
        if (s.ticker && !byTicker.has(s.ticker)) byTicker.set(s.ticker, s);
      }
    }),
  );

  // 2. Relevance gate + volume ranking.
  const relevant = [...byTicker.values()]
    .filter(isRelevantSeries)
    .sort((a, b) => num(b.volume_fp) - num(a.volume_fp))
    .slice(0, MAX_SERIES);

  if (relevant.length === 0) throw new Error("No relevant Kalshi series found");

  // 3. Open events with nested markets for each series (parallel, fault-tolerant
  //    per series — one bad series must not sink the whole board).
  const rows: PredictionRow[] = [];
  const seen = new Set<string>();
  await Promise.all(
    relevant.map(async (series) => {
      try {
        const data = await kalshiFetch(
          `/events?series_ticker=${encodeURIComponent(series.ticker)}&status=open&with_nested_markets=true&limit=5`,
        );
        for (const ev of (data.events ?? []) as KalshiEvent[]) {
          for (const m of ev.markets ?? []) {
            if (m.status !== "active" || seen.has(m.ticker)) continue;
            seen.add(m.ticker);
            rows.push(toRow(m, series));
          }
        }
      } catch (err) {
        console.error(`kalshi-intelligence: series ${series.ticker} failed`, err);
      }
    }),
  );

  if (rows.length === 0) throw new Error("Kalshi returned no active markets");

  rows.sort((a, b) => b.volume - a.volume);
  const predictions = rows.slice(0, MAX_PREDICTIONS);
  const movers = rows
    .filter((r) => r.change24 !== null)
    .sort((a, b) => Math.abs(b.change24!) - Math.abs(a.change24!))
    .slice(0, 8);

  return {
    updated_at: new Date().toISOString(),
    featured: predictions[0] ?? null,
    movers,
    predictions,
  };
}

async function getBoard() {
  if (boardCache && Date.now() - boardCache.at < BOARD_CACHE_MS) {
    return boardCache.payload as Awaited<ReturnType<typeof buildBoard>>;
  }
  const payload = await buildBoard();
  boardCache = { at: Date.now(), payload };
  return payload;
}

// ---------------------------------------------------------------------------
// Genius forecasts — SFH's own AI estimates (Gemini), never fabricated:
// any failure anywhere in the chain yields nulls, never invented numbers.
// ---------------------------------------------------------------------------

/** One Gemini call returning raw model text, or null on any failure. */
async function geminiText(prompt: string): Promise<string | null> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
        }),
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = ((data.candidates?.[0]?.content?.parts ?? []) as any[])
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("");
    return text || null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// === GENIUS FORECAST PARSING (pure — extracted verbatim by the offline parser test) ===
export function parseForecastJson(
  text: string | null,
  generatedAt: string,
): Map<string, GeniusForecast> {
  const out = new Map<string, GeniusForecast>();
  if (!text) return out;
  let cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch (_) {
    // Tolerate prose around the array: take the outermost [...] span.
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start < 0 || end <= start) return out;
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch (_) {
      return out;
    }
  }
  if (!Array.isArray(parsed)) return out;
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.ticker === "string" ? rec.ticker : rec.id;
    let p = typeof rec.probability === "number" ? rec.probability : Number(rec.probability);
    const reason =
      typeof rec.reason === "string" ? rec.reason.trim().slice(0, 200) : "";
    if (typeof id !== "string" || !id || !Number.isFinite(p) || !reason) continue;
    // Model is asked for 0–100; a value ≤ 1 is read as a 0–1 fraction.
    if (p > 1) p = p / 100;
    p = Math.min(1, Math.max(0, p));
    out.set(id, { probability: p, reason, generated_at: generatedAt });
  }
  return out;
}
// === END GENIUS FORECAST PARSING ===

// --- Forecasts for the top Kalshi rows -------------------------------------

interface ForecastCache {
  at: number;
  ok: boolean;
  map: Map<string, GeniusForecast>;
}
let forecastCache: ForecastCache | null = null;

function daysUntil(iso: string | null): string {
  if (!iso) return "unknown";
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  return Number.isFinite(days) ? `${days}` : "unknown";
}

/**
 * The forecast map for the given top rows. Fresh cache (6h) is served with
 * zero LLM calls; a stale/missing cache triggers ONE batched Gemini call.
 * Failures are cached briefly (backoff) and yield an empty map → nulls.
 */
async function ensureForecasts(
  topRows: PredictionRow[],
): Promise<Map<string, GeniusForecast>> {
  const now = Date.now();
  if (forecastCache) {
    const ttl = forecastCache.ok ? FORECAST_CACHE_MS : FAILURE_RETRY_MS;
    if (now - forecastCache.at < ttl) return forecastCache.map;
  }
  const generatedAt = new Date().toISOString();
  const lines = topRows.map((r) =>
    [
      `ticker: ${r.market_ticker}`,
      `company: ${r.company}`,
      `question: ${r.question}`,
      `kalshi_probability_percent: ${Math.round(r.probability * 1000) / 10}`,
      `change_last_day_points: ${r.change24 === null ? "n/a" : r.change24}`,
      `volume: ${Math.round(r.volume)}`,
      `days_until_close: ${daysUntil(r.closeTime)}`,
    ].join(" | "),
  );
  const prompt =
    `You are a forecasting analyst for Startup Factory Hub. For each prediction-market question below, estimate the probability that the answer is YES. Use base rates for similar events and the evidence given (market price, momentum, volume, time left). Be willing to differ from the market price when the evidence supports it.\n\n` +
    `Return a STRICT JSON array and nothing else: [{"ticker": "<ticker>", "probability": <number 0 to 100>, "reason": "<one short plain sentence, max 140 characters>"}]\n\n` +
    lines.join("\n");
  const text = await geminiText(prompt);
  const map = parseForecastJson(text, generatedAt);
  forecastCache = { at: now, ok: map.size > 0, map };
  return map;
}

function withGenius(
  row: PredictionRow,
  map: Map<string, GeniusForecast>,
): PredictionRow {
  return { ...row, genius: map.get(row.market_ticker) ?? null };
}

// --- Genius coverage: our own questions Kalshi doesn't ask ------------------

export const GENIUS_QUESTIONS: GeniusQuestion[] = [
  {
    id: "global-funding-q1-2027",
    question: "Will global venture funding in Q1 2027 exceed Q1 2026?",
    category: "Fundraising climate",
    resolves_by: "2027-05-15",
    resolution_source: "KPMG Venture Pulse",
  },
  {
    id: "global-tech-ipos-h1-2027",
    question: "Will more than 25 tech companies worldwide complete an IPO in H1 2027?",
    category: "IPO window",
    resolves_by: "2027-07-31",
    resolution_source: "Renaissance Capital / EY Global IPO Trends",
  },
  {
    id: "ai-global-share-2027",
    question: "Will AI startups take more than 40% of global venture dollars in 2027?",
    category: "AI startups",
    resolves_by: "2028-02-15",
    resolution_source: "Crunchbase global reporting",
  },
  {
    id: "vc-2b-funds-2027",
    question: "Will at least three venture firms worldwide announce new funds of $2B or more before July 2027?",
    category: "Venture firms",
    resolves_by: "2027-07-01",
    resolution_source: "Firm announcements / SEC & regulator filings",
  },
  {
    id: "global-exit-value-h1-2027",
    question: "Will global venture-backed exit value in H1 2027 exceed H1 2026?",
    category: "Exits",
    resolves_by: "2027-08-31",
    resolution_source: "PitchBook global data",
  },
  {
    id: "new-unicorns-2027",
    question: "Will more than 80 new unicorns be created worldwide in 2027?",
    category: "Unicorns",
    resolves_by: "2028-01-31",
    resolution_source: "CB Insights unicorn list",
  },
  {
    id: "latam-funding-2027",
    question: "Will venture funding in Latin America grow in 2027 versus 2026?",
    category: "LATAM",
    resolves_by: "2028-03-31",
    resolution_source: "LAVCA annual report",
  },
  {
    id: "europe-funding-2027",
    question: "Will European startups raise more in 2027 than in 2026?",
    category: "Europe",
    resolves_by: "2028-02-28",
    resolution_source: "Dealroom / Atomico State of European Tech",
  },
  {
    id: "florida-formations-2027",
    question: "Will Florida rank in the top 5 US states for new startup formations in 2027?",
    category: "Ecosystem",
    resolves_by: "2028-02-28",
    resolution_source: "US Census Business Formation Statistics",
  },
];

interface CoverageCache {
  at: number;
  ok: boolean;
  items: CoverageItem[];
}
let coverageCache: CoverageCache | null = null;

/**
 * Genius estimates for our own coverage questions. Successful batches are
 * cached 24h; a failed batch yields genius: null on every item ("Estimate
 * pending" in the UI) and is retried after a short backoff — never invented.
 */
async function getCoverage(): Promise<CoverageItem[]> {
  const now = Date.now();
  if (coverageCache) {
    const ttl = coverageCache.ok ? COVERAGE_CACHE_MS : FAILURE_RETRY_MS;
    if (now - coverageCache.at < ttl) return coverageCache.items;
  }
  const generatedAt = new Date().toISOString();
  const lines = GENIUS_QUESTIONS.map((q) =>
    [
      `id: ${q.id}`,
      `question: ${q.question}`,
      `category: ${q.category}`,
      `resolves_by: ${q.resolves_by}`,
      `checked_against: ${q.resolution_source}`,
    ].join(" | "),
  );
  const prompt =
    `You are a forecasting analyst for Startup Factory Hub, a venture builder. For each question below about the GLOBAL startup and venture ecosystem, estimate the probability that the answer is YES. Use historical base rates and known trends for global venture funding, IPO windows, exits, unicorn creation and regional ecosystems. There is no market price for these — they are our own standing questions, and your estimates will be scored against the real outcomes.\n\n` +
    `Return a STRICT JSON array and nothing else: [{"id": "<id>", "probability": <number 0 to 100>, "reason": "<one short plain sentence, max 140 characters>"}]\n\n` +
    lines.join("\n");
  const text = await geminiText(prompt);
  const map = parseForecastJson(text, generatedAt);
  const items: CoverageItem[] = GENIUS_QUESTIONS.map((q) => ({
    ...q,
    genius: map.get(q.id) ?? null,
  }));
  coverageCache = { at: now, ok: map.size > 0, items };
  return items;
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

async function buildDetail(eventTicker: string) {
  const data = await kalshiFetch(
    `/events/${encodeURIComponent(eventTicker)}?with_nested_markets=true`,
  );
  const event = data.event as KalshiEvent | undefined;
  if (!event) throw new Error("Event not found");

  // Series context drives kind/entity classification for the event's markets.
  let series: KalshiSeries = {
    ticker: event.series_ticker,
    title: event.title,
    category: event.category,
  };
  try {
    const sData = await kalshiFetch(
      `/series/${encodeURIComponent(event.series_ticker)}`,
    );
    if (sData.series) series = sData.series as KalshiSeries;
  } catch (_) {
    // Fall back to the event-derived stub above.
  }

  const markets = (event.markets ?? []).map((m) => toRow(m, series));

  // Probability history for the first market — best effort only.
  let history: { ts: number; close: number }[] = [];
  const first = event.markets?.[0];
  if (first) {
    try {
      const end = Math.floor(Date.now() / 1000);
      const start = end - 90 * 24 * 60 * 60;
      const cData = await kalshiFetch(
        `/series/${encodeURIComponent(event.series_ticker)}/markets/${encodeURIComponent(first.ticker)}/candlesticks?start_ts=${start}&end_ts=${end}&period_interval=1440`,
      );
      history = ((cData.candlesticks ?? []) as any[])
        .map((c) => {
          const close = num(c.price?.close_dollars ?? c.price?.close);
          const ts = typeof c.end_period_ts === "number" ? c.end_period_ts : 0;
          return { ts, close };
        })
        .filter((p) => p.ts > 0);
    } catch (_) {
      history = [];
    }
  }

  return {
    event: {
      title: event.title ?? "",
      sub_title: event.sub_title ?? "",
      settlement_sources: event.settlement_sources ?? [],
    },
    markets,
    rules_primary: first?.rules_primary ?? "",
    history,
  };
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const body = await req.json().catch(() => ({}));
    const view = body?.view;

    if (view === "board") {
      const payload = await getBoard();
      // Genius layer: forecasts for the top rows + our own coverage. Both
      // are best-effort — failures attach nulls and never sink the board.
      const map = await ensureForecasts(payload.predictions.slice(0, FORECAST_TOP_N));
      const predictions = payload.predictions.map((r) => withGenius(r, map));
      const byTicker = new Map(predictions.map((r) => [r.market_ticker, r]));
      const genius_coverage = await getCoverage();
      return json({
        ...payload,
        featured: payload.featured
          ? (byTicker.get(payload.featured.market_ticker) ?? payload.featured)
          : null,
        movers: payload.movers.map(
          (m) => byTicker.get(m.market_ticker) ?? withGenius(m, map),
        ),
        predictions,
        genius_coverage,
      });
    }
    if (view === "detail") {
      const eventTicker = typeof body?.event_ticker === "string" ? body.event_ticker : "";
      if (!eventTicker) return json({ error: "event_ticker is required" }, 400);
      const detail = await buildDetail(eventTicker);
      // Attach the Genius forecast for the event's first market, reusing the
      // board forecast cache/compute path — no extra LLM calls beyond it.
      const firstTicker = detail.markets[0]?.market_ticker;
      if (firstTicker) {
        const payload = await getBoard();
        const map = await ensureForecasts(payload.predictions.slice(0, FORECAST_TOP_N));
        const genius = map.get(firstTicker) ?? null;
        if (genius && detail.markets[0]) detail.markets[0] = { ...detail.markets[0], genius };
      }
      return json(detail);
    }
    return json({ error: "Unknown view" }, 400);
  } catch (error) {
    console.error("kalshi-intelligence error:", error);
    return json({ error: "Kalshi data unavailable" }, 502);
  }
});

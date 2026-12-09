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
    return boardCache.payload;
  }
  const payload = await buildBoard();
  boardCache = { at: Date.now(), payload };
  return payload;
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
      return json(await getBoard());
    }
    if (view === "detail") {
      const eventTicker = typeof body?.event_ticker === "string" ? body.event_ticker : "";
      if (!eventTicker) return json({ error: "event_ticker is required" }, 400);
      return json(await buildDetail(eventTicker));
    }
    return json({ error: "Unknown view" }, 400);
  } catch (error) {
    console.error("kalshi-intelligence error:", error);
    return json({ error: "Kalshi data unavailable" }, 502);
  }
});

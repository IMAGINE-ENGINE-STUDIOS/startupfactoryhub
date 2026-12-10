// Genius Predictions — Startup Factory Hub's own predictive-analysis board
// for the Intelligence tab. A standing catalog of questions about the GLOBAL
// startup ecosystem — worldwide and by region (USA, LATAM, Europe, UK, Asia,
// Emirates) — covering funding climate, IPO windows, AI share, mega-funds,
// exits and unicorns. Genius, SFH's own AI, estimates and publishes every
// question, and members vote with their own probabilities — optionally
// staking Global Credits on their call through this function's stake view —
// so both can be scored against real outcomes when each question resolves. Every question
// names the regulator or official registry of its region first, paired with
// the industry source the outcome is checked against. This is analysis, not
// an exchange: no orders, no trading, no market prices — our own estimates.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Genius estimates come from Gemini (gemini-2.5-flash via the Generative
// Language REST API, the same direct call shape _shared/ai.ts uses).
const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 20_000;
const ESTIMATE_CACHE_MS = 24 * 60 * 60_000; // 24 hours
const FAILURE_RETRY_MS = 5 * 60_000; // backoff after a failed Gemini batch

// Credit staking: a member may back their call with Global Credits (the
// same credits used across the platform, balances in user_ai_credits).
// Per-user, per-question lifetime stake cap. Stakes only ever increase —
// there is no withdrawal path — and credits are spent only inside Startup
// Factory Hub: they are never exchanged for money and never transferable
// between users.
const MAX_STAKE_PER_QUESTION = 500;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PredictionRegion =
  | "Global"
  | "USA"
  | "LATAM"
  | "Europe"
  | "UK"
  | "Asia"
  | "Emirates";

export interface GeniusForecast {
  probability: number; // 0..1
  reason: string;
  generated_at: string; // ISO — when the estimate batch was computed
}

export interface GeniusQuestion {
  id: string;
  question: string;
  category: string;
  region: PredictionRegion;
  resolves_by: string; // ISO date
  resolution_source: string;
}

export interface QuestionItem extends GeniusQuestion {
  genius: GeniusForecast | null;
}

// ---------------------------------------------------------------------------
// The catalog — our own standing questions on the global startup ecosystem,
// worldwide and by region. Ecosystem-level only: no named private or member
// startups, ever. Every question names the regulator or official registry
// of its region first, paired with the industry source the outcome will be
// checked against.
// ---------------------------------------------------------------------------

export const GENIUS_QUESTIONS: GeniusQuestion[] = [
  // --- Global -------------------------------------------------------------
  {
    id: "global-funding-q1-2027",
    question: "Will global venture funding in Q1 2027 exceed Q1 2026?",
    category: "Fundraising climate",
    region: "Global",
    resolves_by: "2027-05-15",
    resolution_source: "KPMG Venture Pulse",
  },
  {
    id: "global-tech-ipos-h1-2027",
    question: "Will more than 25 tech companies worldwide complete an IPO in H1 2027?",
    category: "IPO window",
    region: "Global",
    resolves_by: "2027-07-31",
    resolution_source: "SEC EDGAR & national listing registries / Renaissance Capital · EY Global IPO Trends",
  },
  {
    id: "ai-global-share-2027",
    question: "Will AI startups take more than 40% of global venture dollars in 2027?",
    category: "AI startups",
    region: "Global",
    resolves_by: "2028-02-15",
    resolution_source: "Crunchbase global reporting",
  },
  {
    id: "vc-2b-funds-2027",
    question: "Will at least three venture firms worldwide announce new funds of $2B or more before July 2027?",
    category: "Venture firms",
    region: "Global",
    resolves_by: "2027-07-01",
    resolution_source: "SEC Form D filings & regulator fund filings / firm announcements",
  },
  {
    id: "global-exit-value-h1-2027",
    question: "Will global venture-backed exit value in H1 2027 exceed H1 2026?",
    category: "Exits",
    region: "Global",
    resolves_by: "2027-08-31",
    resolution_source: "PitchBook global data",
  },
  {
    id: "new-unicorns-2027",
    question: "Will more than 80 new unicorns be created worldwide in 2027?",
    category: "Unicorns",
    region: "Global",
    resolves_by: "2028-01-31",
    resolution_source: "CB Insights unicorn list",
  },
  {
    id: "global-seed-deals-2027",
    question: "Will the number of seed-stage deals worldwide be higher in 2027 than in 2026?",
    category: "Seed stage",
    region: "Global",
    resolves_by: "2028-02-15",
    resolution_source: "Crunchbase global reporting",
  },
  {
    id: "median-series-a-2027",
    question: "Will the median Series A round size worldwide be larger in 2027 than in 2026?",
    category: "Fundraising climate",
    region: "Global",
    resolves_by: "2028-02-28",
    resolution_source: "Carta / Crunchbase",
  },
  {
    id: "fintech-funding-2027",
    question: "Will global fintech venture funding grow in 2027 versus 2026?",
    category: "Fintech",
    region: "Global",
    resolves_by: "2028-03-15",
    resolution_source: "KPMG Pulse of Fintech",
  },
  {
    id: "digital-health-funding-2027",
    question: "Will global digital-health venture funding grow in 2027 versus 2026?",
    category: "Healthtech",
    region: "Global",
    resolves_by: "2028-02-28",
    resolution_source: "Rock Health",
  },
  {
    id: "cvc-participation-2027",
    question: "Will corporate venture capital participate in a larger share of global deals in 2027 than in 2026?",
    category: "Venture firms",
    region: "Global",
    resolves_by: "2028-02-28",
    resolution_source: "CB Insights State of CVC",
  },
  {
    id: "ai-10b-round-2027",
    question: "Will at least one AI startup raise a round at a valuation of $10B or more before October 2027?",
    category: "AI startups",
    region: "Global",
    resolves_by: "2027-10-01",
    resolution_source: "SEC Form D filings / company announcements · Crunchbase",
  },
  // --- USA ----------------------------------------------------------------
  {
    id: "usa-funding-2027",
    question: "Will US venture funding grow in 2027 versus 2026?",
    category: "Fundraising climate",
    region: "USA",
    resolves_by: "2028-02-15",
    resolution_source: "SEC Form D filings / KPMG Venture Pulse",
  },
  {
    id: "usa-tech-ipos-2027",
    question: "Will more US tech companies complete an IPO in 2027 than in 2026?",
    category: "IPO window",
    region: "USA",
    resolves_by: "2028-01-31",
    resolution_source: "SEC S-1 filings (EDGAR) / Renaissance Capital",
  },
  {
    id: "florida-formations-2027",
    question: "Will Florida rank in the top 5 US states for new startup formations in 2027?",
    category: "Ecosystem",
    region: "USA",
    resolves_by: "2028-02-28",
    resolution_source: "Florida Division of Corporations / US Census Business Formation Statistics",
  },
  // --- LATAM --------------------------------------------------------------
  {
    id: "latam-funding-2027",
    question: "Will venture funding in Latin America grow in 2027 versus 2026?",
    category: "Fundraising climate",
    region: "LATAM",
    resolves_by: "2028-03-31",
    resolution_source: "CVM Brazil · CNBV México · CMF Chile · SFC Colombia / LAVCA annual report",
  },
  {
    id: "latam-ipos-2027",
    question: "Will at least three Latin American tech companies complete an IPO in 2027?",
    category: "IPO window",
    region: "LATAM",
    resolves_by: "2028-01-31",
    resolution_source: "CVM Brazil · BMV México listing registries / LAVCA",
  },
  // --- Europe -------------------------------------------------------------
  {
    id: "europe-funding-2027",
    question: "Will European startups raise more in 2027 than in 2026?",
    category: "Fundraising climate",
    region: "Europe",
    resolves_by: "2028-02-28",
    resolution_source: "National company registries / Dealroom · Atomico State of European Tech",
  },
  {
    id: "europe-ipos-2027",
    question: "Will more European tech companies complete an IPO in 2027 than in 2026?",
    category: "IPO window",
    region: "Europe",
    resolves_by: "2028-01-31",
    resolution_source: "National market regulators · Euronext listings / EY Global IPO Trends",
  },
  // --- UK -----------------------------------------------------------------
  {
    id: "uk-funding-2027",
    question: "Will UK startup funding grow in 2027 versus 2026?",
    category: "Fundraising climate",
    region: "UK",
    resolves_by: "2028-02-28",
    resolution_source: "Companies House filings / Dealroom",
  },
  {
    id: "uk-tech-ipos-2027",
    question: "Will at least five UK tech companies list on the London Stock Exchange in 2027?",
    category: "IPO window",
    region: "UK",
    resolves_by: "2028-01-31",
    resolution_source: "FCA filings · LSE admissions / Dealroom",
  },
  // --- Asia ---------------------------------------------------------------
  {
    id: "asia-funding-2027",
    question: "Will venture funding in Asia grow in 2027 versus 2026?",
    category: "Fundraising climate",
    region: "Asia",
    resolves_by: "2028-03-31",
    resolution_source: "MAS Singapore · SEBI India filings / KPMG Venture Pulse",
  },
  {
    id: "asia-unicorns-2027",
    question: "Will Asia create more new unicorns in 2027 than in 2026?",
    category: "Unicorns",
    region: "Asia",
    resolves_by: "2028-01-31",
    resolution_source: "CB Insights unicorn list / KPMG Venture Pulse",
  },
  // --- Emirates -----------------------------------------------------------
  {
    id: "emirates-funding-2027",
    question: "Will venture funding in the UAE grow in 2027 versus 2026?",
    category: "Fundraising climate",
    region: "Emirates",
    resolves_by: "2028-03-31",
    resolution_source: "DIFC · ADGM registries / MAGNiTT",
  },
  {
    id: "emirates-unicorn-2027",
    question: "Will at least one UAE-based startup become a unicorn in 2027?",
    category: "Unicorns",
    region: "Emirates",
    resolves_by: "2028-01-31",
    resolution_source: "DIFC · ADGM registries / MAGNiTT",
  },
];

// ---------------------------------------------------------------------------
// Genius estimates — SFH's own AI (Gemini), never fabricated: any failure
// anywhere in the chain yields nulls, never invented numbers.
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

interface EstimateCache {
  at: number;
  ok: boolean;
  updatedAt: string;
  items: QuestionItem[];
}
let estimateCache: EstimateCache | null = null;

/**
 * Genius estimates for the whole catalog. ONE batched Gemini call per batch;
 * successful batches are cached 24h, a failed batch yields genius: null on
 * every item ("Estimate pending" in the UI) and is retried after a short
 * backoff — numbers are never invented, and the board never fails here.
 * Member votes are written ONLY through this function's stake view (one
 * auditable path): the client reads its own votes and the community stats
 * directly under RLS, but every vote write goes through handleStake below.
 */
async function getQuestions(): Promise<{ updatedAt: string; items: QuestionItem[] }> {
  const now = Date.now();
  if (estimateCache) {
    const ttl = estimateCache.ok ? ESTIMATE_CACHE_MS : FAILURE_RETRY_MS;
    if (now - estimateCache.at < ttl) {
      return { updatedAt: estimateCache.updatedAt, items: estimateCache.items };
    }
  }
  const generatedAt = new Date().toISOString();
  const lines = GENIUS_QUESTIONS.map((q) =>
    [
      `id: ${q.id}`,
      `question: ${q.question}`,
      `category: ${q.category}`,
      `region: ${q.region}`,
      `resolves_by: ${q.resolves_by}`,
      `checked_against: ${q.resolution_source}`,
    ].join(" | "),
  );
  const prompt =
    `You are Genius, the forecasting analyst of Startup Factory Hub, a venture builder. For each question below about the GLOBAL startup and venture ecosystem — worldwide and by region — estimate the probability that the answer is YES. Use historical base rates and known trends for global and regional venture funding, IPO windows, exits, unicorn creation and regional ecosystems. These are Startup Factory Hub's own standing questions — there is no market price for them — and your estimates will be published and later scored against the real outcomes, so be honest and calibrated rather than dramatic.\n\n` +
    `Return a STRICT JSON array and nothing else: [{"id": "<id>", "probability": <number 0 to 100>, "reason": "<one short plain sentence, max 140 characters>"}]\n\n` +
    lines.join("\n");
  const text = await geminiText(prompt);
  const map = parseForecastJson(text, generatedAt);
  const items: QuestionItem[] = GENIUS_QUESTIONS.map((q) => ({
    ...q,
    genius: map.get(q.id) ?? null,
  }));
  const ok = map.size > 0;
  estimateCache = {
    at: now,
    ok,
    updatedAt: ok ? generatedAt : new Date().toISOString(),
    items,
  };
  return { updatedAt: estimateCache.updatedAt, items };
}

/**
 * Featured question: the one resolving soonest that carries a Genius
 * estimate; if none carries one yet, the soonest-resolving question overall
 * (its hero shows "Estimate pending").
 */
function pickFeatured(items: QuestionItem[]): QuestionItem | null {
  if (items.length === 0) return null;
  const byResolution = [...items].sort((a, b) =>
    a.resolves_by.localeCompare(b.resolves_by)
  );
  return byResolution.find((q) => q.genius) ?? byResolution[0];
}

// ---------------------------------------------------------------------------
// Staking — POST { view: "stake", question_id, probability, stake }
// ---------------------------------------------------------------------------

type JsonFn = (body: unknown, status?: number) => Response;

interface StakeResult {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Records a member's vote, optionally backed by additional Global Credits.
 *
 * - The caller is verified from their JWT (agent-runtime pattern: an anon
 *   client carrying the caller's Authorization header + auth.getUser()).
 * - `stake` is the ADDITIONAL amount to add to the member's stake on this
 *   question (0 = probability-only change, always free). Stakes only ever
 *   increase; the per-question lifetime total is capped at
 *   MAX_STAKE_PER_QUESTION credits.
 * - Additional stake is charged through the service-role ai_credits_consume
 *   RPC (the only way credits move, per platform rules). The RPC returns
 *   the new balance, or -1 without deducting when the balance is
 *   insufficient — in that case nothing is written and the member gets an
 *   honest "not enough credits" answer.
 * - The vote row is upserted only after a successful charge. If the upsert
 *   fails, the charge is refunded in full via ai_credits_grant (idempotent
 *   by ledger ref) — credits are never kept for a vote that was not
 *   recorded.
 */
async function handleStake(req: Request, body: any, json: JsonFn): Promise<Response> {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return json({ error: "Service configuration is unavailable" }, 503);
  }

  const authed = createClient(url, anonKey, {
    global: {
      headers: { Authorization: req.headers.get("Authorization") ?? "" },
    },
  });
  const {
    data: { user },
  } = await authed.auth.getUser();
  if (!user) return json({ error: "Sign in to cast your call." }, 401);

  const questionId = typeof body?.question_id === "string" ? body.question_id : "";
  const question = GENIUS_QUESTIONS.find((q) => q.id === questionId);
  if (!question) return json({ error: "Unknown question." }, 400);

  const probability = body?.probability;
  if (
    typeof probability !== "number" ||
    !Number.isInteger(probability) ||
    probability < 0 ||
    probability > 100
  ) {
    return json({ error: "Your call must be a whole number between 0 and 100." }, 400);
  }
  const additional = body?.stake;
  if (
    typeof additional !== "number" ||
    !Number.isInteger(additional) ||
    additional < 0
  ) {
    return json({ error: "Stake must be a whole number of credits, 0 or more." }, 400);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  // Current vote (if any) — stakes accumulate and only ever increase.
  const { data: existing, error: readError } = await admin
    .from("prediction_votes")
    .select("probability, stake_credits")
    .eq("question_id", questionId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) {
    console.error("genius-predictions stake read failed", readError);
    return json({ error: "Your vote could not be saved — please try again." }, 500);
  }
  const currentStake = Number(existing?.stake_credits ?? 0) || 0;
  const newStake = currentStake + additional;
  if (newStake > MAX_STAKE_PER_QUESTION) {
    return json(
      {
        error: `The most you can stake on one question is ${MAX_STAKE_PER_QUESTION} credits — you already have ${currentStake} on this one.`,
      },
      400,
    );
  }

  // Charge first (only when adding stake). ai_credits_consume returns the
  // new balance, or -1 without deducting when insufficient.
  let newBalance: number | null = null;
  if (additional > 0) {
    const { data: nb, error: consumeError } = await admin.rpc("ai_credits_consume", {
      _user_id: user.id,
      _amount: additional,
      _reason: "genius-predictions:stake:" + questionId,
    });
    if (consumeError) {
      console.error("genius-predictions credit consume failed", consumeError);
      return json({ error: "Could not check your credits. Please try again." }, 500);
    }
    if (nb === null || nb === undefined || Number(nb) < 0) {
      return json(
        {
          error:
            "Not enough credits for that stake. You earn 5 free credits every day, or your plan adds more each month.",
          code: "no_credits",
        },
        402,
      );
    }
    newBalance = Number(nb);
  }

  const { data: voteRow, error: upsertError } = await admin
    .from("prediction_votes")
    .upsert(
      {
        question_id: questionId,
        user_id: user.id,
        probability,
        stake_credits: newStake,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "question_id,user_id" },
    )
    .select("question_id, probability, stake_credits")
    .single();

  if (upsertError || !voteRow) {
    console.error("genius-predictions vote upsert failed", upsertError);
    // Refund the charge in full — never keep credits for an unrecorded vote.
    if (additional > 0) {
      const { error: refundError } = await admin.rpc("ai_credits_grant", {
        _user_id: user.id,
        _amount: additional,
        _reason: "genius-predictions:stake-refund",
        _ref: "prediction-stake-refund:" + crypto.randomUUID(),
      });
      if (refundError) {
        console.error("genius-predictions stake refund failed", refundError);
      }
    }
    return json({ error: "Your vote could not be saved — please try again." }, 500);
  }

  // Fresh community stats for this question (best effort — the vote itself
  // is already recorded either way).
  const { data: statRow } = await admin
    .from("prediction_vote_stats")
    .select("question_id, vote_count, forecaster_count, total_staked, weighted_probability")
    .eq("question_id", questionId)
    .maybeSingle();

  const result: StakeResult = {
    status: 200,
    body: {
      ok: true,
      vote: voteRow,
      balance: newBalance,
      stats: statRow ?? null,
    },
  };
  return json(result.body, result.status);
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
      const { updatedAt, items } = await getQuestions();
      return json({
        updated_at: updatedAt,
        featured: pickFeatured(items),
        questions: items,
      });
    }
    if (view === "stake") {
      return await handleStake(req, body, json);
    }
    return json({ error: "Unknown view" }, 400);
  } catch (error) {
    console.error("genius-predictions error:", error);
    return json({ error: "Prediction data unavailable" }, 502);
  }
});

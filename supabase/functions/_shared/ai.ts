// Credits: Imagine Engine Studios Corp.
// Direct-provider AI client. Uses OPENAI_API_KEY, GROQ_API_KEY and GEMINI_API_KEY from
// Supabase secrets. No Lovable gateway. `aiFetch` is a drop-in replacement for the old
// OpenAI-style chat-completions fetch so existing callers keep their request/response shapes.

export type Tier = "fast" | "standard" | "vision" | "heavy" | "free" | "llama";
export type Provider = "groq" | "gemini" | "openai" | "ollama" | "brain";

const URLS: Record<Provider, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
  ollama: "", // resolved from OLLAMA_BASE_URL at call time
  brain: "", // resolved from CLOUDFLARE_BRAIN_URL at call time (the founder's own Genius Brain worker)
};
const SECRETS: Record<Provider, string> = { groq: "GROQ_API_KEY", gemini: "GEMINI_API_KEY", openai: "OPENAI_API_KEY", ollama: "OLLAMA_API_KEY", brain: "CLOUDFLARE_API_TOKEN" };

// Self-hosted Ollama (OpenAI-compatible /v1/chat/completions), e.g. the user's own
// GPU box behind a tunnel. Empty = provider skipped silently.
const ollamaUrl = () => {
  const base = (Deno.env.get("OLLAMA_BASE_URL") || "").replace(/\/+$/, "");
  return base ? `${base}/chat/completions` : "";
};

// The founder's own Genius Brain: a Cloudflare Worker serving Llama 3.3 70B
// (Workers AI) behind an OpenAI-compatible /v1/chat/completions endpoint,
// authenticated with the BRAIN_KEY (stored as the CLOUDFLARE_API_TOKEN secret).
const brainUrl = () => {
  const base = (Deno.env.get("CLOUDFLARE_BRAIN_URL") || "").replace(/\/+$/, "");
  if (!base) return "";
  return base.endsWith("/chat/completions") ? base : `${base}/v1/chat/completions`;
};

export const CHAINS: Record<Tier, [Provider, string][]> = {
  fast: [["groq", "openai/gpt-oss-20b"], ["groq", "llama-3.3-70b-versatile"], ["gemini", "gemini-3.1-flash-lite"], ["openai", "gpt-4o-mini"]],
  standard: [["groq", "openai/gpt-oss-120b"], ["groq", "llama-3.3-70b-versatile"], ["gemini", "gemini-3.5-flash-lite"], ["openai", "gpt-4o-mini"]],
  vision: [["groq", "qwen/qwen3.8-27b"], ["gemini", "gemini-3.5-flash-lite"], ["openai", "gpt-4o-mini"]],
  heavy: [["openai", "gpt-4.1"], ["gemini", "gemini-3.8-flash"], ["gemini", "gemini-3.5-flash-lite"]],
  // Groq free-plan models only (no paid OpenAI hop).
  free: [["groq", "openai/gpt-oss-120b"], ["groq", "openai/gpt-oss-20b"], ["groq", "llama-3.3-70b-versatile"], ["groq", "qwen/qwen3.8-27b"], ["gemini", "gemini-3.5-flash-lite"]],
  // Llama: the founder's own Genius Brain (Workers AI Llama 3.3 70B) first,
  // then self-hosted Ollama, then Groq-hosted Llama.
  llama: [["brain", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], ["ollama", "llama3.1:8b"], ["groq", "llama-3.3-70b-versatile"], ["groq", "llama-3.1-8b-instant"]],
};

// USD per 1M tokens [input, output] — provider list prices.
export const PRICES: Record<string, [number, number]> = {
  "openai/gpt-oss-20b": [0.075, 0.3],
  "openai/gpt-oss-120b": [0.15, 0.6],
  "llama-3.3-70b-versatile": [0.59, 0.79],
  "qwen/qwen3.8-27b": [0.8, 4],
  "gemini-3.1-flash-lite": [0.25, 1.5],
  "gemini-3.5-flash-lite": [0.3, 2.5],
  "gemini-3.8-flash": [1.5, 7.5], // full price; half until 2026-12-31
  "gpt-4o-mini": [0.15, 0.6],
  "gpt-4.1": [2, 8],
  "llama-3.1-8b-instant": [0.05, 0.08],
  "llama3.1:8b": [0, 0], // self-hosted: no provider cost
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [0, 0], // founder's own Workers AI brain; metered by the worker itself
};
export const costUsd = (model: string, inTok: number, outTok: number) => {
  const p = PRICES[model] || [2, 10];
  return (inTok * p[0] + outTok * p[1]) / 1_000_000;
};

const keyOf = (p: Provider) => Deno.env.get(SECRETS[p]) || "";
/** Truthy when at least one direct provider key is configured. */
export const aiKeysConfigured = () => (keyOf("groq") || keyOf("gemini") || keyOf("openai") || ollamaUrl() ? "direct" : "");

const jsonResp = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

const hasImages = (messages: any[]) =>
  (messages || []).some((m) => Array.isArray(m?.content) && m.content.some((c: any) => c?.type === "image_url"));

function tierFor(model: string, messages: any[]): Tier {
  if (hasImages(messages)) return "vision";
  if (/llama/i.test(model)) return "llama";
  if (/lite|8b|instant|20b/.test(model)) return "fast";
  return "standard";
}

const RETRY = new Set([400, 401, 403, 404, 408, 413, 429, 500, 502, 503, 504]);

export interface RouteResult { resp: Response; provider: Provider | null; model: string }

/** Calls the tier's provider chain, falling back on missing keys / 413 / 429 / 5xx. */
export async function routeChat(tier: Tier, body: Record<string, unknown>, keyOverrides: Partial<Record<Provider, string>> = {}, selected?: { provider: Provider; model: string }, opts?: { llamaOnly?: boolean }): Promise<RouteResult> {
  const clean: Record<string, unknown> = { ...body };
  delete clean.modalities; delete clean.reasoning_effort; delete clean.reasoning; delete clean.provider;
  let last: RouteResult | null = null;
  // The llama tier is Llama-first by design, but if every Llama hop fails
  // (e.g. the Groq key loses Llama access) the whole platform must not go
  // dark: fall through to the standard chain. Llama stays first, so it
  // takes over again automatically when it serves.
  // opts.llamaOnly (founder rule, 2026-11-14 — open-source models only,
  // never report a run as Llama unless Llama served it): the chain stops
  // at the Llama hops. If none serve, the caller gets the failure and
  // handles it honestly instead of a non-Llama model silently serving.
  const tierChain: [Provider, string][] = tier === "llama"
    ? opts?.llamaOnly
      ? [...CHAINS.llama]
      : [...CHAINS.llama, ...CHAINS.standard.filter(([p, m]) => !CHAINS.llama.some(([lp, lm]) => lp === p && lm === m))]
    : CHAINS[tier];
  // A pinned provider/model is tried FIRST, but a failure there (a model the
  // key cannot serve, an outage, a rate limit) must not kill the request:
  // fall through to the tier's normal chain, the same pattern the llama
  // tier uses above. The pin takes over again automatically when it serves.
  const chain: [Provider, string][] = selected
    ? [[selected.provider, selected.model], ...tierChain.filter(([p, m]) => !(p === selected.provider && m === selected.model))]
    : tierChain;
  for (const [prov, model] of chain) {
    const url = prov === "ollama" ? ollamaUrl() : prov === "brain" ? brainUrl() : URLS[prov];
    const key = keyOf(prov) || String(keyOverrides[prov] || "");
    if (!url || (!key && prov !== "ollama")) { console.warn(`[ai] skip ${prov}/${model}: no url/key`); continue; }
    const payload: Record<string, unknown> = { ...clean, model };
    if (prov === "openai" && payload.max_tokens) { payload.max_completion_tokens = payload.max_tokens; delete payload.max_tokens; }
    if (prov === "groq" && Number(payload.max_tokens) > 8000) payload.max_tokens = 8000;
    if (prov === "groq" && /gpt-oss|qwen/.test(model)) { payload.reasoning_format = "hidden"; if (/gpt-oss/.test(model)) { delete payload.reasoning_format; payload.include_reasoning = false; /* gpt-oss reasons BEFORE its first visible token; at the default effort that was a minute of dead air in chat (founder report 2026-10-26). Pin effort low on these conversational routes — deep-reasoning work belongs on the heavy tier. */ payload.reasoning_effort = "low"; } }
    if (payload.stream) payload.stream_options = { include_usage: true };
    if (prov === "gemini") delete payload.stream_options;
    if (model === "gemini-3.8-flash") payload.reasoning_effort = "low"; // its thinking counts against max_tokens
    try {
      const send = () => fetch(url, {
        method: "POST",
        headers: key ? { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let resp = await send();
      // rate limited: wait the provider's suggested time (max 6s) and try the same model once more
      if (resp.status === 429) {
        const ra = Number(resp.headers.get("retry-after")) || 2;
        console.warn(`[ai] ${prov}/${model} 429, retrying in ${Math.min(ra, 6)}s`);
        await new Promise((r) => setTimeout(r, Math.min(ra, 6) * 1000));
        resp = await send();
      }
      if (resp.ok) return { resp, provider: prov, model };
      last = { resp, provider: prov, model };
      if (!RETRY.has(resp.status)) return last;
      console.warn(`[ai] ${prov}/${model} ${resp.status}: ${(await resp.clone().text()).slice(0, 300)}`);
    } catch (e) {
      console.warn(`[ai] ${prov}/${model} network error`, e);
    }
  }
  return last || { resp: jsonResp({ error: "AI provider keys are not configured" }, 503), provider: null, model: "" };
}

async function toInline(url: string): Promise<{ mime: string; data: string }> {
  const m = url.match(/^data:([^;]+);base64,(.+)$/);
  if (m) return { mime: m[1], data: m[2] };
  const r = await fetch(url);
  const buf = new Uint8Array(await r.arrayBuffer());
  let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { mime: r.headers.get("content-type") || "image/png", data: btoa(s) };
}

async function geminiParts(messages: any[]) {
  const parts: any[] = [];
  for (const m of messages || []) {
    if (typeof m.content === "string") parts.push({ text: m.content });
    else for (const c of m.content || []) {
      if (c.type === "text") parts.push({ text: c.text });
      else if (c.type === "image_url") { const i = await toInline(c.image_url?.url || ""); parts.push({ inline_data: { mime_type: i.mime, data: i.data } }); }
    }
  }
  return parts;
}

/** Image generation / editing — Gemini image model, OpenAI gpt-image-1 fallback (generation only). */
async function imageRequest(body: any): Promise<Response> {
  const gk = keyOf("gemini");
  if (gk) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent?key=${gk}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: await geminiParts(body.messages) }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }),
    });
    if (r.ok) {
      const d = await r.json();
      const ps = d.candidates?.[0]?.content?.parts || [];
      const img = ps.find((p: any) => p.inlineData || p.inline_data);
      const inl = img?.inlineData || img?.inline_data;
      const text = ps.filter((p: any) => p.text).map((p: any) => p.text).join("");
      return jsonResp({ choices: [{ message: { role: "assistant", content: text, images: inl ? [{ type: "image_url", image_url: { url: `data:${inl.mimeType || inl.mime_type};base64,${inl.data}` } }] : [] } }] });
    }
    if (!RETRY.has(r.status) || !keyOf("openai")) return r;
  }
  const ok = keyOf("openai");
  if (!ok) return jsonResp({ error: "AI provider keys are not configured" }, 503);
  const prompt = (body.messages || []).map((m: any) => typeof m.content === "string" ? m.content : (m.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join(" ")).join("\n");
  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST", headers: { Authorization: `Bearer ${ok}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1024x1024" }),
  });
  if (!r.ok) return r;
  const d = await r.json();
  const b64 = d.data?.[0]?.b64_json;
  return jsonResp({ choices: [{ message: { role: "assistant", content: "", images: b64 ? [{ type: "image_url", image_url: { url: `data:image/png;base64,${b64}` } }] : [] } }] });
}

/** Live web search grounding via Gemini's google_search tool. */
async function searchRequest(body: any): Promise<Response> {
  const gk = keyOf("gemini");
  if (!gk) return (await routeChat("standard", { messages: body.messages })).resp;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${gk}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: await geminiParts(body.messages) }], tools: [{ google_search: {} }] }),
  });
  if (!r.ok) return r;
  const d = await r.json();
  const text = (d.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
  return jsonResp({ choices: [{ message: { role: "assistant", content: text } }] });
}

/** Responses-API style call (input string, streamed output_text deltas) served by the chat router. */
async function responsesRequest(body: any): Promise<Response> {
  const messages = typeof body.input === "string" ? [{ role: "user", content: body.input }] : body.input;
  const { resp } = await routeChat(/mini|nano|luna/.test(String(body.model)) ? "fast" : "standard", { messages });
  if (!resp.ok) return resp;
  const d = await resp.json();
  const text = d.choices?.[0]?.message?.content ?? "";
  if (!body.stream) return jsonResp({ output_text: text });
  const sse = `data: ${JSON.stringify({ type: "response.output_text.delta", delta: text })}\n\ndata: ${JSON.stringify({ type: "response.completed", response: { output_text: text } })}\n\ndata: [DONE]\n\n`;
  return new Response(sse, { headers: { "Content-Type": "text/event-stream" } });
}

/**
 * Drop-in replacement for `fetch(<old gateway url>, init)`. Reads the OpenAI-style body,
 * picks a tier from the requested model, and routes to the direct providers.
 */
export async function aiFetch(url: string, init: RequestInit & { tier?: Tier } = {}): Promise<Response> {
  const body = JSON.parse(String(init.body || "{}"));
  if (String(url).includes("/responses")) return responsesRequest(body);
  const model = String(body.model || "");
  if (/image/.test(model) || (Array.isArray(body.modalities) && body.modalities.includes("image"))) return imageRequest(body);
  if (Array.isArray(body.tools) && body.tools.some((t: any) => t?.type === "google_search")) return searchRequest(body);
  return (await routeChat(init.tier || tierFor(model, body.messages), body)).resp;
}

// The morning brief: what a member has today and what to do first, ready at
// the hour they chose.
//
//   { mode: "drain" }     every few minutes, from pg_cron (service key only)
//   { mode: "settings" }  the member turns it on or off, or changes the hour
//   { mode: "now" }       today's brief, without waiting for the hour
//   { mode: "opened" }    the member has seen a brief
//
// Members read brief_settings and morning_briefs directly (row level
// security) but only this function writes them. A brief costs 1 credit, and
// nothing when the model was not needed or did not answer.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { corsHeaders } from "../_shared/credit-gate.ts";
import { deepseekConfig } from "../agent-runtime/deepseek.ts";
import { loadNotes } from "../agent-runtime/memory.ts";
import {
  type Brief,
  briefMessages,
  clip,
  localDate,
  needsAttention,
  nextRun,
  readAnswer,
  shouldPause,
  stillHolds,
  validTimezone,
} from "./brief.ts";
import { aboutMember, collect } from "./facts.ts";

const CREDITS = 1;
const REASON = "morning-brief";
const BATCH = 40; // members per tick
const AT_ONCE = 8;
const STUCK_MS = 10 * 60_000; // a brief still being written after this died
const LATE_MS = 6 * 3_600_000; // later than this it is no longer morning
const KEEP_DAYS = 30;

const env = (name: string) => Deno.env.get(name) ?? "";
const admin: any = createClient(
  env("SUPABASE_URL"),
  env("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false } },
);

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const must = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

// ── The model: DeepSeek first, Gemini when it does not answer ──

const GEMINI = {
  url:
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  model: "gemini-3.5-flash-lite",
};

async function choose(
  messages: { role: string; content: string }[],
  items: Brief["items"],
): Promise<{ summary: string; first: Brief["first"]; model: string } | null> {
  const deepseek = deepseekConfig(env);
  const gemini = env("GEMINI_API_KEY");
  const chain = [
    ...(deepseek ? [deepseek] : []),
    ...(gemini ? [{ ...GEMINI, apiKey: gemini }] : []),
  ];
  for (const { url, model, apiKey } of chain) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        // Thinking counts against the same limit as the answer.
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          max_tokens: 4800,
        }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) {
        throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
      }
      const data = await res.json();
      const picked = readAnswer(
        String(data.choices?.[0]?.message?.content ?? ""),
        items,
      );
      if (picked) return { ...picked, model };
      console.error("morning-brief unusable answer from", model);
    } catch (e) {
      console.error("morning-brief", model, "failed", e);
    }
  }
  return null;
}

// ── One brief ──

interface Settings {
  user_id: string;
  enabled: boolean;
  hour: number;
  minute: number;
  timezone: string;
  language: string;
  next_run_at: string | null;
}

async function isAdmin(userId: string): Promise<boolean> {
  return Boolean(must(
    await admin.from("user_roles").select("role")
      .eq("user_id", userId).eq("role", "admin").maybeSingle(),
  ));
}

async function charge(userId: string): Promise<boolean> {
  const balance = must(
    await admin.rpc("ai_credits_consume", {
      _user_id: userId,
      _amount: CREDITS,
      _reason: REASON,
    }),
  );
  return Number(balance) >= 0;
}

async function refund(userId: string, briefId: string) {
  const { error } = await admin.rpc("ai_credits_grant", {
    _user_id: userId,
    _amount: CREDITS,
    _reason: `${REASON}:refund`,
    _ref: `${REASON}:refund:${briefId}:${crypto.randomUUID()}`,
  });
  if (error) console.error("morning-brief refund failed", userId, error);
}

async function compose(
  s: Settings,
  briefId: string,
  now: Date,
): Promise<{ content: Brief; model: string | null; credits: number }> {
  const { items, googleFailed } = await collect(
    admin,
    s.user_id,
    s.timezone,
    s.language,
    now,
  );
  const facts = { items, ...(googleFailed ? { googleFailed } : {}) };
  const bare = (note: Brief["note"]) => ({
    content: { summary: "", first: [], note, ...facts },
    model: null,
    credits: 0,
  });
  if (!needsAttention(items)) return bare("quiet");

  const last = must(
    await admin.from("morning_briefs").select("content, language")
      .eq("user_id", s.user_id).eq("status", "done").neq("id", briefId)
      .order("brief_date", { ascending: false }).limit(1).maybeSingle(),
  ) as { content: Brief; language: string } | null;
  if (last && last.language === s.language && stillHolds(last.content, items)) {
    const { summary, first } = last.content;
    return { content: { summary, first, ...facts }, model: null, credits: 0 };
  }

  const [notes, company, free] = await Promise.all([
    loadNotes(admin, s.user_id),
    aboutMember(admin, s.user_id),
    isAdmin(s.user_id),
  ]);
  const about = [
    company,
    ...notes.slice(0, 20).map((n) =>
      `- ${clip(n.title, 80)}: ${clip(n.content, 300)}`
    ),
  ].filter(Boolean).join("\n");

  if (!free && !await charge(s.user_id)) return bare("no_credits");
  const picked = await choose(
    briefMessages(items, about, s.language, s.timezone, now),
    items,
  );
  if (!picked) {
    if (!free) await refund(s.user_id, briefId);
    return bare("no_model");
  }
  return {
    content: { summary: picked.summary, first: picked.first, ...facts },
    model: picked.model,
    credits: free ? 0 : CREDITS,
  };
}

/** Writes today's brief, or returns null when the member already has it. */
async function writeBrief(s: Settings, now: Date): Promise<Brief | null> {
  const day = localDate(s.timezone, now);
  // One row a day: whoever inserts it writes the brief.
  await admin.from("morning_briefs").delete()
    .eq("user_id", s.user_id).eq("brief_date", day).eq("status", "writing")
    .lt("created_at", new Date(now.getTime() - STUCK_MS).toISOString());
  const { data: row, error } = await admin.from("morning_briefs")
    .insert({ user_id: s.user_id, brief_date: day, language: s.language })
    .select("id").single();
  if (error?.code === "23505") return null;
  if (error) throw error;
  try {
    const { content, model, credits } = await compose(s, row.id, now);
    must(
      await admin.from("morning_briefs").update({
        status: "done",
        content,
        model,
        credits_charged: credits,
      }).eq("id", row.id),
    );
    return content;
  } catch (e) {
    await admin.from("morning_briefs").delete().eq("id", row.id);
    throw e;
  }
}

// ── The clock ──

const NOTICE: Record<string, [string, string]> = {
  en: ["Your morning brief is ready", "See what comes first today."],
  es: ["Tu resumen de la mañana está listo", "Mira qué va primero hoy."],
};

async function runDue(s: Settings, now: Date): Promise<void> {
  const next = nextRun(s.timezone, s.hour, s.minute, now).toISOString();
  // Only the tick that moves the clock writes this brief.
  const claimed = must(
    await admin.from("brief_settings")
      .update({ next_run_at: next })
      .eq("user_id", s.user_id).eq("enabled", true)
      .eq("next_run_at", s.next_run_at).select("user_id"),
  ) as unknown[];
  if (!claimed.length) return;
  if (now.getTime() - Date.parse(String(s.next_run_at)) > LATE_MS) return;

  const recent = must(
    await admin.from("morning_briefs").select("opened_at, content")
      .eq("user_id", s.user_id).eq("status", "done")
      .order("brief_date", { ascending: false }).limit(KEEP_DAYS),
  ) as { opened_at: string | null; content: Brief }[];
  if (shouldPause(recent)) {
    must(
      await admin.from("brief_settings")
        .update({ next_run_at: null, paused_at: now.toISOString() })
        .eq("user_id", s.user_id).select("user_id"),
    );
    return;
  }

  const brief = await writeBrief(s, now);
  if (!brief || brief.note === "quiet") return;
  const [title, message] = NOTICE[s.language] ?? NOTICE.en;
  const { error } = await admin.from("notifications").insert({
    user_id: s.user_id,
    type: "morning_brief",
    title,
    message,
  });
  if (error) console.error("morning-brief notice failed", error);
}

async function drain(): Promise<void> {
  const now = new Date();
  const due = must(
    await admin.from("brief_settings").select("*")
      .eq("enabled", true).lte("next_run_at", now.toISOString())
      .order("next_run_at", { ascending: true }).limit(BATCH),
  ) as Settings[];
  const queue = [...due];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        await runDue(s, now);
      } catch (e) {
        console.error("morning-brief failed for", s.user_id, e);
      }
    }
  }));
  await admin.from("morning_briefs").delete().lt(
    "brief_date",
    new Date(now.getTime() - KEEP_DAYS * 864e5).toISOString().slice(0, 10),
  );
}

// The Vault's copy of the service key can be another generation than the
// one in the environment (see drainAcceptedKeys in agent-runtime).
function isService(req: Request): boolean {
  const keys = new Set(
    [env("SUPABASE_SERVICE_ROLE_KEY"), env("AGENT_DRAIN_TOKEN")]
      .filter(Boolean),
  );
  try {
    const raw = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}");
    for (const v of Object.values(raw) as any[]) {
      const key = typeof v === "string" ? v : v?.key ?? v?.value;
      if (typeof key === "string" && key) keys.add(key);
    }
  } catch { /* not JSON: the other keys may still match */ }
  const bearer = (req.headers.get("Authorization") ?? "")
    .replace(/^Bearer\s+/i, "");
  return keys.has(bearer) || keys.has(req.headers.get("apikey") ?? "");
}

// ── What members ask for ──

const whole = (v: unknown, max: number) =>
  Number.isInteger(v) && Number(v) >= 0 && Number(v) <= max ? Number(v) : null;

async function saveSettings(userId: string, body: any): Promise<Response> {
  const hour = whole(body.hour, 23);
  const minute = whole(body.minute, 59);
  const timezone = validTimezone(body.timezone);
  const language = /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  if (hour === null || minute === null || !timezone) {
    return reply({ error: "That time could not be read." }, 400);
  }
  const enabled = body.enabled === true;
  const saved = must(
    await admin.from("brief_settings").upsert({
      user_id: userId,
      enabled,
      hour,
      minute,
      timezone,
      language,
      next_run_at: enabled
        ? nextRun(timezone, hour, minute, new Date()).toISOString()
        : null,
      paused_at: null,
      updated_at: new Date().toISOString(),
    }).select("*").single(),
  );
  return reply({ settings: saved });
}

async function handleMember(req: Request, body: any): Promise<Response> {
  const token = (req.headers.get("Authorization") ?? "")
    .replace(/^Bearer\s+/i, "");
  const { data } = token
    ? await admin.auth.getUser(token)
    : { data: { user: null } };
  const userId = data.user?.id;
  if (!userId) return reply({ error: "Please sign in first." }, 401);

  if (body.mode === "settings") return await saveSettings(userId, body);

  if (body.mode === "opened") {
    must(
      await admin.from("morning_briefs")
        .update({ opened_at: new Date().toISOString() })
        .eq("user_id", userId).eq("status", "done").is("opened_at", null)
        .select("id"),
    );
    return reply({ status: "ok" });
  }

  if (body.mode === "now") {
    const settings = must(
      await admin.from("brief_settings").select("*")
        .eq("user_id", userId).maybeSingle(),
    ) as Settings | null;
    if (!settings?.enabled) {
      return reply({ error: "Turn the morning brief on first." }, 409);
    }
    await writeBrief(settings, new Date());
    return reply({ status: "ok" });
  }
  return reply({ error: "Unknown request." }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.mode === "drain") {
      if (!isService(req)) return reply({ error: "Forbidden" }, 403);
      // pg_net does not wait for the briefs, so the work goes on after this.
      (globalThis as any).EdgeRuntime.waitUntil(
        drain().catch((e) => console.error("morning-brief drain failed", e)),
      );
      return reply({ status: "ok", deepseek: deepseekConfig(env) !== null });
    }
    return await handleMember(req, body ?? {});
  } catch (e) {
    console.error("morning-brief failed", e);
    return reply({ error: "Something went wrong. Please try again." }, 500);
  }
});

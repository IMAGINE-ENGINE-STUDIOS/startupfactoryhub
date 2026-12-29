// A coding run: one approved task that Claude carries out in a computer of
// its own (Claude Managed Agents), where it writes, runs and tests code.
//
// Anthropic keeps the run going, so nothing here has to stay up: we start a
// session with a spending limit, then read how it is doing whenever the
// member looks or the every-minute queue passes by. Members never read or
// write the table: they go through the code_* modes of agent-runtime.
import type Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { creditsForCost } from "../../_shared/plan-credits.ts";

export const MODEL = "claude-opus-5-6";
/** The most one task may cost us, in cents. */
export const MAX_CENTS = 200;
/** Too little to finish even a small task. */
const MIN_CREDITS = 25;
const DAILY_RUNS = 5;
const DAILY_RUNS_ADMIN = 30;
const RUN_MS = 60 * 60_000;
const LEASE_MS = 25_000;
// Files show up a few seconds after the session stops.
const FILES_LAG_MS = 10_000;
const BETAS: Anthropic.Beta.AnthropicBeta[] = ["managed-agents-2026-04-01"];

const SYSTEM =
  `You are the coding agent of Startup Factory Hub, a platform for founders. You work alone in a fresh Linux computer: nobody can answer questions while you work, so make sensible choices and state them at the end.

Do exactly the task you are given, with real working code and no placeholders. Run it and test it before you finish, and fix what fails. If something could not be tested here, say so.

The computer reaches package managers but no other site, and has no access to the member's accounts, keys or data. Never ask for a password or key, and never put one in code: read it from an environment variable and say which one is needed.

Put everything the member should receive in /mnt/session/outputs/. A single file goes there as it is. For a project of several files, put one .zip of the whole project there, without node_modules or build caches, with a README that says how to run it. For something visual, also put one self-contained .html file there that opens by itself in a browser, when that is possible.

Finish with a short message in the language of the task, for someone who may not be a programmer: what you made, what you tested, the file to open first, and anything still missing. Work economically: your budget is small, so do not explore or polish beyond the task.`;

const AGENT = {
  name: "Startup Factory Hub coding agent",
  model: { id: MODEL, effort: "medium" },
  system: SYSTEM,
  tools: [{
    type: "agent_toolset_20260401",
    default_config: { enabled: true, permission_policy: { type: "auto" } },
    configs: [
      { name: "web_fetch", enabled: false },
      { name: "web_search", enabled: false },
    ],
  }],
} satisfies Anthropic.Beta.AgentCreateParams;

const ENVIRONMENT = {
  name: "Startup Factory Hub coding",
  config: {
    type: "cloud",
    networking: { type: "limited", allow_package_managers: true },
  },
} satisfies Anthropic.Beta.EnvironmentCreateParams;

export interface CodeFile {
  id: string;
  name: string;
  size: number;
}
export interface Run {
  id: string;
  task_id: string;
  user_id: string;
  goal: string;
  status: string;
  budget_cents: number;
  reserved: number;
  credits: number;
  cost_cents: number;
  session_id: string | null;
  journal: { at: string; text: string }[];
  files: CodeFile[];
  answer: string | null;
  created_at: string;
}
export interface Deps {
  // deno-lint-ignore no-explicit-any
  admin: any;
  client: Anthropic;
  // Settles the agent task the run belongs to and tells the member.
  settle: (run: Run, ok: boolean, answer: string) => Promise<void>;
}

/** Credits for a cost in cents. */
export const creditsForCents = (cents: number) => creditsForCost(cents / 100);
/** The cost in cents that this many credits pay for, never above the limit. */
export function budgetFor(credits: number): number {
  let cents = MAX_CENTS;
  while (cents > 0 && creditsForCents(cents) > credits) cents--;
  return cents;
}

const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// ── Starting ──────────────────────────────────────────────────────────

async function agentFor(d: Deps): Promise<{ agent_id: string; environment_id: string }> {
  const bytes = new TextEncoder().encode(JSON.stringify([AGENT, ENVIRONMENT]));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const version = Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
  const load = async () => {
    const { data, error } = await d.admin.from("code_agents").select("agent_id, environment_id")
      .eq("version", version).maybeSingle();
    if (error) throw error;
    return data;
  };
  const known = await load();
  if (known) return known;
  const environment = await d.client.beta.environments.create(ENVIRONMENT);
  const agent = await d.client.beta.agents.create(AGENT);
  const made = { agent_id: agent.id, environment_id: environment.id };
  const { error } = await d.admin.from("code_agents").insert({ version, ...made });
  // Someone else made it at the same moment: use theirs from now on.
  if (error) return (await load()) ?? made;
  return made;
}

/** Starts a run. Returns its id, or what to tell the member. */
export async function startCode(
  d: Deps,
  a: { taskId: string; userId: string; goal: string; isAdmin: boolean },
): Promise<{ id: string } | { error: string }> {
  // Members can use it once it is open to them; until then only admins.
  if (!a.isAdmin) return { error: "Coding tasks aren't open to members yet. Nothing was started." };

  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const { count, error: countError } = await d.admin.from("code_runs")
    .select("id", { count: "exact", head: true }).eq("user_id", a.userId).gt("created_at", since);
  if (countError) {
    console.error("code run count failed", countError);
    return { error: "The coding task couldn't be started just now. Nothing was charged." };
  }
  const limit = a.isAdmin ? DAILY_RUNS_ADMIN : DAILY_RUNS;
  if ((count ?? 0) >= limit) {
    return { error: `You've reached today's limit of ${limit} coding tasks. Nothing was started.` };
  }

  let cents = MAX_CENTS;
  if (!a.isAdmin) {
    const { data, error } = await d.admin.rpc("ai_credits_sync", { _user_id: a.userId });
    if (error) {
      console.error("code credit check failed", error);
      return { error: "Your credits couldn't be checked just now. Nothing was started." };
    }
    const balance = Math.max(0, Math.floor(Number(data)));
    if (balance < MIN_CREDITS) {
      return {
        error:
          `A coding task needs at least ${MIN_CREDITS} credits, and you have ${balance}. Buy more credits and ask me again. Nothing was started.`,
      };
    }
    cents = budgetFor(balance);
  }
  const reserved = a.isAdmin ? 0 : creditsForCents(cents);

  const { data: made, error } = await d.admin.from("code_runs").insert({
    task_id: a.taskId,
    user_id: a.userId,
    goal: a.goal,
    budget_cents: cents,
  }).select("*").single();
  if (error || !made) {
    if (error?.code === "23505") {
      return { error: "I'm already working on another coding task of yours. Wait for it to finish or stop it, then ask me again." };
    }
    console.error("code run insert failed", error);
    return { error: "The coding task couldn't be started just now. Nothing was charged." };
  }
  const fail = async (answer: string) => {
    await d.admin.from("code_runs").update({
      status: "error",
      answer,
      finished_at: new Date().toISOString(),
    }).eq("id", made.id).eq("status", "running");
    return { error: answer };
  };

  // The most it can cost is taken now, and what is left over goes back at
  // the end, so a run can never cost more than the member has.
  if (reserved > 0) {
    const { data, error: ce } = await d.admin.rpc("ai_credits_consume", {
      _user_id: a.userId,
      _amount: reserved,
      _reason: `code:${made.id}`,
    });
    if (ce || Number(data) < 0) {
      if (ce) console.error("code credit charge failed", ce);
      return await fail("Your credits couldn't be reserved, so nothing was started or charged.");
    }
  }
  const back = async () => {
    if (reserved > 0) await giveBack(d, made, reserved);
  };
  // Without this record a lost run could not be paid back.
  const { error: re } = await d.admin.from("code_runs").update({ reserved }).eq("id", made.id);
  if (re) {
    await back();
    return await fail("The coding task couldn't be started just now. Nothing was charged.");
  }

  try {
    const ids = await agentFor(d);
    const session = await d.client.beta.sessions.create({
      agent: ids.agent_id,
      environment_id: ids.environment_id,
      title: clip(a.goal, 80),
      metadata: { code_run_id: made.id },
      budget: {
        type: "limit",
        max_list_cost: { amount: String(cents), currency: "USD" },
      },
      initial_events: [{ type: "user.message", content: [{ type: "text", text: a.goal }] }],
    });
    const { data: kept } = await d.admin.from("code_runs").update({ session_id: session.id })
      .eq("id", made.id).eq("status", "running").select("id");
    if (!kept?.length) {
      await interrupt(d, session.id);
      throw new Error("the session could not be saved");
    }
    return { id: made.id };
  } catch (e) {
    console.error("code session failed", made.id, String(e));
    await back();
    const status = (e as { status?: number })?.status;
    return await fail(
      status === 401 || status === 403 || (status === 400 && /credit balance/i.test(String(e)))
        ? "The coding service refused the platform's key or has no balance left, so nothing was started or charged. The platform's team needs to check it."
        : "The coding service couldn't be reached, so nothing was started or charged. Please try again in a few minutes.",
    );
  }
}

const interrupt = (d: Deps, sessionId: string | null) =>
  sessionId
    ? d.client.beta.sessions.events.send(sessionId, { events: [{ type: "user.interrupt" }] })
      .catch((e) => console.error("code interrupt failed", String(e)))
    : Promise.resolve();

async function giveBack(d: Deps, run: { id: string; user_id: string }, amount: number) {
  const { error } = await d.admin.rpc("ai_credits_grant", {
    _user_id: run.user_id,
    _amount: amount,
    _reason: "code:refund",
    _ref: `code:refund:${run.id}`,
  });
  if (error) console.error("code refund failed", run.id, amount, error);
}

// ── Ending ────────────────────────────────────────────────────────────

// Only one caller can move a run out of "running", so the member is told
// once and paid back once.
async function endRun(
  d: Deps,
  run: Run,
  status: "done" | "error" | "stopped",
  answer: string,
  ours = false, // it failed on our side: nothing is charged
): Promise<void> {
  const credits = run.reserved && !ours ? Math.min(run.reserved, creditsForCents(run.cost_cents)) : 0;
  const { data } = await d.admin.from("code_runs").update({
    status,
    answer,
    credits,
    cost_cents: run.cost_cents,
    journal: run.journal,
    files: run.files,
    lease_until: null,
    finished_at: new Date().toISOString(),
  }).eq("id", run.id).eq("status", "running").select("*");
  const ended = data?.[0] as Run | undefined;
  if (!ended) return;
  if (ended.reserved > credits) await giveBack(d, ended, ended.reserved - credits);
  await d.settle(ended, status === "done", answer);
}

// ── Reading how it is doing ───────────────────────────────────────────

type SessionEvent = Anthropic.Beta.Sessions.BetaManagedAgentsSessionEvent;

function line(e: SessionEvent): string {
  if (e.type === "agent.message") {
    return clip(e.content.map((b) => (b.type === "text" ? b.text : "")).join(" "), 400);
  }
  if (e.type !== "agent.tool_use") return "";
  const input = e.input as Record<string, unknown>;
  const file = clip(input.file_path ?? input.path, 160).replace(/^\/(workspace|mnt\/session\/outputs)\//, "");
  if (e.name === "bash") return input.command ? `Ran: ${clip(input.command, 160)}` : "";
  if (e.name === "write") return `Wrote ${file || "a file"}`;
  if (e.name === "edit") return `Changed ${file || "a file"}`;
  if (e.name === "read") return `Read ${file || "a file"}`;
  return "Looked through the files";
}

async function refreshCost(d: Deps, run: Run): Promise<Anthropic.Beta.BetaManagedAgentsSession> {
  const session = await d.client.beta.sessions.retrieve(run.session_id!);
  run.cost_cents = Math.max(run.cost_cents, Math.ceil(Number(session.usage?.list_cost?.amount ?? 0)));
  return session;
}

async function readFiles(d: Deps, sessionId: string): Promise<CodeFile[]> {
  const files: CodeFile[] = [];
  for await (const f of d.client.beta.files.list({ scope_id: sessionId, betas: BETAS })) {
    if (f.downloadable) files.push({ id: f.id, name: f.filename, size: f.size_bytes });
    if (files.length >= 50) break;
  }
  return files;
}

/** Brings one run up to date, and ends it when its session has ended. */
export async function syncRun(d: Deps, runId: string): Promise<void> {
  const now = Date.now();
  const { data } = await d.admin.from("code_runs").update({
    lease_until: new Date(now + LEASE_MS).toISOString(),
  }).eq("id", runId).eq("status", "running")
    .or(`lease_until.is.null,lease_until.lt.${new Date(now).toISOString()}`)
    .select("*");
  const run = data?.[0] as Run | undefined;
  if (!run) return;
  const age = now - Date.parse(run.created_at);

  if (!run.session_id) {
    // Its worker died before the session was saved.
    if (age > 3 * 60_000) {
      await endRun(d, run, "error", "The coding task was interrupted before it started. You were not charged for it.", true);
    }
    return;
  }
  try {
    const session = await refreshCost(d, run);
    const events: SessionEvent[] = [];
    for await (
      const e of d.client.beta.sessions.events.list(run.session_id, {
        order: "desc",
        limit: 100,
        types: ["agent.message", "agent.tool_use", "session.status_idle"],
      })
    ) {
      events.push(e);
      if (events.length >= 100) break;
    }
    events.reverse();
    run.journal = events
      .map((e) => ({ at: ("processed_at" in e && e.processed_at) || "", text: line(e) }))
      .filter((j) => j.text);

    const said = events.findLast((e) => e.type === "agent.message");
    const last = said?.type === "agent.message"
      ? said.content.map((b) => (b.type === "text" ? b.text : "")).join("\n").trim().slice(0, 8000)
      : "";
    const idle = events.findLast((e) => e.type === "session.status_idle");
    const over = session.status === "terminated" || (session.status === "idle" && !!idle);

    if (session.status === "idle" && idle?.type === "session.status_idle" && idle.stop_reason.type === "requires_action") {
      // Nobody is there to judge a step the service was unsure about.
      const asked = new Set(idle.stop_reason.event_ids);
      const pending = events.filter((e) => e.type === "agent.tool_use" && asked.has(e.id));
      if (pending.length) {
        await d.client.beta.sessions.events.send(run.session_id, {
          events: pending.map((e) => ({
            type: "user.tool_confirmation" as const,
            tool_use_id: e.id,
            result: "deny" as const,
            deny_message: "Not allowed here. Find another way or leave it out and say so.",
          })),
        });
      }
    } else if (over) {
      run.files = await readFiles(d, run.session_id);
      const endedAt = idle && "processed_at" in idle ? Date.parse(idle.processed_at ?? "") : 0;
      // Give files a moment to appear; the next look finishes the run.
      if (run.files.length || !(now - endedAt < FILES_LAG_MS)) {
        const reason = idle?.type === "session.status_idle" ? idle.stop_reason.type : "";
        const kept = run.files.length ? " The files made so far are in the coding panel." : "";
        if (session.status === "idle" && reason === "end_turn") {
          return await endRun(d, run, "done", last || "The coding task is finished.");
        }
        if (reason === "budget_reached") {
          return await endRun(d, run, "error", `This task reached its spending limit, so I stopped before finishing.${kept}${last ? `\n\nWhere I was: ${last}` : ""}`);
        }
        if (reason === "refusal") {
          return await endRun(d, run, "error", `I can't do that coding task.${kept}`);
        }
        return await endRun(d, run, "error", `The coding service failed before the task was finished. You were not charged for it.${kept}`, true);
      }
    }
  } catch (e) {
    if ((e as { status?: number })?.status === 404) {
      return await endRun(d, run, "error", "The coding computer is gone, so the task ended. You were not charged for it.", true);
    }
    console.error("code sync failed", run.id, String(e));
  }
  if (age > RUN_MS) {
    await interrupt(d, run.session_id);
    run.files = await readFiles(d, run.session_id).catch(() => []);
    return await endRun(d, run, "error", "This took more than an hour, so I stopped before finishing. Any files made so far are in the coding panel.");
  }
  await d.admin.from("code_runs").update({
    journal: run.journal,
    cost_cents: run.cost_cents,
    // Several open screens share one reading every few seconds.
    lease_until: new Date(Date.now() + 2_000).toISOString(),
  }).eq("id", run.id).eq("status", "running");
}

/** Every minute: brings the runs nobody is watching up to date. */
export async function sweepCode(d: Deps): Promise<number> {
  const { data } = await d.admin.from("code_runs").select("id").eq("status", "running").limit(50);
  await Promise.all((data ?? []).map((r: { id: string }) =>
    syncRun(d, r.id).catch((e) => console.error("code sweep failed", r.id, String(e)))
  ));
  return data?.length ?? 0;
}

// ── What the member sees and does ─────────────────────────────────────

async function load(d: Deps, userId: string, taskId: string): Promise<Run | null> {
  const { data } = await d.admin.from("code_runs").select("*").eq("task_id", taskId)
    .eq("user_id", userId).maybeSingle();
  return data ?? null;
}

export async function codeView(d: Deps, userId: string, taskId: string) {
  let run = await load(d, userId, taskId);
  if (run?.status === "running") {
    await syncRun(d, run.id);
    run = await load(d, userId, taskId);
  }
  if (!run) return null;
  return {
    status: run.status,
    goal: run.goal,
    journal: run.journal,
    files: run.files,
    // While it works, what it has cost so far; null when nothing is charged.
    credits: !run.reserved ? null : run.status === "running"
      ? Math.min(run.reserved, creditsForCents(run.cost_cents))
      : run.credits,
    max_credits: run.reserved || null,
    answer: run.answer,
  };
}

export async function stopCode(d: Deps, userId: string, taskId: string): Promise<boolean> {
  const run = await load(d, userId, taskId);
  if (!run || run.status !== "running") return false;
  if (run.session_id) {
    await interrupt(d, run.session_id);
    // The step under way is still paid, so its cost is read after it stops.
    await new Promise((r) => setTimeout(r, 1500));
    await refreshCost(d, run).catch((e) => console.error("code cost failed", String(e)));
    run.files = await readFiles(d, run.session_id).catch(() => []);
  }
  await endRun(d, run, "stopped", "You stopped the coding task.");
  return true;
}

/** One file of the member's own run, or null. */
export async function codeFile(
  d: Deps,
  userId: string,
  taskId: string,
  fileId: string,
): Promise<{ name: string; body: ReadableStream<Uint8Array> | null } | null> {
  const file = (await load(d, userId, taskId))?.files.find((f) => f.id === fileId);
  if (!file) return null;
  const resp = await d.client.beta.files.download(file.id);
  return { name: file.name, body: resp.body as ReadableStream<Uint8Array> | null };
}

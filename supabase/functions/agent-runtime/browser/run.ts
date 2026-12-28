// A browser run: one approved task carried out step by step in a hosted
// browser (Browserbase).
//
// An edge function cannot stay up for a whole run, so the run lives in the
// browser_runs table and is worked on in slices. One worker at a time holds
// its lease; when a slice ends the next is asked for at once, and the
// every-minute queue picks up any that got lost. Members never read or
// write the table: they go through the browser_* modes of agent-runtime.

import { Cdp } from "./cdp.ts";
import { type Keys, nextStep, NoModel } from "./model.ts";
import { Page, type Ref, VIEW } from "./page.ts";
import {
  assess,
  describe,
  fingerprint,
  parseStep,
  siteOf,
  type Step,
} from "./policy.ts";

import { creditsFor, MIN_BALANCE } from "./price.ts";

const API = "https://api.browserbase.com/v1";
export const MAX_STEPS = 40;
export const DAILY_RUNS = 5; // per member
export const DAILY_RUNS_ADMIN = 50;
const SESSION_SECONDS = 30 * 60;
const RUN_MS = 28 * 60_000; // ends a little before the session does
const WAIT_MS = 10 * 60_000; // how long an open question keeps the browser
const SLICE_MS = 80_000; // leaves room for one slow step within 150 s
const LEASE_MS = 150_000;
const ACTIVE = ["queued", "running", "waiting"];

interface State {
  target?: string;
  sites: string[]; // where it may type and sign in
  dirty: boolean; // filled something in since the last OK
  signed_in: boolean;
  notes: string[];
  fails: number;
  free: boolean; // an admin's run: nothing is charged
  usd: number; // what the model has cost so far
  charged: number; // credits taken so far
  // A step the member said yes to, waiting to be carried out once.
  approved?: { step: Step; print: string };
}
export interface Waiting {
  kind: "confirm" | "question" | "hand_over";
  text: string;
  details?: { label: string; value: string }[];
  why?: string;
  step?: Step;
  print?: string;
  site?: string;
  since: string;
}
export interface Run {
  id: string;
  task_id: string;
  user_id: string;
  goal: string;
  start_url: string;
  credential_label: string | null;
  status: string;
  waiting: Waiting | null;
  journal: { at: string; text: string }[];
  state: State;
  steps: number;
  session_id: string | null;
  lease: string | null;
  answer: string | null;
  created_at: string;
}
export interface Login {
  username: string;
  secret: string;
  site_url: string | null;
}
export interface Deps {
  admin: any;
  browserKey: string;
  keys: Keys;
  loadLogin: (userId: string, label: string) => Promise<Login | { error: string }>;
  // Settles the agent task the run belongs to and tells the member.
  settle: (run: Run, ok: boolean, answer: string) => Promise<void>;
  // Asks for the next slice in a new worker.
  kick: (runId: string) => Promise<void>;
}

class BrowserError extends Error {
  constructor(public status: number, body: string) {
    super(`browser service HTTP ${status}: ${body.slice(0, 200)}`);
  }
}
async function api(key: string, method: string, path: string, body?: unknown): Promise<any> {
  const resp = await fetch(API + path, {
    method,
    headers: { "X-BB-API-Key": key, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await resp.text();
  if (!resp.ok) throw new BrowserError(resp.status, raw);
  return raw ? JSON.parse(raw) : {};
}

const release = (d: Deps, sessionId: string | null) =>
  sessionId
    ? api(d.browserKey, "POST", `/sessions/${sessionId}`, { status: "REQUEST_RELEASE" })
      .catch((e) => console.error("browser release failed", String(e)))
    : Promise.resolve();

const entry = (text: string) => ({ at: new Date().toISOString(), text: text.slice(0, 600) });
const clip = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

// ── Starting ──────────────────────────────────────────────────────────

export async function startRun(
  d: Deps,
  a: {
    taskId: string;
    userId: string;
    goal: string;
    url: string;
    label: string;
    isAdmin: boolean;
  },
): Promise<{ id: string } | { error: string }> {
  if (a.label) {
    const login = await d.loadLogin(a.userId, a.label);
    if ("error" in login) return login;
  }
  if (!a.isAdmin) {
    const { data: balance, error } = await d.admin.rpc("ai_credits_sync", { _user_id: a.userId });
    if (error) {
      console.error("browser credit check failed", error);
      return { error: "Your credits couldn't be checked just now. Nothing was opened." };
    }
    if (Number(balance) < MIN_BALANCE) {
      return {
        error: `A browser task needs at least ${MIN_BALANCE} credits, and you have ${Math.max(0, Math.floor(Number(balance)))}. Buy more credits and ask me again. Nothing was opened.`,
      };
    }
  }
  const { data, error } = await d.admin.rpc("browser_run_claim", {
    _user_id: a.userId,
    _task_id: a.taskId,
    _goal: a.goal,
    _start_url: a.url,
    _credential_label: a.label || null,
    _state: { sites: [siteOf(a.url)], dirty: false, signed_in: false, notes: [], fails: 0, free: a.isAdmin, usd: 0, charged: 0 },
    _daily_limit: a.isAdmin ? DAILY_RUNS_ADMIN : DAILY_RUNS,
  });
  if (error || !data) {
    console.error("browser run claim failed", error);
    return { error: "The browser couldn't be started just now. Nothing was opened." };
  }
  if (!data.ok) {
    return {
      error: data.reason === "active"
        ? "The browser is already working on another task of yours. Wait for it to finish or stop it, then ask me again."
        : `You've reached today's limit of ${
          a.isAdmin ? DAILY_RUNS_ADMIN : DAILY_RUNS
        } browser tasks. Nothing was opened.`,
    };
  }
  return { id: data.id };
}

// ── Ending ────────────────────────────────────────────────────────────

// Only one caller can move a run out of its active states, so the member
// is told once and the task is settled once.
export async function endRun(
  d: Deps,
  runId: string,
  status: "done" | "error" | "stopped",
  answer: string,
  lease?: string,
  refund = false, // the run failed on our side
): Promise<boolean> {
  let q = d.admin.from("browser_runs").update({
    status,
    answer,
    waiting: null,
    lease: null,
    lease_until: null,
    finished_at: new Date().toISOString(),
  }).eq("id", runId).in("status", ACTIVE);
  if (lease) q = q.eq("lease", lease);
  const { data } = await q.select("*");
  const run = data?.[0] as Run | undefined;
  if (!run) return false;
  await release(d, run.session_id);
  if (refund && run.state.charged > 0) {
    const { error } = await d.admin.rpc("ai_credits_grant", {
      _user_id: run.user_id,
      _amount: run.state.charged,
      _reason: "browser:refund",
      _ref: `browser:refund:${run.id}`,
    });
    if (error) console.error("browser refund failed", run.id, error);
  }
  await d.settle(run, status === "done", answer);
  return true;
}

// ── One slice of work ─────────────────────────────────────────────────

export async function workRun(d: Deps, runId: string): Promise<void> {
  const lease = crypto.randomUUID();
  const now = new Date();
  const { data: claimed } = await d.admin.from("browser_runs").update({
    status: "running",
    lease,
    lease_until: new Date(now.getTime() + LEASE_MS).toISOString(),
  }).eq("id", runId).in("status", ["queued", "running"])
    .or(`lease_until.is.null,lease_until.lt.${now.toISOString()}`)
    .select("*");
  const run = claimed?.[0] as Run | undefined;
  if (!run) return;

  // Saves progress. False once the member stopped the run or took over,
  // or another worker has it: then this one must not touch the page again.
  const save = async (patch: Record<string, unknown> = {}): Promise<boolean> => {
    const { data } = await d.admin.from("browser_runs").update({
      journal: run.journal.slice(-120),
      state: run.state,
      steps: run.steps,
      lease_until: new Date(Date.now() + LEASE_MS).toISOString(),
      ...patch,
    }).eq("id", run.id).eq("lease", lease).eq("status", "running").select("id");
    return !!data?.length;
  };
  const say = (text: string) => run.journal.push(entry(text));
  const pause = (w: Omit<Waiting, "since">) =>
    save({
      status: "waiting",
      waiting: { ...w, since: new Date().toISOString() },
      lease: null,
      lease_until: null,
    });
  const end = (status: "done" | "error", answer: string, refund = false) =>
    endRun(d, run.id, status, answer, lease, refund);

  // Takes the credits owed since the last step. False when the member has
  // run out.
  const charge = async (usd: number): Promise<boolean> => {
    const { state } = run;
    state.usd = (state.usd || 0) + usd;
    if (state.free) return true;
    const due = creditsFor(state.usd, Date.now() - Date.parse(run.created_at)) - (state.charged || 0);
    if (due <= 0) return true;
    const { data, error } = await d.admin.rpc("ai_credits_consume", {
      _user_id: run.user_id,
      _amount: due,
      _reason: `browser:${run.id}`,
    });
    if (error) throw new Error(`credit charge failed: ${error.message}`);
    if (Number(data) < 0) return false;
    state.charged = (state.charged || 0) + due;
    return true;
  };

  let cdp: Cdp | null = null;
  let again = false;
  try {
    const opened = await openSession(d, run, save);
    if ("error" in opened) return void (await end("error", opened.error, true));
    cdp = await Cdp.open(opened.connectUrl);
    const page = await Page.attach(cdp, run.state.target);
    run.state.target = page.targetId;
    if (!run.journal.length) {
      const wrong = await page.goto(run.start_url);
      say(wrong ? `Could not open ${run.start_url} (${wrong}).` : `Opened ${siteOf(run.start_url)}.`);
      if (!(await save())) return;
    }
    const stopAt = Date.now() + SLICE_MS;
    while (Date.now() < stopAt) {
      const go = await step(page);
      if (!go) return;
    }
    again = await save({ status: "queued", lease: null, lease_until: null });
  } catch (e) {
    console.error("browser slice failed", run.id, e);
    run.state.fails++;
    if (run.state.fails >= 4) {
      await end(
        "error",
        `${
          e instanceof NoModel
            ? "The AI service is overloaded right now, so I stopped."
            : "The browser kept failing, so I stopped."
        } Some of the task may already be done: the steps I took are listed in the browser panel. You were not charged for it.`,
        true,
      );
    } else {
      again = await save({ status: "queued", lease: null, lease_until: null });
    }
  } finally {
    cdp?.close();
  }
  if (again) await d.kick(run.id);

  // One look, one decision, one action. False when this worker is finished.
  async function step(page: Page): Promise<boolean> {
    const { state } = run!;
    await page.settle();
    const approved = state.approved;
    if (approved) {
      // Forgotten before it runs, so it can never run twice.
      delete state.approved;
      if (!(await save())) return false;
      const look = await page.look();
      const ref = await refind(page, look.lines, approved.step, approved.print, look.url);
      if (ref) {
        state.dirty = false;
        return await act(page, approved.step, ref);
      }
      say("The page changed after you said yes, so I did not do that step.");
      return await save();
    }
    if (run!.steps >= MAX_STEPS) {
      const found = state.notes.length ? ` What I had noted so far:\n${state.notes.join("\n")}` : "";
      await end("error", `This took more than ${MAX_STEPS} steps, so I stopped before finishing.${found}`);
      return false;
    }

    const look = await page.look();
    const { raw, usd } = await nextStep(d.keys, {
      goal: run!.goal,
      login: run!.credential_label ?? "",
      signedIn: state.signed_in,
      journal: run!.journal,
      notes: state.notes,
      look,
      shot: await page.shot(),
      stepsLeft: MAX_STEPS - run!.steps,
      today: new Date().toISOString().slice(0, 10),
    });
    run!.steps++;
    state.fails = 0;
    const s = parseStep(raw);
    const paid = await charge(usd);
    // Out of credits on the very last step: the answer is still theirs.
    if (!paid && !("action" in s && s.action === "done")) {
      const found = state.notes.length ? ` What I had noted so far:\n${state.notes.join("\n")}` : "";
      await end("error", `You ran out of credits, so I stopped before finishing. Buy more credits and ask me again.${found}`);
      return false;
    }
    if ("error" in s) {
      say(`That step was not possible: ${s.error}.`);
      return await save();
    }
    if (s.remember) state.notes = [...state.notes, s.remember].slice(-20);
    // Saving also tells whether the member stopped or took over meanwhile.
    if (!(await save())) return false;

    if (s.action === "done") {
      await end("done", s.text!.trim());
      return false;
    }
    if (s.action === "give_up") {
      await end("error", s.text!.trim());
      return false;
    }
    if (s.action === "ask_user") {
      await pause({ kind: "question", text: s.text!.trim() });
      return false;
    }
    if (s.action === "hand_over") {
      await pause({ kind: "hand_over", text: s.text?.trim() || s.note });
      return false;
    }

    // The page as it is now, not as it was when the model looked.
    const url = await page.url();
    const ref: Ref = s.element !== undefined
      ? { element: s.element }
      : s.x !== undefined && s.y !== undefined
      ? { x: s.x, y: s.y }
      : { focus: true };
    const aimed = ["click", "type", "select", "key"].includes(s.action);
    const target = aimed ? await page.info(ref) : null;
    const verdict = assess(s, target, state.dirty);
    if (verdict.kind === "refuse") {
      say(`That step was not possible: ${verdict.why}.`);
      return await save();
    }
    if (verdict.kind === "hand_over") {
      say(verdict.why);
      await pause({ kind: "hand_over", text: verdict.why });
      return false;
    }

    // Leaving the sites the member agreed to. Reading elsewhere is fine;
    // giving another site data is not, and a signed-in run stays put.
    let to = siteOf(url);
    if (s.action === "navigate") {
      const wrong = badAddress(s.url!);
      if (wrong) {
        say(`I can't open that address: ${wrong}.`);
        return await save();
      }
      to = siteOf(s.url!);
    }
    const gives = ["type", "select", "sign_in"].includes(s.action);
    const moves = state.signed_in && (aimed || s.action === "navigate");
    if ((gives || moves) && to && !state.sites.includes(to)) {
      await pause({
        kind: "confirm",
        text: s.action === "navigate"
          ? `Go on to ${to} (${clip(s.url!, 300)})`
          : `Continue on ${to}, a different site from the one you approved`,
        why: s.note,
        site: to,
      });
      return false;
    }
    if (verdict.kind === "confirm") {
      await pause({
        kind: "confirm",
        text: describe(s, target, url),
        details: target?.fields,
        why: [verdict.why, s.note].filter(Boolean).join(" "),
        step: s,
        print: fingerprint(target, url),
      });
      return false;
    }
    if (s.action === "sign_in") return await signIn(page, url);
    return await act(page, s, ref);
  }

  async function act(page: Page, s: Step, ref: Ref): Promise<boolean> {
    const { state } = run!;
    const before = await page.open();
    page.dialog = "";
    let wrong = "";
    if (s.action === "click") wrong = await page.click(ref);
    else if (s.action === "type") {
      wrong = await page.type(ref, s.text!);
      if (!wrong && s.submit) await page.key("Enter");
      else if (!wrong) state.dirty = true;
    } else if (s.action === "select") {
      wrong = await page.choose(ref, s.text!);
      if (!wrong) state.dirty = true;
    } else if (s.action === "key") await page.key(s.text!);
    else if (s.action === "scroll") await page.scroll(s.direction === "up", ref);
    else if (s.action === "navigate") {
      wrong = await page.goto(s.url!);
      state.dirty = false;
    } else if (s.action === "back") {
      wrong = (await page.back()) ? "" : "there is no earlier page";
      state.dirty = false;
    } else if (s.action === "wait") await new Promise((r) => setTimeout(r, 3000));
    if (s.action === "click" || s.action === "key" || s.submit) {
      await new Promise((r) => setTimeout(r, 700));
      if (await page.follow(before)) {
        state.target = page.targetId;
        state.dirty = false;
      }
    }
    const typed = s.action === "type" || s.action === "select" ? ` (“${clip(s.text!, 120)}”)` : "";
    say(
      `${s.note || s.action}${typed}${wrong ? ` — it did not work: ${wrong}` : ""}${
        page.dialog ? ` The site said: “${page.dialog}”.` : ""
      }`,
    );
    return await save();
  }

  // Types the saved login. It never reaches the model, the journal or a log.
  async function signIn(page: Page, url: string): Promise<boolean> {
    const label = run!.credential_label;
    if (!label) {
      await pause({ kind: "hand_over", text: "This site asks you to sign in. Please sign in, then give me back the browser." });
      return false;
    }
    const login = await d.loadLogin(run!.user_id, label);
    if ("error" in login) {
      await end("error", login.error);
      return false;
    }
    const own = [siteOf(run!.start_url), siteOf(login.site_url ?? "")].filter(Boolean);
    if (!url.startsWith("https://") || !own.includes(siteOf(url))) {
      await pause({
        kind: "hand_over",
        text: `Your saved login "${label}" is for ${own[0]}, but this sign-in page is on ${siteOf(url)}. If you trust it, please sign in yourself and give me back the browser.`,
      });
      return false;
    }
    const boxes = await page.login();
    if (boxes.user === null && boxes.pass === null) {
      say(boxes.many ? "This is not a sign-in form: it has several password boxes." : "I found no sign-in boxes here.");
      return await save();
    }
    let wrong = "";
    if (boxes.user !== null) wrong = await page.type({ element: boxes.user }, login.username);
    if (!wrong && boxes.pass !== null) {
      wrong = await page.type({ element: boxes.pass }, login.secret);
      if (!wrong) run!.state.signed_in = true;
    }
    if (!wrong) await page.key("Enter");
    say(wrong ? `I could not fill in the sign-in form: ${wrong}.` : `Filled in your saved login "${label}".`);
    return await save();
  }
}

// The approved control again, or null if it is not exactly the same now.
async function refind(
  page: Page,
  lines: string[],
  s: Step,
  print: string,
  url: string,
): Promise<Ref | null> {
  if (s.x !== undefined && s.element === undefined) {
    const ref = { x: s.x, y: s.y };
    return fingerprint(await page.info(ref), url) === print ? ref : null;
  }
  if (s.element === undefined) {
    return fingerprint(await page.info({ focus: true }), url) === print ? { focus: true } : null;
  }
  const found: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (fingerprint(await page.info({ element: i }), url) === print) found.push(i);
  }
  // Several look alike (say, a "Delete" on every row): only the same number
  // is certain to be the one the member saw.
  if (found.includes(s.element)) return { element: s.element };
  return found.length === 1 ? { element: found[0] } : null;
}

export function badAddress(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "it is not a valid address";
  }
  if (!/^https?:$/.test(u.protocol)) return "only web pages can be opened";
  if (!u.hostname.includes(".") || /^[\d.]+$/.test(u.hostname) || u.hostname.startsWith("[") || /\.(local|internal)$/.test(u.hostname)) {
    return "it is a private address";
  }
  return "";
}

async function openSession(
  d: Deps,
  run: Run,
  save: (p: Record<string, unknown>) => Promise<boolean>,
): Promise<{ connectUrl: string } | { error: string }> {
  if (run.session_id) {
    const s = await api(d.browserKey, "GET", `/sessions/${run.session_id}`);
    return s.status === "RUNNING" && s.connectUrl
      ? s
      : { error: "The browser session ended before I finished. Some of the task may already be done: the steps I took are listed in the browser panel." };
  }
  let s: any;
  try {
    s = await api(d.browserKey, "POST", "/sessions", {
      keepAlive: true,
      timeout: SESSION_SECONDS,
      // Recordings would keep what members type, so none are made.
      browserSettings: { viewport: VIEW, recordSession: false, logSession: false },
    });
  } catch (e) {
    if (!(e instanceof BrowserError) || e.status >= 500) throw e;
    console.error("browser session refused", e.message);
    return {
      error: e.status === 429
        ? "All browsers are busy right now. Nothing was opened; please try again in a few minutes."
        : "The browser service refused to open a browser, so nothing was done. The platform's team needs to check its Browserbase key and plan.",
    };
  }
  run.session_id = s.id;
  if (!(await save({ session_id: s.id }))) {
    await release(d, s.id);
    return { error: "The browser task was stopped." };
  }
  return s;
}

// ── What the member sees and does ─────────────────────────────────────

const mine = (d: Deps, userId: string, patch: Record<string, unknown>, run: Run, from: string[]) =>
  d.admin.from("browser_runs").update(patch).eq("id", run.id).eq("user_id", userId)
    .in("status", from).select("id");

export async function memberView(d: Deps, userId: string, taskId: string): Promise<any | null> {
  const run = await load(d, userId, taskId);
  if (!run) return null;
  let live: string | null = null;
  if (ACTIVE.includes(run.status) && run.session_id) {
    try {
      const v = await api(d.browserKey, "GET", `/sessions/${run.session_id}/debug`);
      const page = (v.pages ?? []).find((p: any) => p.id === run.state.target) ?? v.pages?.at(-1);
      live = page?.debuggerFullscreenUrl ?? v.debuggerFullscreenUrl ?? null;
    } catch (e) {
      console.error("browser live view failed", String(e));
    }
  }
  const w = run.waiting;
  return {
    status: run.status,
    goal: run.goal,
    steps: run.steps,
    max_steps: MAX_STEPS,
    credits: run.state.free ? null : run.state.charged || 0,
    journal: run.journal,
    waiting: w && { kind: w.kind, text: w.text, details: w.details ?? [], why: w.why ?? "", id: w.since },
    answer: run.answer,
    live_url: live,
  };
}

async function load(d: Deps, userId: string, taskId: string): Promise<Run | null> {
  const { data } = await d.admin.from("browser_runs").select("*").eq("task_id", taskId)
    .eq("user_id", userId).maybeSingle();
  return data ?? null;
}

// decision: stop, take_over, give_back, yes, no or answer. waitingId ties
// yes, no and answer to the question that was on the member's screen.
export async function memberAct(
  d: Deps,
  userId: string,
  taskId: string,
  decision: string,
  text: string,
  waitingId: string,
): Promise<boolean> {
  const run = await load(d, userId, taskId);
  if (!run || !ACTIVE.includes(run.status)) return false;
  if (decision === "stop") {
    return await endRun(
      d,
      run.id,
      "stopped",
      "You stopped the browser. Steps I had already taken are not undone.",
    );
  }
  if (decision === "take_over") {
    const { data } = await mine(d, userId, {
      status: "waiting",
      waiting: { kind: "hand_over", text: "You have the browser.", since: new Date().toISOString() },
      lease: null,
      lease_until: null,
    }, run, ["queued", "running", "waiting"]);
    return !!data?.length;
  }
  const w = run.waiting;
  if (run.status !== "waiting" || !w) return false;
  const state = { ...run.state };
  let said = "";
  if (decision === "give_back" && w.kind === "hand_over") {
    said = "The member used the browser and gave it back.";
    // Whatever is filled in now may be theirs, and they may have signed in.
    state.dirty = true;
    state.signed_in = true;
  } else if (w.since !== waitingId) {
    return false;
  } else if (w.kind === "confirm" && decision === "yes") {
    said = `The member said yes: ${w.text}.`;
    if (w.site) state.sites = [...state.sites, w.site];
    else if (w.step) state.approved = { step: w.step, print: w.print! };
  } else if (w.kind === "confirm" && decision === "no") {
    said = `The member said NO, do not do this: ${w.text}.${text ? ` They added: ${text}` : ""}`;
  } else if (w.kind === "question" && decision === "answer" && text) {
    said = `You asked: ${w.text} The member answered: ${text}`;
  } else return false;
  const { data } = await d.admin.from("browser_runs").update({
    status: "queued",
    waiting: null,
    state,
    journal: [...run.journal, entry(said)],
  }).eq("id", run.id).eq("user_id", userId).eq("status", "waiting")
    .eq("waiting->>since", w.since).select("id");
  if (!data?.length) return false;
  await d.kick(run.id);
  return true;
}

// Every minute: go on with runs whose worker was lost, and close those
// that waited too long or ran out of time.
export async function sweepRuns(d: Deps): Promise<number> {
  const { data } = await d.admin.from("browser_runs").select("*").in("status", ACTIVE).limit(50);
  const now = Date.now();
  for (const run of (data ?? []) as (Run & { lease_until: string | null })[]) {
    if (now - Date.parse(run.created_at) > RUN_MS) {
      await endRun(d, run.id, "error", "The browser's time ran out before I finished. Some of the task may already be done: the steps I took are listed in the browser panel.");
    } else if (run.status === "waiting") {
      if (now - Date.parse(run.waiting?.since ?? run.created_at) > WAIT_MS) {
        await endRun(d, run.id, "stopped", `I waited 10 minutes for you and then closed the browser. What I needed: ${run.waiting?.text ?? ""}`);
      }
    } else if (!run.lease_until || Date.parse(run.lease_until) < now) {
      await d.kick(run.id);
    }
  }
  return data?.length ?? 0;
}

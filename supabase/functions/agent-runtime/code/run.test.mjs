import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetFor, codeFile, codeView, creditsForCents, MAX_CENTS, startCode, stopCode, sweepCode, syncRun } from "./run.ts";

// A tiny stand-in for the database: one row at a time is enough here.
function world({ session = {}, events = [], files = [], createFails = null } = {}) {
  const tables = { code_runs: [], code_agents: [] };
  const w = { tables, grants: [], settled: [], sent: [], created: [], agents: 0, session, events, files, balance: 1000 };
  const query = (name) => {
    let op = "select", patch, one = false, head = false;
    const tests = [];
    const q = {
      select: (_c, o) => ((head = !!o?.head), q),
      insert: (v) => ((op = "insert"), (patch = v), q),
      update: (v) => ((op = "update"), (patch = v), q),
      eq: (k, v) => (tests.push((r) => r[k] === v), q),
      gt: (k, v) => (tests.push((r) => r[k] > v), q),
      or: () => (tests.push((r) => !r.lease_until || r.lease_until < new Date().toISOString()), q),
      limit: () => q,
      single: () => ((one = true), q),
      maybeSingle: () => ((one = true), q),
      then: (ok, no) => Promise.resolve().then(run).then(ok, no),
    };
    const run = () => {
      const t = tables[name];
      if (op === "insert") {
        if (name === "code_runs" && t.some((r) => r.user_id === patch.user_id && r.status === "running")) {
          return { data: null, error: { code: "23505" } };
        }
        const row = {
          id: `run${t.length + 1}`, status: "running", reserved: 0, credits: 0, cost_cents: 0, session_id: null,
          journal: [], files: [], answer: null, created_at: new Date().toISOString(), ...patch,
        };
        t.push(row);
        return { data: one ? { ...row } : [row], error: null };
      }
      const hit = t.filter((r) => tests.every((f) => f(r)));
      if (op === "update") hit.forEach((r) => Object.assign(r, structuredClone(patch)));
      if (head) return { count: hit.length, error: null };
      const data = structuredClone(hit);
      return { data: one ? data[0] ?? null : data, error: null };
    };
    return q;
  };
  const list = (items) => ({ async *[Symbol.asyncIterator]() { yield* items; } });
  w.deps = {
    admin: {
      from: query,
      rpc: async (fn, a) => {
        if (fn === "ai_credits_sync") return { data: w.balance, error: null };
        if (fn === "ai_credits_consume") {
          if (w.balance < a._amount) return { data: -1, error: null };
          return { data: (w.balance -= a._amount), error: null };
        }
        w.grants.push(a._amount);
        w.balance += a._amount;
        return { data: null, error: null };
      },
    },
    client: {
      beta: {
        environments: { create: async () => ({ id: "env_1" }) },
        agents: { create: async () => ({ id: `agent_${++w.agents}` }) },
        sessions: {
          create: async (p) => {
            if (createFails) throw createFails;
            w.created.push(p);
            return { id: "sesn_1" };
          },
          retrieve: async () => w.session,
          events: {
            list: () => list([...w.events].reverse()),
            send: async (_id, p) => void w.sent.push(...p.events),
          },
        },
        files: { list: () => list(w.files), download: async (id) => new Response(`content of ${id}`) },
      },
    },
    settle: async (run, ok, answer) => void w.settled.push({ ok, answer, id: run.id }),
  };
  return w;
}
const start = (w, isAdmin = true, taskId = "t1") => startCode(w.deps, { taskId, userId: "u1", goal: "Build it", isAdmin });
const old = new Date(Date.now() - 60_000).toISOString();
const said = (text) => ({ type: "agent.message", id: "m", processed_at: old, content: [{ type: "text", text }] });
const idle = (type, more = {}) => ({ type: "session.status_idle", id: "i", processed_at: old, stop_reason: { type, ...more } });
const cost = (cents, status) => ({ status, usage: { list_cost: { amount: String(cents), currency: "USD" } } });
// A member's run, as it will be once members can use it.
const paid = (w) => Object.assign(w.tables.code_runs[0], { reserved: 150 });

test("credits always cover three times the cost, and a budget never passes the balance", () => {
  for (let c = 1; c <= MAX_CENTS; c++) assert.ok(creditsForCents(c) * 0.04 >= 3 * c / 100 - 1e-9);
  for (const b of [0, 1, 25, 44, 149, 150, 5000]) assert.ok(creditsForCents(budgetFor(b)) <= b);
  assert.equal(budgetFor(5000), MAX_CENTS);
});

test("only admins can start one; the session carries the spending limit", async () => {
  const w = world();
  assert.match((await start(w, false)).error, /aren't open to members/);
  assert.equal(w.created.length, 0);
  assert.deepEqual(await start(w), { id: "run1" });
  assert.equal(w.created[0].budget.max_list_cost.amount, String(MAX_CENTS));
  assert.equal(w.balance, 1000);
  assert.match((await start(w, true, "t2")).error, /already working/);
});

test("the agent is created once and used again", async () => {
  const w = world();
  await start(w);
  w.tables.code_runs[0].status = "done";
  await start(w, true, "t2");
  assert.equal(w.agents, 1);
});

test("a finished run hands over its files and pays back what is left", async () => {
  const w = world({
    session: cost(58, "idle"),
    events: [
      { type: "agent.tool_use", id: "a", processed_at: old, name: "bash", input: { command: "npm test" } },
      said("All done"),
      idle("end_turn"),
    ],
    files: [{ id: "f1", filename: "app.zip", size_bytes: 9, downloadable: true }, { id: "f2", filename: "in", downloadable: false }],
  });
  await start(w);
  paid(w);
  const v = await codeView(w.deps, "u1", "t1");
  assert.equal(v.status, "done");
  assert.equal(v.credits, 44);
  assert.deepEqual(v.files.map((f) => f.name), ["app.zip"]);
  assert.deepEqual(v.journal.map((j) => j.text), ["Ran: npm test", "All done"]);
  assert.deepEqual(w.grants, [106]);
  await codeView(w.deps, "u1", "t1");
  assert.deepEqual(w.settled, [{ ok: true, answer: "All done", id: "run1" }]);
  assert.equal(await codeView(w.deps, "someone else", "t1"), null);
  assert.equal(await codeFile(w.deps, "someone else", "t1", "f1"), null);
  assert.equal(await codeFile(w.deps, "u1", "t1", "f2"), null);
  assert.equal((await codeFile(w.deps, "u1", "t1", "f1")).name, "app.zip");
});

test("it waits a moment for files that are not listed yet", async () => {
  const now = { ...idle("end_turn"), processed_at: new Date().toISOString() };
  const w = world({ session: cost(5, "idle"), events: [said("ok"), now] });
  await start(w);
  assert.equal((await codeView(w.deps, "u1", "t1")).status, "running");
});

test("at the limit it ends early and is charged; a failure on our side is free", async () => {
  let w = world({ session: cost(203, "idle"), events: [said("half"), idle("budget_reached")] });
  await start(w);
  paid(w);
  await sweepCode(w.deps);
  assert.equal(w.tables.code_runs[0].credits, 150);
  assert.match(w.settled[0].answer, /spending limit/);
  assert.equal(w.settled[0].ok, false);
  w = world({ session: cost(30, "terminated"), events: [] });
  await start(w);
  paid(w);
  await sweepCode(w.deps);
  assert.deepEqual(w.grants, [150]);
  assert.equal(w.tables.code_runs[0].credits, 0);
});

test("a step waiting for a decision is refused, and the run goes on", async () => {
  const w = world({
    session: cost(5, "idle"),
    events: [{ type: "agent.tool_use", id: "x", processed_at: old, name: "bash", input: {} }, idle("requires_action", { event_ids: ["x"] })],
  });
  await start(w);
  await syncRun(w.deps, "run1");
  assert.equal(w.sent[0].result, "deny");
  assert.equal(w.tables.code_runs[0].status, "running");
});

test("stopping interrupts it and charges only what it used", async () => {
  const w = world({ session: cost(10, "running") });
  await start(w);
  paid(w);
  assert.equal(await stopCode(w.deps, "someone else", "t1"), false);
  assert.equal(await stopCode(w.deps, "u1", "t1"), true);
  assert.equal(w.sent[0].type, "user.interrupt");
  assert.equal(w.tables.code_runs[0].credits, 8);
  assert.deepEqual(w.grants, [142]);
  assert.equal(await stopCode(w.deps, "u1", "t1"), false);
});

test("a refused key says so and leaves nothing running", async () => {
  const w = world({ createFails: Object.assign(new Error("no"), { status: 401 }) });
  assert.match((await start(w)).error, /refused the platform's key/);
  assert.equal(w.tables.code_runs[0].status, "error");
});

test("an hour is the longest it can take", async () => {
  const w = world({ session: cost(10, "running") });
  await start(w);
  w.tables.code_runs[0].created_at = new Date(Date.now() - 61 * 60_000).toISOString();
  await sweepCode(w.deps);
  assert.equal(w.tables.code_runs[0].status, "error");
  assert.equal(w.sent[0].type, "user.interrupt");
});

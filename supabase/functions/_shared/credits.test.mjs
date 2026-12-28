import assert from "node:assert/strict";
import { test } from "node:test";
import { creditGate } from "./credit-gate.ts";
import { creditsForCents, creditsForCost, dueMonths, IMAGE_CREDITS, packCredits } from "./plan-credits.ts";

const wallet = (balance, { admin = false, member = { id: "u1" } } = {}) => {
  const w = { balance, log: [] };
  w.deps = {
    member: async () => member,
    isAdmin: async () => admin,
    consume: async (_u, n, reason) => {
      if (w.balance < n) return -1;
      w.balance -= n; w.log.push(reason); return w.balance;
    },
    refund: async (_u, n) => { w.balance += n; },
    chargedRecently: async (_u, reason) => w.log.includes(reason),
  };
  return w;
};
const req = (body = {}) => new Request("https://x.co", { method: "POST", body: JSON.stringify(body) });
const ok = async (r) => new Response(JSON.stringify(await r.json()));
const opts = { reason: "tool:x" };

test("one answer costs one credit and the handler still gets the body", async () => {
  const w = wallet(3);
  const res = await creditGate(w.deps, opts, ok)(req({ a: 1 }));
  assert.deepEqual(await res.json(), { a: 1 });
  assert.equal(w.balance, 2);
});

test("no credits: refused before any work", async () => {
  const w = wallet(0);
  let ran = false;
  const res = await creditGate(w.deps, opts, () => { ran = true; return new Response(); })(req());
  assert.equal(res.status, 402);
  assert.equal((await res.json()).code, "no_credits");
  assert.equal(ran, false);
});

test("errors, crashes and cached answers are not charged", async () => {
  const w = wallet(1);
  const run = (h) => creditGate(w.deps, opts, h)(req());
  assert.equal((await run(() => new Response("", { status: 429 }))).status, 429);
  assert.equal(w.balance, 1);
  assert.equal((await run(() => { throw new Error("x"); })).status, 500);
  assert.equal(w.balance, 1);
  assert.equal((await run(() => new Response("", { status: 402 }))).status, 503);
  assert.equal(w.balance, 1);
  await run(async (_r, c) => { await c.refund(); await c.refund(); return new Response(); });
  assert.equal(w.balance, 1);
});

test("signed-out callers are refused, admins are free, preflight is open", async () => {
  assert.equal((await creditGate(wallet(5, { member: null }).deps, opts, ok)(req())).status, 401);
  const a = wallet(5, { admin: true });
  assert.equal((await creditGate(a.deps, opts, ok)(req())).status, 200);
  assert.equal(a.balance, 5);
  assert.equal((await creditGate(wallet(0).deps, opts, ok)(new Request("https://x.co", { method: "OPTIONS" }))).status, 200);
});

test("later parts of a paid build are free, but only after it was paid", async () => {
  const w = wallet(5);
  const gate = creditGate(w.deps, { ...opts, continues: (b) => b.part > 1 }, ok);
  await gate(req({ part: 2 })); assert.equal(w.balance, 4);
  await gate(req({ part: 3 })); assert.equal(w.balance, 4);
  await gate(req({ part: 1 })); assert.equal(w.balance, 3);
});

test("plans: one grant per month, never two in a 31-day month", () => {
  const day = 86400, s = 1_700_000_000;
  assert.deepEqual(dueMonths(s, s + 31 * day, s + 30.9 * day), [0]);
  assert.deepEqual(dueMonths(s, s + 28 * day, s), [0]);
  assert.deepEqual(dueMonths(s, s + 365 * day, s + 65 * day), [0, 1, 2]);
  assert.equal(dueMonths(s, s + 365 * day, s + 364.9 * day).length, 12);
  assert.deepEqual(dueMonths(s, s + 31 * day, s - 1), []);
});

test("packs: only the buyer's own paid pack counts", () => {
  const s = { id: "cs_1", mode: "payment", payment_status: "paid", metadata: { kind: "ai_credit_pack", user_id: "u1", credits: "250" } };
  assert.equal(packCredits(s, "u1"), 250);
  assert.equal(packCredits(s, "u2"), 0);
  assert.equal(packCredits({ ...s, payment_status: "unpaid" }, "u1"), 0);
  assert.equal(packCredits({ ...s, metadata: { kind: "ai_credit_pack", credits: "250" } }, "u1"), 0);
  assert.equal(creditsForCents(1500), 250);
  for (let c = 1500; c < 60000; c += 6) assert.equal(creditsForCents(c), c / 6);
});

test("an action that costs 3 takes 3, asks for 3 and gives 3 back", async () => {
  const w = wallet(5), three = { ...opts, amount: IMAGE_CREDITS };
  await creditGate(w.deps, three, ok)(req()); assert.equal(w.balance, 2);
  assert.match((await (await creditGate(w.deps, three, ok)(req())).json()).error, /costs 3 credits/);
  w.balance = 3;
  await creditGate(w.deps, three, () => { throw new Error("x"); })(req()); assert.equal(w.balance, 3);
});

test("credits cover at least 3 times the cost", () => {
  assert.equal(creditsForCost(0), 0);
  for (const usd of [0.001, 0.0133, 0.039, 0.1, 1.234]) assert.ok(creditsForCost(usd) * 0.04 >= 3 * usd - 1e-6);
  assert.equal(creditsForCost(0.1), 8);
});

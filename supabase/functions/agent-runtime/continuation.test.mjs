// Run: node --test supabase/functions/agent-runtime/continuation.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  continuationFacts,
  continuationOf,
  continuationTask,
  MAX_CONTINUATIONS,
  planContinuation,
  takeNextSteps,
} from "./continuation.ts";

const RUN = "0b9f3c1e-1111-4222-8333-444455556666";
const row = (status, remaining, extra = {}) => ({
  status,
  task: `Action ${status}`,
  result: {
    answer: `Answer ${status}`,
    resume: { run_id: RUN, depth: 0, request: "Add Ana and email her", remaining, ...extra },
  },
});

test("next steps are split off the action's own arguments", () => {
  assert.deepEqual(takeNextSteps({ to: "a@b.co", next_steps: " Move the card " }), {
    args: { to: "a@b.co" },
    remaining: "Move the card",
  });
  assert.equal(takeNextSteps({ next_steps: "None." }).remaining, "");
  assert.equal(takeNextSteps({}).remaining, "");
});

test("the job goes on only when every proposal is settled and one was done", () => {
  assert.equal(planContinuation([row("done", "Email Ana"), row("awaiting_approval", "")]), null);
  assert.equal(planContinuation([row("done", "Email Ana"), row("running", "")]), null);
  assert.equal(planContinuation([row("error", "Email Ana")]), null);
  assert.equal(planContinuation([row("done", "")]), null);
  const plan = planContinuation([row("done", "Email Ana"), row("error", "Email Ana")]);
  assert.equal(plan.depth, 1);
  assert.equal(plan.remaining, "Email Ana");
  assert.deepEqual(plan.outcomes.map((o) => o.done), [true, false]);
});

test("one request cannot continue forever", () => {
  assert.ok(planContinuation([row("done", "More", { depth: MAX_CONTINUATIONS - 1 })]));
  assert.equal(planContinuation([row("done", "More", { depth: MAX_CONTINUATIONS })]), null);
});

test("a follow-up survives being stored and tells the agent what is done", () => {
  const plan = planContinuation([row("done", "Email Ana"), row("error", "")]);
  const read = continuationOf(JSON.parse(JSON.stringify({ continuation: plan })));
  assert.deepEqual(read, plan);
  const task = continuationTask(read);
  assert.match(task, /- DONE: Action done/);
  assert.match(task, /- NOT DONE: Action error/);
  assert.match(task, /Email Ana/);
});

test("the agent's own plan does not count as a verified fact", () => {
  const plan = planContinuation([row("done", "Email made-up@example.com")]);
  assert.doesNotMatch(continuationFacts(plan), /made-up/);
});

test("ordinary and scheduled tasks are not follow-ups", () => {
  assert.equal(continuationOf([{ role: "user", content: "hi" }]), null);
  assert.equal(continuationOf({ schedule_id: "x" }), null);
  assert.equal(continuationOf(null), null);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { creditsFor, stepUsd } from "./price.ts";

test("every run earns at least 3 times its cost, even with the cheapest credits", () => {
  for (const model of ["gemini-3.8-flash", "gemini-2.5-flash", "gpt-4.1", "some-new-model"]) {
    for (let steps = 1; steps <= 40; steps++) {
      const usd = steps * stepUsd(model, 6000, 700);
      const ms = steps * 15_000;
      const cost = usd + ms / 3_600_000 * 0.12;
      assert.ok(creditsFor(usd, ms) * 0.04 >= 3 * cost - 1e-6, `${model} ${steps}`);
    }
  }
});

test("a usual step is about one credit; nothing done costs nothing", () => {
  assert.equal(creditsFor(0, 0), 0);
  assert.equal(creditsFor(10 * stepUsd("gemini-3.8-flash", 5000, 500), 150_000), 9);
  assert.equal(stepUsd("gemini-2.5-flash", undefined, undefined), 0);
});

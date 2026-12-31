import assert from "node:assert/strict";
import { test } from "node:test";
import { BILLED_SECONDS, DEAD_AFTER_MS, isDead, isId, priceOf, readAsk, readDirector } from "./rules.ts";

test("a price earns at least three times what the video costs us", () => {
  for (const quality of ["480p", "720p"]) {
    assert.ok(priceOf(quality) * 0.04 >= 3 * BILLED_SECONDS[quality] * 0.001066);
  }
  assert.ok(priceOf("720p") > priceOf("480p"));
});

test("only complete, known requests are accepted", () => {
  assert.deepEqual(readAsk({ idea: "  a cat ", format: "square", quality: "720p" }), { idea: "a cat", format: "square", quality: "720p" });
  assert.equal(readAsk({ idea: "", format: "square", quality: "720p" }), null);
  assert.equal(readAsk({ idea: "a cat", format: "round", quality: "720p" }), null);
  assert.equal(readAsk({ idea: "a cat", format: "square", quality: "4k" }), null);
  assert.equal(readAsk({ idea: "x".repeat(5000), format: "square", quality: "480p" }).idea.length, 1000);
});

test("nothing is made unless the director clearly allows it", () => {
  const prompt = "A red fox walks through the snow at dawn.";
  assert.deepEqual(readDirector(`Sure: {"allowed": true, "prompt": "${prompt}"}`), { allowed: true, prompt });
  assert.deepEqual(readDirector('{"allowed": false, "prompt": "x"}'), { allowed: false, prompt: "" });
  for (const bad of ["", null, "no json", '{"allowed": true}', '{"allowed": "yes", "prompt": "a long enough prompt here"}', "{broken}"]) {
    assert.equal(readDirector(bad), null);
  }
});

test("a job is dead only when it never got an answer", () => {
  const now = Date.now();
  assert.equal(isDead({ status: "making", createdAt: now - DEAD_AFTER_MS - 1 }, now), true);
  assert.equal(isDead({ status: "making", createdAt: now - 60_000 }, now), false);
  assert.equal(isDead({ status: "done", createdAt: 0 }, now), false);
});

test("an id can never leave the member's folder", () => {
  assert.equal(isId(crypto.randomUUID()), true);
  assert.equal(isId("../x"), false);
  assert.equal(isId(undefined), false);
});

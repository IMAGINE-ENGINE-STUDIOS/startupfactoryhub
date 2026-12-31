import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { advance, forMember, inHistory, isLost, readOrder, TIERS } from "./jobs.ts";

const job = { id: "a", userId: "u", tier: "standard", charged: 5, status: "queued", createdAt: 0, updatedAt: 0, modelUrl: "m", imageUrl: "i", prompt: "a robot" };
const photo = (bytes, type = "png") => `data:image/${type};base64,${Buffer.alloc(bytes).toString("base64")}`;

test("an order needs words or one photo, and a known quality", () => {
  assert.deepEqual(readOrder({ prompt: "  a robot " }), { tier: "standard", prompt: "a robot" });
  assert.equal(readOrder({ imageDataUrl: photo(2000, "jpeg"), tier: "high" }).ext, "jpg");
  assert.ok(readOrder({}).error);
  assert.ok(readOrder({ prompt: "x".repeat(601) }).error);
  assert.ok(readOrder({ prompt: "a robot", tier: "toString" }).error);
  assert.ok(readOrder({ imageDataUrl: "https://example.com/a.png" }).error);
  assert.ok(readOrder({ imageDataUrl: photo(10) }).error);
  assert.ok(readOrder({ imageDataUrl: photo(13 * 1024 * 1024) }).error);
});

test("a finished job never changes again", () => {
  const failed = advance(job, { action: "fail", error: "boom", seconds: 9 }, 5);
  assert.equal(failed.status, "failed");
  assert.equal(advance(failed, { action: "complete" }, 6), null);
  const done = advance(job, { action: "complete", seconds: 80 }, 5);
  assert.equal(done.seconds, 80);
  assert.equal(advance(done, { action: "fail" }, 6), null);
  assert.equal(advance(job, { action: "progress", step: "done" }, 5), null);
});

test("a job is lost only after a long silence", () => {
  assert.equal(isLost(job, 24 * 60_000), false);
  assert.equal(isLost(job, 26 * 60_000), true);
  assert.equal(isLost({ ...job, updatedAt: 20 * 60_000 }, 26 * 60_000), false);
  assert.equal(isLost({ ...job, status: "done" }, 1e12), false);
});

test("the list keeps every model, and failures for a day", () => {
  const hour = 60 * 60_000;
  assert.equal(inHistory({ ...job, status: "done", finishedAt: 0 }, 1e12), true);
  assert.equal(inHistory(job, 1e12), true);
  assert.equal(inHistory({ ...job, status: "failed", finishedAt: 0 }, 23 * hour), true);
  assert.equal(inHistory({ ...job, status: "failed", finishedAt: 0 }, 25 * hour), false);
});

test("the member sees the drawing once it exists, and never the engine's error", () => {
  assert.equal(forMember({ ...job, status: "drawing" }).imageUrl, null);
  assert.equal(forMember({ ...job, status: "modeling" }).imageUrl, "i");
  assert.equal(forMember({ ...job, status: "modeling" }).modelUrl, null);
  assert.equal("error" in forMember({ ...job, status: "failed", error: "secret" }), false);
});

test("the engine knows the same qualities", () => {
  const engine = readFileSync(new URL("../../../modal/model3d/workflow.py", import.meta.url), "utf8");
  const names = [...engine.split("TIERS = {")[1].split("\n}")[0].matchAll(/^ {4}"(\w+)":/gm)].map((m) => m[1]);
  assert.deepEqual(names, Object.keys(TIERS));
});

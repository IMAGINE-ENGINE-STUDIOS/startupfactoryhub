import { test } from "node:test";
import assert from "node:assert/strict";
import type { FeedPost, Frame } from "./feedModel";
import { interest, rankFrames, scoreFrame, type Tastes } from "./feedRank";

const NOW = Date.parse("2026-06-15T12:00:00Z");
const who = (id: string) => ({ id, name: id, avatar: null });
let n = 0;
const frame = (lens: Frame["lens"], days: number, post: Partial<FeedPost> = {}): Frame => {
  const key = `f${++n}`;
  const time = new Date(NOW - days * 86_400_000).toISOString();
  return { key, kind: "post", lens, time, items: [], post: { id: key, user_id: "house", likes: [], likers: [], shares: 0, comments: [], ...post } as FeedPost };
};
const tastes = (over: Partial<Tastes> = {}): Tastes => ({
  me: "me", following: new Set(), connected: new Set(), topics: {}, authors: {}, seen: {}, hidden: new Set(), ...over,
});
const keys = (frames: Frame[], t: Tastes) => rankFrames(frames, t, NOW).map((r) => r.frame.key);

test("newer goes first when nothing else differs", () => {
  const old = frame("news", 5), fresh = frame("news", 1);
  assert.deepEqual(keys([old, fresh], tastes()), [fresh.key, old.key]);
});

test("a topic the member reacts to rises, and says so", () => {
  const news = frame("news", 1), funding = frame("funding", 2);
  const t = tastes({ topics: { funding: 12 } });
  assert.deepEqual(keys([news, funding], t), [funding.key, news.key]);
  assert.deepEqual(scoreFrame(funding, t, NOW).reason, { kind: "topic", topic: "funding" });
});

test("one reaction does not decide a topic", () => {
  assert.ok(interest({ funding: 1 }, "funding") < 0.3);
  assert.ok(interest({ funding: -2 }, "funding") === 0);
});

test("what someone in the circle liked rises and names them", () => {
  const a = frame("news", 1), b = frame("news", 1.5, { likes: ["ana"], likers: [who("ana")] });
  const t = tastes({ following: new Set(["ana"]) });
  assert.deepEqual(keys([a, b], t), [b.key, a.key]);
  assert.deepEqual(scoreFrame(b, t, NOW).reason, { kind: "liked", name: "ana" });
  assert.equal(scoreFrame(b, tastes(), NOW).reason, null);
});

test("seen goes down, hidden goes away, less of a topic goes down", () => {
  const a = frame("news", 1), b = frame("funding", 2);
  assert.deepEqual(keys([a, b], tastes({ seen: { [a.key]: 1 } })), [b.key, a.key]);
  assert.deepEqual(keys([a, b], tastes({ hidden: new Set([a.key]) })), [b.key]);
  assert.deepEqual(keys([a, b], tastes({ topics: { news: -2 } })), [b.key, a.key]);
});

test("the member's own new post opens the feed", () => {
  const hot = frame("news", 0.1, { likes: Array(50).fill("x") }), mine = frame("community", 0.01, { user_id: "me" });
  assert.equal(keys([hot, mine], tastes())[0], mine.key);
});

test("one topic does not take over", () => {
  const news = [1, 1.1, 1.2, 1.3].map((d) => frame("news", d));
  const other = frame("funding", 2);
  assert.ok(keys([...news, other], tastes()).indexOf(other.key) < 4);
});

test("the platform's own posts are never called a voice of the community", () => {
  assert.equal(scoreFrame(frame("community", 1, { house: true }), tastes(), NOW).reason, null);
  assert.deepEqual(scoreFrame(frame("community", 1), tastes(), NOW).reason, { kind: "voice" });
});

test("every frame is kept once", () => {
  const all = [1, 2, 3, 4, 5, 6].map((d) => frame(d % 2 ? "news" : "community", d));
  assert.deepEqual(keys(all, tastes()).sort(), all.map((f) => f.key).sort());
});

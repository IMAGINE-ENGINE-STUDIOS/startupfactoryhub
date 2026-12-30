import { test } from "node:test";
import assert from "node:assert/strict";
import { PERIODS, audience, findings, series, toCsv, type Signals } from "./analyticsData";

const now = new Date(2026, 5, 15, 13, 30).getTime();
const at = (days: number, hour = 12) => new Date(2026, 5, 15 - days, hour).getTime();
const signals = (views: { at: number; who: string | null }[], since = 0): Signals => ({
  moments: { views, followers: [], connections: [], reactions: [], messages: [], meetings: [] },
  posts: [],
  connected: new Set(["ana"]),
  talked: new Set(),
  since,
});

test("every record falls on its own day, and none is counted twice", () => {
  const got = series([{ at: at(0, 0), who: null }, { at: at(0), who: null }, { at: at(29, 0), who: null }, { at: at(30, 23), who: null }], PERIODS[1], 0, now);
  assert.equal(got.points[29], 2);
  assert.equal(got.points[0], 1);
  assert.equal(got.points.reduce((a, b) => a + b, 0), 3);
  assert.equal(got.before[29], 1);
});

test("weekly steps add up to the same total as the days", () => {
  const list = Array.from({ length: 91 }, (_, i) => ({ at: at(i), who: null }));
  const weekly = series(list, { days: 91, step: 7 }, 0, now).points;
  assert.deepEqual(weekly, Array(13).fill(7));
});

test("a person who came twice is one person, and came back only on another day", () => {
  const got = audience(signals([{ at: at(1), who: "ana" }, { at: at(1, 15), who: "ana" }, { at: at(2), who: "leo" }, { at: at(5), who: "leo" }]), 30, now);
  assert.equal(got.people, 2);
  assert.equal(got.returned, 1);
});

test("nothing is claimed without data", () => {
  assert.deepEqual(findings(signals([]), PERIODS[1], now), []);
});

test("the file has one line a day and the same total", () => {
  const lines = toCsv(signals([{ at: at(3), who: "ana" }]), 7, now, ["Day", "V", "F", "C", "R", "M", "E"]).trim().split("\n");
  assert.equal(lines.length, 8);
  assert.equal(lines.slice(1).reduce((n, l) => n + Number(l.split(",")[1]), 0), 1);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  briefMessages,
  localDate,
  localTime,
  needsAttention,
  nextRun,
  readAnswer,
  shouldPause,
  stillHolds,
  validTimezone,
} from "./brief.ts";

const NY = "America/New_York";
const task = { key: "task:1", kind: "task", title: "Send the deck" };
const contact = { key: "contact:9", kind: "contact", title: "Ana" };
const event = { key: "event:5", kind: "event", title: "Demo day", at: "2027-01-03T15:00:00Z" };
const call = { key: "booking:7", kind: "agenda", title: "Call", at: "2026-12-29T15:00:00Z" };

test("the next brief is today when the hour is still ahead, else tomorrow", () => {
  const at = (iso) => nextRun(NY, 7, 0, new Date(iso)).toISOString();
  assert.equal(at("2026-12-29T11:59:00Z"), "2026-12-29T12:00:00.000Z");
  assert.equal(at("2026-12-29T12:00:00Z"), "2026-12-30T12:00:00.000Z");
});

test("7:00 stays 7:00 when the clocks change", () => {
  // Spring forward in New York: 2027-03-14.
  assert.equal(nextRun(NY, 7, 0, new Date("2027-03-13T13:00:00Z")).toISOString(), "2027-03-14T11:00:00.000Z");
  // Fall back: 2027-11-07.
  assert.equal(nextRun(NY, 7, 0, new Date("2027-11-06T12:00:00Z")).toISOString(), "2027-11-07T12:00:00.000Z");
});

test("the day is the member's, not UTC's", () => {
  const late = new Date("2026-12-30T03:00:00Z"); // still the 29th in New York
  assert.equal(localDate(NY, late), "2026-12-29");
  assert.equal(localTime(NY, late, 2, 0, 0).toISOString(), "2026-12-31T05:00:00.000Z");
});

test("an unknown timezone is refused", () => {
  assert.equal(validTimezone("Mars/Base"), null);
  assert.equal(validTimezone(""), null);
  assert.equal(validTimezone(NY), NY);
});

test("suggestions alone never spend a credit", () => {
  assert.equal(needsAttention([event]), false);
  assert.equal(needsAttention([event, task]), true);
});

test("the model can only point at facts it was given", () => {
  const got = readAnswer(
    '```json\n{"summary":"Busy day. See https://bad.example/x now","first":[' +
      '{"id":"i2","why":"Ana waits"},{"id":"i9","why":"made up"},{"id":"i2","why":"again"},{"id":"i1","why":""}]}\n```',
    [task, contact],
  );
  assert.deepEqual(got, {
    summary: "Busy day. See now",
    first: [{ key: "contact:9", why: "Ana waits" }],
  });
});

test("an answer that cannot be used is no answer", () => {
  for (const bad of ["", "Sure!", "{oops}", '{"summary":"x","first":[]}', '{"first":[{"id":"i1","why":"y"}]}']) {
    assert.equal(readAnswer(bad, [task]), null);
  }
});

test("the facts reach the model in the member's time and language", () => {
  const [system, user] = briefMessages([call], "", "es", NY, new Date("2026-12-29T12:00:00Z"));
  assert.match(system.content, /Write in Spanish/);
  assert.match(user.content, /i1 \| on the calendar \| Tue, Dec 29, 10:00\sAM \| Call/);
});

test("an unchanged day reuses yesterday's brief", () => {
  const last = { summary: "s", first: [{ key: "task:1", why: "w" }], items: [task, contact, event] };
  assert.equal(stillHolds(last, [contact, task]), true);
  assert.equal(stillHolds(last, [task]), false);
  assert.equal(stillHolds(last, [task, contact, call]), false);
  assert.equal(stillHolds({ ...last, summary: "", first: [] }, [task, contact]), false);
  assert.equal(stillHolds(null, [task]), false);
});

test("three briefs nobody opened stop the next one", () => {
  const b = (opened_at, note) => ({ opened_at, content: { note } });
  const no = b(null);
  assert.equal(shouldPause([no, no]), false);
  assert.equal(shouldPause([no, no, no]), true);
  assert.equal(shouldPause([no, b("2026-12-28"), no, no]), false);
  assert.equal(shouldPause([b(null, "quiet"), no, no]), false);
  assert.equal(shouldPause([no, b(null, "quiet"), no, no]), true);
});

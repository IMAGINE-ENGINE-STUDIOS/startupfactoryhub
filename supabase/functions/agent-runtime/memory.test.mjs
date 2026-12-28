// Run: node --test supabase/functions/agent-runtime/memory.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findNote,
  looksSecret,
  MAX_CONTENT,
  MAX_NOTES,
  mayChangeMemory,
  memoryBlock,
  runMemoryTool,
} from "./memory.ts";

const id = (n) => `${String(n).padStart(8, "0")}-1111-4222-8333-444455556666`;

// Just enough of the database client, over an array of rows.
function fakeDb(rows) {
  const query = (op, value) => {
    const where = [];
    const match = (r) => where.every(([k, v]) => r[k] === v);
    const run = () => {
      if (op === "insert") {
        const row = { id: id(rows.length + 500), ...value };
        rows.push(row);
        return [row];
      }
      const hit = rows.filter(match);
      if (op === "update") hit.forEach((r) => Object.assign(r, value));
      if (op === "delete") hit.forEach((r) => rows.splice(rows.indexOf(r), 1));
      return hit;
    };
    const q = {
      select: () => q,
      eq: (k, v) => (where.push([k, v]), q),
      order: () => q,
      limit: () => q,
      then: (ok) => ok({ data: run(), error: null }),
    };
    return q;
  };
  return {
    from: () => ({
      select: () => query("select"),
      insert: (v) => query("insert", v),
      update: (v) => query("update", v),
      delete: () => query("delete"),
    }),
  };
}
const note = (n, user = "me") => ({
  id: id(n), user_id: user, title: `T${n}`, content: `Fact ${n}`, category: "general",
});
const save = (rows, args, ok = true) => runMemoryTool(fakeDb(rows), "me", "memory_save", args, ok);
const forget = (rows, noteId) =>
  runMemoryTool(fakeDb(rows), "me", "memory_delete", { id: noteId }, true);

test("saves a note for the member", async () => {
  const rows = [];
  await save(rows, { title: "Product", content: "We sell coffee", category: "Company" });
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [rows[0].user_id, rows[0].content, rows[0].category, rows[0].source],
    ["me", "We sell coffee", "company", "agent"],
  );
});

test("corrects a note instead of adding a second one", async () => {
  const rows = [note(1)];
  await save(rows, { title: "Price", content: "Now $20", replaces: "00000001" });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].content, "Now $20");
});

test("never touches another member's notes", async () => {
  const rows = [note(1, "other")];
  await forget(rows, id(1));
  await save(rows, { title: "x", content: "y", replaces: id(1) });
  assert.deepEqual(rows, [note(1, "other")]);
});

test("forgets one note", async () => {
  const rows = [note(1), note(2)];
  assert.match((await forget(rows, "[00000001]")).summary, /Forgot/);
  assert.deepEqual(rows.map((r) => r.title), ["T2"]);
});

test("saves nothing when empty, too long, repeated, secret, full or not allowed", async () => {
  const cases = [
    [[], { title: "", content: "x" }],
    [[], { title: "x", content: "y".repeat(MAX_CONTENT + 1) }],
    [[note(1)], { title: "x", content: "Fact 1" }],
    [[], { title: "Login", content: "password: hunter2" }],
    [Array.from({ length: MAX_NOTES }, (_, i) => note(i)), { title: "x", content: "new" }],
    [[], { title: "x", content: "y" }, false],
  ];
  for (const [rows, args, ok] of cases) {
    const before = rows.length;
    await save(rows, args, ok);
    assert.equal(rows.length, before);
  }
});

test("spots secrets but not ordinary business facts", () => {
  for (const s of ["PIN: 4821", "la clave es gato1", "4242 4242 4242 4242", "123-45-6789", "sk-abcdefghijklmnop1234"]) {
    assert.equal(looksSecret(s), true, s);
  }
  for (const s of ["Call +1 787 555 0100", "Goal: $1,200,000 by June 2027", "La clave es el servicio al cliente"]) {
    assert.equal(looksSecret(s), false, s);
  }
});

test("outside pages and follow-up runs cannot change memory", () => {
  assert.equal(mayChangeMemory(["crm_search"], false), true);
  assert.equal(mayChangeMemory(["web_fetch"], false), false);
  assert.equal(mayChangeMemory([], true), false);
});

test("an id must point to exactly one note", () => {
  const two = [{ id: "aaaaaaaa-1" }, { id: "aaaaaaaa-2" }];
  assert.equal(findNote(two, "aaaaaaaa"), null);
  assert.equal(findNote(two, "aaaaaaaa-2"), two[1]);
  assert.equal(findNote(two, ""), null);
});

test("the notes block stays within its size", () => {
  const many = Array.from({ length: 200 }, (_, i) => ({ ...note(i), content: "z".repeat(400) }));
  assert.ok(memoryBlock(many).length < 11000);
  assert.match(memoryBlock([]), /none yet/);
  assert.match(memoryBlock([note(1)]), /\[00000001\] T1: Fact 1/);
});

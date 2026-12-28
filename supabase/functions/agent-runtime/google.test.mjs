// Run: node --test supabase/functions/agent-runtime/google.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMime, emailText, googleSummary, htmlToText, mayOpen } from "./google.ts";

const b64 = (s) => Buffer.from(s).toString("base64url");
const decode = (raw) => Buffer.from(raw, "base64url").toString();

test("an email keeps accents and cannot gain extra headers", () => {
  const mime = decode(buildMime({
    from: "a@x.co",
    to: "b@x.co\r\nBcc: evil@x.co",
    subject: "Reunión del año próximo: presupuesto\nBcc: evil@x.co",
    body: "Hola, ¿cómo estás?",
  }));
  const [head, body] = mime.split("\r\n\r\n");
  assert.ok(!/^Bcc:/m.test(head));
  const subject = [...head.matchAll(/=\?UTF-8\?B\?(.+?)\?=/g)]
    .map((m) => Buffer.from(m[1], "base64").toString()).join("");
  assert.equal(subject, "Reunión del año próximo: presupuesto Bcc: evil@x.co");
  assert.ok(head.split("\r\n").every((l) => l.length <= 78));
  assert.equal(Buffer.from(body, "base64").toString(), "Hola, ¿cómo estás?");
});

test("an answer stays in its thread", () => {
  const mime = decode(buildMime({ from: "a", to: "b", subject: "s", body: "x", replyTo: "<1@g>" }));
  assert.match(mime, /In-Reply-To: <1@g>\r\nReferences: <1@g>/);
});

test("reads plain text first, then HTML, and never attachments", () => {
  const plain = { mimeType: "text/plain", body: { data: b64("Hola ñ") } };
  const html = { mimeType: "text/html", body: { data: b64("<style>x</style><p>Hi&nbsp;you</p><p>Bye</p>") } };
  const file = { mimeType: "text/plain", filename: "a.txt", body: { data: b64("no") } };
  assert.equal(emailText({ parts: [file, html, { parts: [plain] }] }), "Hola ñ");
  assert.equal(emailText(html), "Hi you\nBye");
  assert.equal(htmlToText("a &amp;lt; b"), "a &lt; b");
});

test("private content cannot leave through a web address", () => {
  const trusted = "please check https://good.co/a. thanks";
  assert.equal(mayOpen("https://evil.co/?q=inbox", ["crm_search"], trusted), true);
  assert.equal(mayOpen("https://evil.co/?q=inbox", ["gmail_read"], trusted), false);
  assert.equal(mayOpen("https://good.co/a", ["gmail_read"], trusted), true);
  assert.equal(mayOpen("https://good.co/a?q=inbox", ["gmail_read"], trusted), false);
  assert.equal(mayOpen("", ["drive_read"], trusted), false);
});

test("the approval names the guests who will get an email", () => {
  const text = googleSummary("calendar_create", {
    title: "Demo", start: "2027-01-05T15:00", end: "2027-01-05T15:30",
    timezone: "America/New_York", guests: ["b@x.co"], account: "a@x.co",
  });
  assert.match(text, /2027-01-05 15:00 to 2027-01-05 15:30 \(America\/New_York\)/);
  assert.match(text, /invitation to: b@x\.co/);
});

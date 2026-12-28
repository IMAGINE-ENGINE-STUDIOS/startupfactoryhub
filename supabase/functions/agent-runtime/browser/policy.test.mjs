import assert from "node:assert/strict";
import { test } from "node:test";
import { assess, describe, fingerprint, parseStep, siteOf } from "./policy.ts";

const target = (t = {}) => ({
  label: "", tag: "button", type: "button", role: "", name: "", autocomplete: "",
  href: "", submit: false, search: false, frame: "", fields: [], ...t,
});
const field = (t = {}) => target({ tag: "input", type: "text", ...t });
const link = (t = {}) => target({ tag: "a", type: "", href: "https://x.co/a", ...t });
const step = (s) => ({ action: "click", element: 1, note: "", ...s });
const kind = (s, t, dirty = false) => assess(step(s), t, dirty).kind;

test("payments, passwords and codes are left to the member", () => {
  for (const label of ["Pay now", "Place order", "Buy it", "Checkout", "Finalizar compra", "Donate $5"]) {
    assert.equal(kind({}, target({ label })), "hand_over", label);
    assert.equal(kind({}, link({ label })), "hand_over", label);
  }
  const type = { action: "type", text: "1" };
  assert.equal(kind(type, field({ label: "Card number" })), "hand_over");
  assert.equal(kind(type, field({ autocomplete: "cc-exp" })), "hand_over");
  assert.equal(kind(type, field({ label: "Verification code" })), "hand_over");
  assert.equal(kind(type, field({ label: "Clave", type: "password" })), "hand_over");
  assert.equal(kind(type, target({ tag: "iframe", frame: "Secure payment js.stripe.com" })), "hand_over");
  assert.equal(kind({}, target({ label: "Continue", submit: true, fields: [{ label: "Card number", value: "" }] })), "hand_over");
});

test("words that only look like payment are not", () => {
  for (const label of ["Display options", "Payload", "Order history"]) {
    assert.equal(kind({}, link({ label })), "ok", label);
  }
});

test("steps with consequences ask first", () => {
  for (const label of ["Send", "Publish post", "Delete", "Invite people", "Enviar", "Guardar cambios", ""]) {
    assert.equal(kind({}, target({ label })), "confirm", label);
  }
  assert.equal(kind({}, target({ label: "Go", submit: true, fields: [{ label: "Name", value: "Ana" }] })), "confirm");
  assert.equal(kind({}, target({ label: "Next", submit: true, fields: [{ label: "Name", value: "Ana" }] })), "confirm");
  assert.equal(kind({}, target({ label: "Done" }), true), "confirm");
  assert.equal(kind({ action: "type", text: "hi", submit: true }, field({ label: "Message" })), "confirm");
  assert.equal(kind({ action: "key", text: "Enter" }, field(), true), "confirm");
  assert.equal(kind({}, link({ label: "Unsubscribe", href: "https://x.co/unsubscribe" })), "confirm");
  assert.equal(kind({}, target({ tag: "iframe", frame: "widget" })), "confirm");
});

test("the model can ask for more care, never less", () => {
  assert.equal(kind({ important: true }, link({ label: "More" })), "confirm");
  assert.equal(kind({ important: false }, target({ label: "Send" })), "confirm");
});

test("looking around needs no OK", () => {
  assert.equal(kind({}, link({ label: "Contact us" })), "ok");
  assert.equal(kind({}, link({ label: "How to send invoices" })), "ok");
  assert.equal(kind({}, target({ label: "Accept all cookies" })), "ok");
  assert.equal(kind({}, target({ label: "Show more" }), true), "ok");
  assert.equal(kind({}, target({ label: "Go", submit: true, search: true, fields: [{ label: "q", value: "shoes" }] })), "ok");
  assert.equal(kind({ action: "type", text: "shoes", submit: true }, field({ search: true })), "ok");
  assert.equal(kind({ action: "type", text: "Ana" }, field({ label: "Your name" })), "ok");
  assert.equal(kind({ action: "scroll" }, null), "ok");
  assert.equal(kind({}, null), "refuse");
});

test("siteOf groups an owner's hosts and separates hosted sites", () => {
  assert.equal(siteOf("https://mail.example.com/a"), "example.com");
  assert.equal(siteOf("https://shop.example.co.uk"), "example.co.uk");
  assert.notEqual(siteOf("https://a.github.io"), siteOf("https://b.github.io"));
  assert.notEqual(siteOf("https://example.com.evil.test"), siteOf("https://example.com"));
  assert.equal(siteOf("nope"), "");
});

test("an approval is tied to what the page showed", () => {
  const t = target({ label: "Send", fields: [{ label: "To", value: "ana@x.co" }] });
  const url = "https://mail.x.co/";
  assert.equal(fingerprint(t, url), fingerprint({ ...t }, url));
  assert.notEqual(
    fingerprint(t, url),
    fingerprint({ ...t, fields: [{ label: "To", value: "eve@x.co" }] }, url),
  );
  assert.equal(describe(step({}), t, url), "Click “Send” on x.co");
});

test("parseStep refuses what cannot be carried out", () => {
  assert.ok("error" in parseStep({ action: "run_code" }));
  assert.ok("error" in parseStep({ action: "click" }));
  assert.ok("error" in parseStep({ action: "type", element: 1 }));
  assert.ok("error" in parseStep({ action: "key", text: "F12" }));
  assert.equal(parseStep({ action: "click", element: 3, note: "x" }).element, 3);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { DEEPSEEK_MODEL, deepseekConfig, preferredFirst } from "./deepseek.ts";
import { runCredits, stepUsd } from "./browser/price.ts";

const saved = {
  MODAL_DEEPSEEK_URL: "https://x.modal.example",
  MODAL_PROXY_TOKEN_ID: "wk-1",
  MODAL_PROXY_TOKEN_SECRET: " ws-2\n",
};
const config = (over = {}) => deepseekConfig((n) => ({ ...saved, ...over })[n]);

test("off until every secret is saved", () => {
  for (const name of Object.keys(saved)) assert.equal(config({ [name]: "" }), null);
  assert.equal(config({ MODAL_DEEPSEEK_URL: "http://x.modal.example" }), null);
});

test("any form of the address and the token work", () => {
  for (const end of ["", "/", "/v1", "/v1/", "/v1/chat/completions"]) {
    assert.deepEqual(config({ MODAL_DEEPSEEK_URL: saved.MODAL_DEEPSEEK_URL + end }), {
      url: "https://x.modal.example/v1/chat/completions",
      apiKey: "wk-1.ws-2",
      model: DEEPSEEK_MODEL,
    });
  }
});

test("Gemini stays first unless the agent is set to DeepSeek", () => {
  const all = ["gemini", "deepseek", "groq"].map((name) => ({ name }));
  const order = (model) => preferredFirst(all, model).map((p) => p.name).join();
  assert.equal(order("llama-3.3-70b-versatile"), "gemini,deepseek,groq");
  assert.equal(order(DEEPSEEK_MODEL), "deepseek,gemini,groq");
});

test("DeepSeek is charged at its own price, at 3 times its cost", () => {
  const usd = stepUsd(DEEPSEEK_MODEL, 1e6, 1e6);
  assert.equal(usd, 1.25);
  assert.ok(runCredits(usd) * 0.04 >= 3 * usd);
});

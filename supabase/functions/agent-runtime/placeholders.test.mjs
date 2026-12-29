import test from "node:test";
import assert from "node:assert/strict";
import { blanksIn } from "./placeholders.ts";

test("finds the blanks a draft was left with", () => {
  assert.deepEqual(
    blanksIn("Colaboración entre DIU y [Tu empresa]", "Hola [Nombre],\n{{firma}}\n[Tu empresa]"),
    ["[Tu empresa]", "[Nombre]", "{{firma}}"],
  );
  assert.deepEqual(blanksIn("Best,\n[Your Name]\n[Insert date here]"), ["[Your Name]", "[Insert date here]"]);
});

test("leaves ordinary brackets alone", () => {
  assert.deepEqual(
    blanksIn("[PDF] Plan 2027 [1]", "See [our website](https://a.co) and list[0] [URGENT]", "[turismo] [sudo]", undefined),
    [],
  );
});

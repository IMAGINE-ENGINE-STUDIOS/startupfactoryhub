// What agent work costs us, and the credits it costs the member.
// Charging by real cost keeps our margin the same for short and long tasks
// and for any model.
import { creditsForCost } from "../../_shared/plan-credits.ts";

// USD per 1M tokens [input, output]. Gemini 3.8 Flash is at half this price
// until 2026-12-31; the full price is used so nothing changes that day.
const TOKENS: Record<string, [number, number]> = {
  "gemini-3.8-flash": [1.5, 7.5],
  "gemini-3.5-flash-lite": [0.3, 2.5],
  "deepseek-ai/DeepSeek-V4.1-Flash-1214": [0.25, 1], // on Modal
  "deepseek-ai/DeepSeek-V4.1-Flash-1017": [0.25, 1],
  "openai/gpt-oss-120b": [0.15, 0.6],
  "gpt-4.1": [2, 8],
};
const DEAREST: [number, number] = [2, 8];
const BROWSER_HOUR = 0.12; // Browserbase, Developer plan
/** Asked for before a task starts, so it does not stop at its first steps. */
export const MIN_BALANCE = 5;

export const stepUsd = (model: string, input: number, output: number) => {
  const [i, o] = TOKENS[model] ?? DEAREST;
  return ((Number(input) || 0) * i + (Number(output) || 0) * o) / 1e6;
};

/** Credits an agent run costs: its real cost, at least 1. */
export const runCredits = (modelUsd: number) => Math.max(1, creditsForCost(modelUsd));

/** Credits owed so far for a browser run. */
export const creditsFor = (modelUsd: number, browserMs: number) =>
  creditsForCost(modelUsd + Math.max(0, browserMs) / 3_600_000 * BROWSER_HOUR);

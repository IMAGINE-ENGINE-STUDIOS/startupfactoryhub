// What a browser task costs us, and the credits it costs the member. The
// founder's rule (2026-12-28): earn at least 3 times our cost. Charging by
// real cost keeps that true for short and long tasks and for any model.

// USD per 1M tokens [input, output]. Gemini 3.8 Flash is at half this price
// until 2026-12-31; the full price is used so nothing changes that day.
const TOKENS: Record<string, [number, number]> = {
  "gemini-3.8-flash": [1.5, 7.5],
  "gemini-2.5-flash": [0.3, 2.5],
  "gpt-4.1": [2, 8],
};
const DEAREST: [number, number] = [2, 8];
const BROWSER_HOUR = 0.12; // Browserbase, Developer plan
const MARGIN = 3;
// The least we keep from a sold credit: $60 for 1,400 is $0.043, less the
// card fee.
const CREDIT_USD = 0.04;
/** Asked for before a task starts, so it does not stop at its first steps. */
export const MIN_BALANCE = 5;

export const stepUsd = (model: string, input: number, output: number) => {
  const [i, o] = TOKENS[model] ?? DEAREST;
  return ((Number(input) || 0) * i + (Number(output) || 0) * o) / 1e6;
};

/** Credits owed so far for a run. */
export const creditsFor = (modelUsd: number, browserMs: number) =>
  Math.ceil(Number((((modelUsd + Math.max(0, browserMs) / 3_600_000 * BROWSER_HOUR) * MARGIN) / CREDIT_USD).toFixed(6)));

// The market's pure rules, apart so they can be tested without a server.

export interface GeniusForecast {
  probability: number; // 0..1
  reason: string;
  reason_es: string | null;
  generated_at: string; // ISO
}

/** Calls close at the end (UTC) of the day a question is answered by. */
export const isClosed = (resolvesBy: string, now = new Date()) => resolvesBy < now.toISOString().slice(0, 10);

/** The model's answer, tolerating code fences and prose around the array. */
export function parseForecastJson(text: string | null, generatedAt: string): Map<string, GeniusForecast> {
  const out = new Map<string, GeniusForecast>();
  if (!text) return out;
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end <= start) return out;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (_) {
    return out;
  }
  if (!Array.isArray(parsed)) return out;
  const line = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 220) : "");
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const p = rec.probability === null || rec.probability === "" ? NaN : Number(rec.probability);
    const reason = line(rec.reason);
    if (typeof rec.id !== "string" || !rec.id || !Number.isFinite(p) || p < 0 || p > 100 || !reason) continue;
    // Asked for 0 to 100; a fraction below 1 is read as 0 to 1.
    out.set(rec.id, {
      probability: p > 0 && p < 1 ? p : p / 100,
      reason,
      reason_es: line(rec.reason_es) || null,
      generated_at: generatedAt,
    });
  }
  return out;
}

/** The members' call at the end of each day it moved. Points come oldest first. */
export function crowdByDay(points: { at: string; probability: number }[]): [string, number][] {
  const days = new Map<string, number>();
  for (const p of points) days.set(new Date(p.at).toISOString().slice(0, 10), Number(p.probability));
  return [...days];
}

/** Points for one call: 100 for a sure hit, 0 for 50%, -300 for a sure miss. */
export const points = (percent: number, yes: boolean) =>
  Math.round(100 * (1 - 4 * (percent / 100 - (yes ? 1 : 0)) ** 2));

export interface Ranked {
  id: string;
  place: number;
  points: number;
  calls: number;
  /** calls on the right side of 50% */
  right: number;
}

export function rank(
  votes: { question_id: string; user_id: string; probability: number }[],
  outcomes: { question_id: string; outcome: boolean }[],
): Ranked[] {
  const ended = new Map(outcomes.map((o) => [o.question_id, o.outcome]));
  const by = new Map<string, Ranked>();
  for (const v of votes) {
    const yes = ended.get(v.question_id);
    if (yes === undefined) continue;
    const r = by.get(v.user_id) ?? { id: v.user_id, place: 0, points: 0, calls: 0, right: 0 };
    r.points += points(v.probability, yes);
    r.calls++;
    if (yes ? v.probability > 50 : v.probability < 50) r.right++;
    by.set(v.user_id, r);
  }
  const table = [...by.values()].sort((a, b) => b.points - a.points || b.right - a.right || a.id.localeCompare(b.id));
  table.forEach((r, i) => {
    const up = table[i - 1];
    r.place = up && up.points === r.points && up.right === r.right ? up.place : i + 1;
  });
  return table;
}

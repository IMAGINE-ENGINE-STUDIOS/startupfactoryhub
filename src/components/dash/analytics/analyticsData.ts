// The arithmetic of the Analytics tab. Pure: rows in, figures out. Nothing here
// invents, weighs or smooths a number; what cannot be known comes out as null.

export const DAY = 86_400_000;

export const METRICS = ["views", "followers", "connections", "reactions", "messages", "meetings"] as const;
export type MetricKey = (typeof METRICS)[number];

/** `step` is how many days one point of the chart covers. */
export const PERIODS = [
  { days: 7, step: 1, labelKey: "an.p7" },
  { days: 30, step: 1, labelKey: "an.p30" },
  { days: 91, step: 7, labelKey: "an.p91" },
  { days: 364, step: 7, labelKey: "an.p364" },
] as const;
export type Period = (typeof PERIODS)[number];
/** Two of the longest periods, so each can be compared with the one before. */
export const SPAN_DAYS = 728;

export interface Moment {
  at: number;
  /** The other person, when there is one. */
  who: string | null;
}
export interface Reaction extends Moment {
  kind: "likes" | "comments" | "shares";
  post: string;
}
export interface OwnPost {
  id: string;
  at: number;
  text: string;
}
export interface Signals {
  moments: Record<Exclude<MetricKey, "reactions">, Moment[]> & { reactions: Reaction[] };
  posts: OwnPost[];
  /** People the member is connected with today. */
  connected: Set<string>;
  /** People with messages in both directions. */
  talked: Set<string>;
  /** When the account was opened; before that there is nothing to compare. */
  since: number;
}

/** The end of today, local time. Same day limits as the home page (toSeries). */
export function dayEnd(now: number): number {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}
/** 0 is today, 1 is yesterday; negative is still to come. */
export const daysAgo = (at: number, now: number) => Math.floor((dayEnd(now) - 1 - at) / DAY);

const inPeriod = (at: number, days: number, now: number) => {
  const ago = daysAgo(at, now);
  return ago >= 0 && ago < days;
};

export interface Series {
  points: number[];
  /** The same stretch, one period earlier. */
  before: number[];
  total: number;
  /** null when the account did not exist for that whole stretch. */
  totalBefore: number | null;
}

export function series(moments: Moment[], { days, step }: { days: number; step: number }, since: number, now: number): Series {
  const n = days / step;
  const points = Array<number>(n).fill(0);
  const before = Array<number>(n).fill(0);
  for (const { at } of moments) {
    const ago = daysAgo(at, now);
    if (ago < 0) continue;
    const i = Math.floor(ago / step);
    if (i < n) points[n - 1 - i]++;
    else if (i < 2 * n) before[2 * n - 1 - i]++;
  }
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const known = since <= dayEnd(now) - 2 * days * DAY;
  return { points, before, total: sum(points), totalBefore: known ? sum(before) : null };
}

export interface Audience {
  people: number;
  /** Came on more than one day of the period. */
  returned: number;
  connected: number;
  talked: number;
  met: number;
  /** Came back and is not a connection yet. */
  returnedNotConnected: number;
}

export function audience(s: Signals, days: number, now: number): Audience {
  const seen = new Map<string, Set<number>>();
  for (const v of s.moments.views) {
    if (!v.who || !inPeriod(v.at, days, now)) continue;
    const ago = daysAgo(v.at, now);
    seen.set(v.who, (seen.get(v.who) ?? new Set()).add(ago));
  }
  const met = new Set(s.moments.meetings.map((m) => m.who));
  const people = [...seen.keys()];
  const back = people.filter((p) => seen.get(p)!.size > 1);
  return {
    people: people.length,
    returned: back.length,
    connected: people.filter((p) => s.connected.has(p)).length,
    talked: people.filter((p) => s.talked.has(p)).length,
    met: people.filter((p) => met.has(p)).length,
    returnedNotConnected: back.filter((p) => !s.connected.has(p)).length,
  };
}

/** Views, reactions and messages by weekday (0 is Sunday) and three-hour block, local time. */
export function rhythm(s: Signals, days: number, now: number) {
  const cells = Array.from({ length: 7 }, () => Array<number>(8).fill(0));
  let total = 0;
  for (const list of [s.moments.views, s.moments.reactions, s.moments.messages]) {
    for (const { at } of list) {
      if (!inPeriod(at, days, now)) continue;
      const d = new Date(at);
      cells[d.getDay()][Math.floor(d.getHours() / 3)]++;
      total++;
    }
  }
  return { cells, total, top: Math.max(0, ...cells.flat()) };
}

export interface PostResult extends OwnPost {
  likes: number;
  comments: number;
  shares: number;
  total: number;
}

/** Own posts by the reactions they got in the period, whenever they were written. */
export function topPosts(s: Signals, days: number, now: number): PostResult[] {
  const byPost = new Map(s.posts.map((p) => [p.id, { ...p, likes: 0, comments: 0, shares: 0, total: 0 }]));
  for (const r of s.moments.reactions) {
    const post = byPost.get(r.post);
    if (!post || !inPeriod(r.at, days, now)) continue;
    post[r.kind]++;
    post.total++;
  }
  return [...byPost.values()].filter((p) => p.total).sort((a, b) => b.total - a.total || b.at - a.at);
}

/** How many posts were written in each point of the chart. */
export const postMarks = (s: Signals, period: Period, now: number) =>
  series(s.posts.map((p) => ({ at: p.at, who: null })), period, s.since, now).points;

export type Finding =
  | { kind: "change"; metric: MetricKey; now: number; before: number }
  | { kind: "returned"; n: number }
  | { kind: "weekday"; day: number; share: number }
  | { kind: "posting"; withPost: number; without: number }
  | { kind: "pace"; low: number; high: number };

/** What the figures say. Each finding needs enough rows behind it, or it stays silent. */
export function findings(s: Signals, period: Period, now: number): Finding[] {
  const { days } = period;
  const out: Finding[] = [];

  const changes = METRICS.map((metric) => {
    const r = series(s.moments[metric], period, s.since, now);
    return { metric, now: r.total, before: r.totalBefore };
  }).filter((c): c is { metric: MetricKey; now: number; before: number } =>
    c.before !== null && Math.max(c.now, c.before) >= 5 && c.now !== c.before);
  changes.sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before));
  if (changes[0]) out.push({ kind: "change", ...changes[0] });

  const { returnedNotConnected } = audience(s, days, now);
  if (returnedNotConnected) out.push({ kind: "returned", n: returnedNotConnected });

  // Days compared: those of the period in which the account existed.
  const lived = Math.min(days, daysAgo(s.since, now) + 1);
  const daily = Array<number>(lived).fill(0);
  s.moments.views.forEach((v) => {
    const ago = daysAgo(v.at, now);
    if (ago >= 0 && ago < lived) daily[ago]++;
  });
  const postDays = new Set(s.posts.map((p) => daysAgo(p.at, now)).filter((ago) => ago >= 0 && ago < lived));
  const views = daily.reduce((a, b) => a + b, 0);
  if (postDays.size >= 3 && lived - postDays.size >= 3 && views >= 10) {
    const onPost = daily.reduce((sum, n, ago) => sum + (postDays.has(ago) ? n : 0), 0);
    const withPost = onPost / postDays.size;
    const without = (views - onPost) / (lived - postDays.size);
    if (withPost >= without * 1.3 || without >= withPost * 1.3) out.push({ kind: "posting", withPost, without });
  }

  // A weekday can only stand out when every weekday had the same chances.
  const { cells, total } = rhythm(s, days, now);
  if (total >= 20 && lived >= 28) {
    const perDay = cells.map((row) => row.reduce((a, b) => a + b, 0));
    const day = perDay.indexOf(Math.max(...perDay));
    const share = perDay[day] / total;
    if (share >= 0.2) out.push({ kind: "weekday", day, share });
  }

  if (s.since <= dayEnd(now) - 28 * DAY) {
    const weeks = series(s.moments.views, { days: 28, step: 7 }, s.since, now).points;
    if (weeks.reduce((a, b) => a + b, 0) >= 20) out.push({ kind: "pace", low: Math.min(...weeks), high: Math.max(...weeks) });
  }
  return out;
}

const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** One row per day of the period, one column per metric. */
export function toCsv(s: Signals, days: number, now: number, heads: string[]): string {
  const columns = METRICS.map((m) => series(s.moments[m], { days, step: 1 }, s.since, now).points);
  const end = dayEnd(now);
  const lines = Array.from({ length: days }, (_, i) => {
    const d = new Date(end - (days - i - 0.5) * DAY);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return [date, ...columns.map((c) => c[i])].join(",");
  });
  return [heads.map(cell).join(","), ...lines].join("\n");
}

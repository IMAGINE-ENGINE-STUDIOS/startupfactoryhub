import type { Frame } from "./feedModel";

// What a member reads and hides. It stays in their own browser; likes, comments,
// saves and follows come from their account (useTastes in useFeed.ts).

type Topic = Frame["lens"];
export interface Signals {
  seen: Record<string, number>;
  topics: Partial<Record<Topic, number>>;
  authors: Record<string, number>;
  hidden: string[];
}
const keyOf = (userId: string) => `sfh-feed-signals:${userId}`;
const KEPT = 600;

export function readSignals(userId: string): Signals {
  const none: Signals = { seen: {}, topics: {}, authors: {}, hidden: [] };
  try {
    return { ...none, ...JSON.parse(localStorage.getItem(keyOf(userId)) ?? "{}") };
  } catch {
    return none;
  }
}

function change(userId: string, edit: (s: Signals) => void) {
  const signals = readSignals(userId);
  edit(signals);
  signals.seen = Object.fromEntries(Object.entries(signals.seen).slice(-KEPT));
  signals.hidden = signals.hidden.slice(-KEPT);
  try { localStorage.setItem(keyOf(userId), JSON.stringify(signals)); } catch { /* storage unavailable */ }
}

const counted = new Set<string>();
/** A frame stayed in front of the member for `ms`. A visit counts once. */
export function noteRead(userId: string, frame: Frame, ms: number) {
  const mark = `${userId} ${frame.key}`;
  if (ms < 1200 || counted.has(mark)) return;
  counted.add(mark);
  change(userId, (s) => {
    s.seen[frame.key] = (s.seen[frame.key] ?? 0) + 1;
    if (ms < 8000) return;
    // Older habits fade, so the feed follows a member who changes.
    for (const t of Object.keys(s.topics) as Topic[]) if (s.topics[t]! > 0) s.topics[t]! *= 0.97;
    if ((s.topics[frame.lens] ?? 0) >= 0) s.topics[frame.lens] = (s.topics[frame.lens] ?? 0) + 1;
  });
}

/** "Not interested" and its undo. Three in one topic turn that topic down. */
export function noteHidden(userId: string, frame: Frame, on: boolean) {
  const by = on ? -2 : 2;
  change(userId, (s) => {
    s.hidden = on ? [...s.hidden, frame.key] : s.hidden.filter((k) => k !== frame.key);
    s.topics[frame.lens] = Math.max(-2, (s.topics[frame.lens] ?? 0) + by);
    // One account writes most topics, so only people's own posts turn their author down.
    if (frame.post && frame.lens === "community") s.authors[frame.post.user_id] = (s.authors[frame.post.user_id] ?? 0) + by;
  });
}

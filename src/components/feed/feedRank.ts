import type { Frame } from "./feedModel";

// The order of "For you". Every member gets their own: what they follow, like,
// answer, save and stop to read counts, next to how new a post is and how much
// others react to it. Nothing here is random, and the main reason is shown.

type Topic = Frame["lens"];
const DAY = 86_400_000;

/** What is known about a member. Topics and authors count reactions; a negative number asks for less. */
export interface Tastes {
  me: string;
  following: ReadonlySet<string>;
  connected: ReadonlySet<string>;
  topics: Partial<Record<Topic, number>>;
  authors: Record<string, number>;
  /** How many visits a frame was already read in. */
  seen: Record<string, number>;
  hidden: ReadonlySet<string>;
}

export type Reason =
  | { kind: "connected" | "popular" | "voice" | "soon" }
  | { kind: "liked"; name: string }
  | { kind: "topic"; topic: Topic };

export interface Ranked { frame: Frame; score: number; reason: Reason | null }

const reactions = (frame: Frame) => {
  const posts = frame.post ? [frame.post] : frame.items.flatMap((i) => i.post ?? []);
  return posts.reduce((n, p) => n + p.likes.length + 3 * p.comments.length + 4 * p.shares, 0);
};

/** Share of the member's reactions that went to a topic, 0 to 1. Few reactions prove little, so they weigh less. */
export function interest(topics: Tastes["topics"], topic: Topic) {
  const total = Object.values(topics).reduce((n, v) => n + Math.max(0, v), 0);
  return Math.max(0, topics[topic] ?? 0) / (total + 5);
}

export function scoreFrame(frame: Frame, t: Tastes, now: number): Ranked {
  const post = frame.post;
  const likedBy = post?.likers.find((p) => p.id !== t.me && p.id !== post.user_id && p.name && (t.following.has(p.id) || t.connected.has(p.id)));
  const heat = reactions(frame);
  const age = frame.time ? Math.max(0, now - Date.parse(frame.time)) / DAY : 1.5;
  let score = (1 + Math.log1p(heat)) * (0.5 ** (age / 3) + 0.04);
  let reason: Reason | null = null;

  const own = interest(t.topics, frame.lens);
  score *= 1 + 2 * own;
  if ((t.topics[frame.lens] ?? 0) < 0) score *= 0.35;
  if (heat >= 6) reason = { kind: "popular" };
  if (own >= 0.3) reason = { kind: "topic", topic: frame.lens };

  if (post) {
    const author = t.authors[post.user_id] ?? 0;
    score *= author < 0 ? 0.3 : 1 + Math.min(author, 10) / 20;
    const known = t.following.has(post.user_id) || t.connected.has(post.user_id);
    if (known) score *= 1.7;
    // People write far less than the automatic posts, so their words get a hand.
    if (frame.lens === "community" && !post.house) {
      score *= 1.8;
      if (!known && post.user_id !== t.me) reason ??= { kind: "voice" };
    }
    if (likedBy) {
      score *= 1.4;
      reason = { kind: "liked", name: likedBy.name };
    }
    if (t.connected.has(post.user_id) && !post.house) reason = { kind: "connected" };
    if (post.user_id === t.me) {
      reason = null;
      if (age < 1 / 24) score += 100;
    }
  }
  const start = frame.items[0]?.event ? Date.parse(frame.items[0].event.start_date) : NaN;
  if (start - now < 3 * DAY) {
    score *= 1.8;
    reason = { kind: "soon" };
  }
  score *= 0.35 ** Math.min(t.seen[frame.key] ?? 0, 3);
  return { frame, score, reason };
}

/** Best first, but the same topic or author never takes over: each repeat among the last three weighs less. */
export function rankFrames(frames: Frame[], t: Tastes, now = Date.now()): Ranked[] {
  const pool = frames.filter((f) => !t.hidden.has(f.key)).map((f) => scoreFrame(f, t, now));
  const out: Ranked[] = [];
  while (pool.length) {
    const last = out.slice(-3);
    const worth = (r: Ranked) => last.reduce((s, p) => {
      let left = s;
      if (p.frame.lens === r.frame.lens) left *= 0.6;
      if (p.frame.kind === r.frame.kind && r.frame.kind !== "post") left *= 0.7;
      if (p.frame.post && p.frame.post.user_id === r.frame.post?.user_id) left *= 0.85;
      return left;
    }, r.score);
    let best = 0;
    for (let i = 1; i < pool.length; i++) if (worth(pool[i]) > worth(pool[best])) best = i;
    out.push(...pool.splice(best, 1));
  }
  return out;
}

import { postImageUrl, postVideoUrl } from "@/lib/feedMix";
import type { ShapeName } from "@/components/about/codeShapes";
import { FEATURED_FUNDS, FIRMS } from "./partners";

// Turns posts into frames: a frame is one entry of the feed and shows its content
// in the form it really has (a ranking, a set of funding options, cities...).

export interface FeedComment {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  parent_comment_id: string | null;
  name: string;
  avatar: string | null;
}

export interface FeedEvent {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  location: string | null;
  is_virtual: boolean | null;
  banner_url: string | null;
  external_registration_url: string | null;
  ticket_price_cents: number | null;
  is_paid: boolean | null;
}

export interface FeedPost {
  id: string;
  user_id: string;
  content: string;
  post_type: string;
  created_at: string;
  media_urls: string[];
  shared_post_id: string | null;
  details: Record<string, unknown> | null;
  room: { room_id?: string; meeting_link?: string; room_name?: string; description?: string } | null;
  likes: string[];
  comments: FeedComment[];
  name: string;
  avatar: string | null;
  company: string | null;
  official: boolean;
  event: FeedEvent | null;
}

export interface FeedCohort {
  id: string;
  name: string;
  description: string | null;
  org: string;
  application_deadline: string | null;
  funding_per_startup: number | null;
  equity_percentage: number | null;
}

/** One thing in a frame that holds several. */
export interface FocusItem {
  key: string;
  title: string;
  text: string;
  /** Shown large while the item is open. */
  figure?: string;
  /** Shown beside its name in the list. */
  note?: string;
  /** 0 to 1, only when every item counts the same thing. */
  share?: number;
  logo?: string;
  url?: string;
  /** Opens inside the site instead of a new page. */
  path?: string;
  history?: { date: string; text: string }[];
  post?: FeedPost;
  event?: FeedEvent;
}

export type Lens = "all" | "rankings" | "funding" | "events" | "news" | "community" | "saved";
export const LENSES: Lens[] = ["all", "rankings", "funding", "events", "news", "community", "saved"];

export interface Frame {
  key: string;
  kind: "ranking" | "money" | "series" | "events" | "programs" | "partners" | "post";
  lens: Exclude<Lens, "all" | "saved">;
  shape: ShapeName;
  time: string | null;
  /** Written by people. Frames the site puts together have none and get theirs from the translations. */
  title?: string;
  subtitle?: string;
  question?: string;
  items: FocusItem[];
  post?: FeedPost;
}

const URL_RE = /https?:\/\/[^\s)]+/g;
const trimUrl = (u: string) => u.replace(/[.,;!?]+$/, "");
const noEmoji = (s: string) => s.replace(/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+/u, "").trim();
const linesOf = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.trim());
const calm = (s: string) => {
  if (s.replace(/VCs/g, "") !== s.replace(/VCs/g, "").toUpperCase()) return s;
  const low = s.toLowerCase().replace(/\b(vcs?|ai|us|uk|eu|b2b)\b/g, (w) => (w === "vcs" ? "VCs" : w.toUpperCase()));
  return low.charAt(0).toUpperCase() + low.slice(1);
};
const isRepost = (p: FeedPost) => !!p.shared_post_id;
const wordsOf = (p: FeedPost) => (isRepost(p) ? p.content.replace(/^Reposted:\s*/, "") : p.content);

/* ── Rankings ──────────────────────────────────────────────────────────── */

const ITEM_RE = /^(\d{1,2})[.)]\s+(.+?)\s+[—–-]\s+(.+)$/;
const COUNT_RE = /^(\d[\d,.]*)(%?)\s+([a-z]+)/i;
const FIGURE_RE =
  /(?:Rs\s?|[$€£])\s?\d[\d.,]*(?:\s?(?:[KMBT]\b|million|billion|crore))?\+?|\d[\d.,]*%|\d[\d,]*(?=\s+(?:rounds?|investments?|deals?|startups?|exits?|companies)\b)/i;

const RANK_SHAPES: [RegExp, ShapeName][] = [
  [/angel/i, "brain"],
  [/round/i, "chip"],
  [/office/i, "city"],
  [/fund|vc/i, "quantum"],
  [/accelerat/i, "orb"],
  [/startup/i, "rocket"],
];

function readRanking(post: FeedPost): Frame | null {
  const lines = linesOf(wordsOf(post)).filter(Boolean);
  const found = lines.map((l) => ITEM_RE.exec(l)).filter((m): m is RegExpExecArray => !!m);
  if (found.length < 5 || !/\btop\b/i.test(lines[0])) return null;
  const head = noEmoji(lines[0]);
  const cut = head.indexOf(" — ");
  const firstItem = lines.findIndex((l) => ITEM_RE.test(l));
  const counts = found.map((m) => COUNT_RE.exec(m[3]));
  const unit = (c: RegExpExecArray | null) => (c ? c[2] + c[3].toLowerCase().replace(/s$/, "") : "");
  const common = unit(counts[0]);
  // Bars only compare what is comparable: the same thing, counted for nearly everyone.
  const comparable = !!common && counts.filter((c) => unit(c) === common).length >= found.length - 2;
  const value = (c: RegExpExecArray | null) => (c && unit(c) === common ? Number(c[1].replace(/,/g, "")) : NaN);
  const top = Math.max(...counts.map(value).filter((n) => !Number.isNaN(n)), 1);
  const title = calm(cut > 0 ? head.slice(0, cut) : head);
  return {
    key: post.id,
    kind: "ranking",
    lens: "rankings",
    shape: RANK_SHAPES.find(([re]) => re.test(title))?.[1] ?? "growth",
    time: post.created_at,
    title,
    subtitle: cut > 0 ? head.slice(cut + 3) : firstItem > 1 ? lines[1] : undefined,
    question: lines.slice(firstItem).reverse().find((l) => l.endsWith("?") && !/^Building something/i.test(l)),
    items: found.map((m, i) => {
      const n = comparable ? value(counts[i]) : NaN;
      return {
        key: m[1],
        title: m[2],
        text: m[3],
        figure: FIGURE_RE.exec(m[3])?.[0].trim(),
        note: Number.isNaN(n) ? undefined : counts[i]![1] + counts[i]![2],
        share: Number.isNaN(n) ? undefined : n / top,
      };
    }),
    post,
  };
}

/* ── Funding options ───────────────────────────────────────────────────── */

export const MONEY_RE = /^(GRANT OPPORTUNITY|FEATURED FUND)$/i;

function readMoney(post: FeedPost): FocusItem | null {
  const lines = linesOf(post.content).filter(Boolean);
  if (isRepost(post) || lines.length < 3 || !MONEY_RE.test(noEmoji(lines[0]))) return null;
  const urls = post.content.match(URL_RE) ?? [];
  return {
    key: post.id,
    title: lines[1],
    text: lines.slice(2).filter((l) => !/^(Details:\s*)?https?:\/\/\S+$/i.test(l)).join("\n"),
    note: /GRANT/i.test(lines[0]) ? "grant" : "fund",
    logo: post.media_urls[0],
    url: urls.length ? trimUrl(urls[urls.length - 1]) : undefined,
    post,
  };
}

/* ── The same programme in several cities ──────────────────────────────── */

const CITY_RE = /^(.{4,60}?) for (.{4,60}?) — ([^.!\n]{2,40})[.!]\s*([\s\S]*)$/;

function readCity(post: FeedPost) {
  const m = isRepost(post) ? null : CITY_RE.exec(noEmoji(post.content));
  return m && { stage: m[1], program: m[2], city: m[3], rest: m[4], post };
}

/* ── Everything else ───────────────────────────────────────────────────── */

export interface Prose {
  title: string;
  body: string;
  tags: string[];
  links: string[];
}

/** A post as a headline, its text, its links and its tags. */
export function readProse(content: string): Prose {
  const tags: string[] = [];
  const lines = linesOf(content).filter((l) => {
    if (!/^(#[\p{L}\p{N}_]+\s*)+$/u.test(l)) return true;
    tags.push(...l.split(/\s+/));
    return false;
  });
  // Whoever reads this is on the site already, so its front page is no link.
  const links = [...new Set((content.match(URL_RE) ?? []).map(trimUrl))].filter((u) => !/^https?:\/\/(www\.)?startupfactoryhub\.com\/?$/.test(u));
  let text = lines
    .map((l) => (/^\P{L}*https?:\/\/\S+$/u.test(l) ? "" : l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const first = text.split("\n")[0] ?? "";
  let title = first;
  if (first.length > 110) {
    const end = first.slice(0, 140).search(/[.!?](\s|$)/);
    title = end > 12 ? first.slice(0, end + 1) : "";
  }
  text = text.slice(title.length).trim();
  return { title: noEmoji(title), body: text, tags, links };
}

function readPost(post: FeedPost): Frame {
  const t = post.post_type;
  return {
    key: post.id,
    kind: "post",
    lens: t === "event" || t === "live_room" || t === "cohort" ? "events" : t === "announcement" ? "news" : "community",
    shape: t === "journey_completion" ? "rocket" : t === "live_room" ? "globe" : t === "announcement" ? "spacecraft" : "orb",
    time: post.created_at,
    items: [],
    post,
  };
}

export const hasPicture = (post: FeedPost) => !!(postImageUrl(post) || postVideoUrl(post));

/* ── Putting the feed together ─────────────────────────────────────────── */

/** Newest first. Posts that belong together share one frame. */
export function framesFrom(all: FeedPost[]): Frame[] {
  // The same text published twice shows once, the newest time.
  const texts = new Set<string>();
  const posts = all.filter((p) => {
    const text = `${p.user_id} ${p.content.replace(/\s+/g, " ").trim()}`;
    if (p.event || !p.content.trim()) return true;
    return !texts.has(text) && !!texts.add(text);
  });
  const frames: Frame[] = [];
  const money = new Map<string, Frame>();
  const programs = new Map<string, { frame: Frame; cities: Map<string, FocusItem> }>();
  const events: FocusItem[] = [];
  const cities = posts.map(readCity);
  const cityCount = (program: string) => new Set(cities.filter((c) => c?.program === program).map((c) => c!.city)).size;

  posts.forEach((post, i) => {
    if (post.event) {
      const e = post.event;
      const twin = events.find((x) => x.event!.id === e.id);
      if (!twin) events.push({ key: e.id, title: e.title, text: e.description || "", logo: e.banner_url ?? undefined, event: e, post });
      return;
    }
    const option = readMoney(post);
    if (option) {
      const day = post.created_at.slice(0, 10);
      let frame = money.get(day);
      if (!frame) {
        frame = { key: `money-${day}`, kind: "money", lens: "funding", shape: "growth", time: post.created_at, items: [] };
        money.set(day, frame);
        frames.push(frame);
      }
      frame.items.push(option);
      return;
    }
    const c = cities[i];
    if (c && cityCount(c.program) > 1) {
      let group = programs.get(c.program);
      if (!group) {
        const frame: Frame = {
          key: `series-${c.program}`, kind: "series", lens: "events", shape: "city", time: post.created_at, title: c.program, items: [],
        };
        group = { frame, cities: new Map() };
        programs.set(c.program, group);
        frames.push(frame);
      }
      const known = group.cities.get(c.city);
      if (known) known.history!.push({ date: post.created_at, text: c.stage });
      else {
        const { body, title, links } = readProse(c.rest);
        const item: FocusItem = {
          key: c.city, title: c.city, text: [title, body].filter(Boolean).join(" ").replace(/\s*[^.!?]*:\s*https?:\/\/\S+$/, ""),
          note: c.stage, url: links[0], history: [], post,
        };
        group.cities.set(c.city, item);
        group.frame.items.push(item);
      }
      return;
    }
    frames.push(readRanking(post) ?? readPost(post));
  });

  if (events.length) {
    events.sort((a, b) => a.event!.start_date.localeCompare(b.event!.start_date));
    frames.splice(Math.min(1, frames.length), 0, {
      key: "events", kind: "events", lens: "events", shape: "globe", time: null, items: events,
    });
  }
  return frames;
}

/** Open programmes and partner investors, placed between the posts. */
export function withPrograms(frames: Frame[], cohorts: FeedCohort[]): Frame[] {
  const out = [...frames];
  if (cohorts.length) {
    out.splice(Math.min(4, out.length), 0, {
      key: "programs", kind: "programs", lens: "funding", shape: "rocket", time: null,
      items: cohorts.map((c) => ({
        key: c.id, title: c.name.trim(), text: c.description || "", note: c.org, path: `/cohorts/${c.id}/apply`,
      })),
    });
  }
  out.splice(Math.min(9, out.length), 0, {
    key: "partners", kind: "partners", lens: "funding", shape: "quantum", time: null,
    items: [...FIRMS, ...FEATURED_FUNDS].map((f) => ({
      key: f.id, title: f.name, text: f.description, note: f.focus, logo: f.logo, url: f.url,
    })),
  });
  return out;
}

export const SHAPES: readonly ShapeName[] = ["orb", "rocket", "growth", "quantum", "brain", "chip", "globe", "city", "spacecraft"];

/** The post that likes, comments and saves go to while this item is open. */
export const postOf = (frame: Frame, at: number) => frame.post ?? frame.items[at]?.post;
export const holds = (frame: Frame, postId: string) =>
  frame.post?.id === postId || frame.items.some((i) => i.post?.id === postId);

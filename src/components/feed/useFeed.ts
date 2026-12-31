import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EVENT_WINDOW_DAYS, FEED_WINDOW_DAYS, REEL_WINDOW_DAYS } from "@/lib/feedMix";
import { brandProfile, isOfficialAccount } from "@/lib/feedCategories";
import { useToast } from "@/hooks/use-toast";
import { topicOf, type FeedCohort, type FeedEvent, type FeedPost, type Frame } from "./feedModel";
import { useFeedText } from "./feedText";

// Reads and changes the feed. A failed read is an error, never an empty feed.

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const COLUMNS = `id, user_id, content, post_type, created_at, media_urls, shared_post_id, shares_count, internship_data, room_data,
  post_likes (user_id), post_comments (id, content, created_at, user_id, parent_comment_id)`;
const EVENT_COLUMNS =
  "id, title, description, start_date, end_date, location, is_virtual, banner_url, external_registration_url, ticket_price_cents, is_paid";

// The new tables are not in the generated types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

async function rows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as T[];
}

interface RawPost {
  id: string;
  user_id: string;
  content: string | null;
  post_type: string;
  created_at: string;
  media_urls: string[] | null;
  shared_post_id: string | null;
  shares_count: number | null;
  internship_data: Record<string, unknown> | null;
  room_data: FeedPost["room"];
  post_likes: { user_id: string }[];
  post_comments: { id: string; content: string; created_at: string; user_id: string; parent_comment_id: string | null }[];
}

async function complete(raw: RawPost[], known: FeedEvent[] = []): Promise<FeedPost[]> {
  if (!raw.length) return [];
  const authors = [...new Set(raw.map((p) => p.user_id))];
  const people = [...new Set([...authors, ...raw.flatMap((p) => [...p.post_comments, ...p.post_likes].map((c) => c.user_id))])];
  const eventOf = (p: RawPost) => (p.post_type === "event" ? (p.internship_data?.event_id as string | undefined) : undefined);
  const missing = [...new Set(raw.map(eventOf).filter((id): id is string => !!id && !known.some((e) => e.id === id)))];
  const [profiles, companies, more] = await Promise.all([
    rows<{ user_id: string; full_name: string; avatar_url: string | null; is_official_mentor: boolean | null }>(
      supabase.from("profiles").select("user_id, full_name, avatar_url, is_official_mentor").in("user_id", people)),
    rows<{ user_id: string; name: string }>(supabase.from("companies").select("user_id, name").in("user_id", authors)),
    missing.length ? rows<FeedEvent>(supabase.from("events").select(EVENT_COLUMNS).in("id", missing)) : [],
  ]);
  const events = [...known, ...more];
  const who = (id: string) => {
    const p = profiles.find((x) => x.user_id === id);
    return brandProfile(id, p && { ...p, avatar_url: p.avatar_url ?? undefined, is_official_mentor: !!p.is_official_mentor });
  };
  return raw.map((p) => {
    const author = who(p.user_id);
    const eventId = eventOf(p);
    return {
      id: p.id,
      user_id: p.user_id,
      content: p.content ?? "",
      post_type: p.post_type,
      created_at: p.created_at,
      media_urls: (p.media_urls ?? []).filter(Boolean),
      shared_post_id: p.shared_post_id,
      details: p.internship_data,
      room: p.room_data,
      likes: p.post_likes.map((l) => l.user_id),
      likers: p.post_likes.map((l) => ({ id: l.user_id, name: who(l.user_id)?.full_name ?? "", avatar: who(l.user_id)?.avatar_url ?? null })),
      shares: p.shares_count ?? 0,
      house: isOfficialAccount(p.user_id),
      comments: p.post_comments
        .map((c) => ({ ...c, name: who(c.user_id)?.full_name ?? "", avatar: who(c.user_id)?.avatar_url ?? null }))
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      name: author?.full_name ?? "",
      avatar: author?.avatar_url ?? null,
      company: companies.find((c) => c.user_id === p.user_id)?.name ?? null,
      official: !!author?.is_official_mentor,
      event: events.find((e) => e.id === eventId) ?? null,
    };
  });
}

/** Posts of the last weeks, reels of the last months, and events that are coming up. */
async function readFeed(): Promise<FeedPost[]> {
  const posts = () => supabase.from("feed_posts").select(COLUMNS).order("created_at", { ascending: false });
  const [recent, reels, upcoming] = await Promise.all([
    rows<RawPost>(posts().not("post_type", "in", "(short,event)").gte("created_at", ago(FEED_WINDOW_DAYS)).limit(300)),
    rows<RawPost>(posts().eq("post_type", "short").gte("created_at", ago(REEL_WINDOW_DAYS)).limit(60)),
    rows<FeedEvent>(
      supabase.from("events").select(EVENT_COLUMNS)
        .gte("start_date", ago(1)).lte("start_date", ago(-EVENT_WINDOW_DAYS)).order("start_date").limit(40)),
  ]);
  const events = upcoming.filter((e) => new Date(e.end_date || e.start_date).getTime() > Date.now());
  const invites = events.length
    ? await rows<RawPost>(posts().eq("post_type", "event").in("internship_data->>event_id", events.map((e) => e.id)))
    : [];
  return complete([...recent, ...reels, ...invites].sort((a, b) => b.created_at.localeCompare(a.created_at)), events);
}

const FEED = ["feed"];
const SAVED = "feed-saved";
const OLDER = "feed-older";

export const useFeedPosts = () => useQuery({ queryKey: FEED, queryFn: readFeed, staleTime: 60_000, refetchOnWindowFocus: false });

const PAGE = 20;
/** What came before the weeks above, page by page, so the feed goes on. Events and rooms are over by then. */
export const useOlderPosts = (enabled: boolean) =>
  useInfiniteQuery({
    queryKey: [OLDER],
    enabled,
    staleTime: Infinity,
    initialPageParam: "",
    queryFn: async ({ pageParam }) => {
      const page = await rows<RawPost>(
        supabase.from("feed_posts").select(COLUMNS).not("post_type", "in", "(short,event,live_room,cohort)")
          .lt("created_at", pageParam || ago(FEED_WINDOW_DAYS)).order("created_at", { ascending: false }).limit(PAGE));
      return { posts: await complete(page), next: page.length === PAGE ? page[PAGE - 1].created_at : undefined };
    },
    getNextPageParam: (last) => last.next,
  });

/* ── Who a member follows and what they react to ───────────────────────── */

export interface Circle { following: Set<string>; connected: Set<string> }
const CIRCLE = "feed-circle";

export const useCircle = (userId: string) =>
  useQuery({
    queryKey: [CIRCLE, userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Circle> => {
      const [follows, links] = await Promise.all([
        rows<{ following_id: string }>(supabase.from("follows").select("following_id").eq("follower_id", userId)),
        rows<{ requester_id: string; addressee_id: string }>(
          supabase.from("connections").select("requester_id, addressee_id").eq("status", "accepted")
            .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)),
      ]);
      return {
        following: new Set(follows.map((f) => f.following_id)),
        connected: new Set(links.map((l) => (l.requester_id === userId ? l.addressee_id : l.requester_id))),
      };
    },
  });

/** Topics and authors of the last posts the member liked, answered or saved. */
export const useReactions = (userId: string) =>
  useQuery({
    queryKey: ["feed-reactions", userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async () => {
      const post = "feed_posts (id, user_id, content, post_type, created_at, media_urls, shared_post_id)";
      const last = (table: "post_likes" | "post_comments" | "post_bookmarks") =>
        rows<{ feed_posts: Partial<FeedPost> | null }>(
          supabase.from(table).select(post).eq("user_id", userId).order("created_at", { ascending: false }).limit(60));
      const [likes, comments, saves] = await Promise.all([last("post_likes"), last("post_comments"), last("post_bookmarks")]);
      const topics: Partial<Record<Frame["lens"], number>> = {};
      const authors: Record<string, number> = {};
      const add = (list: typeof likes, weight: number) => list.forEach(({ feed_posts: p }) => {
        if (!p || p.user_id === userId) return;
        const topic = topicOf({ ...p, content: p.content ?? "", media_urls: p.media_urls ?? [], event: null } as FeedPost);
        if (topic) topics[topic] = (topics[topic] ?? 0) + weight;
        authors[p.user_id!] = (authors[p.user_id!] ?? 0) + weight;
      });
      add(likes, 1);
      add(comments, 2);
      add(saves, 2);
      return { topics, authors };
    },
  });

export interface Person { id: string; name: string; avatar: string | null; company: string | null; bio: string | null; common: number }

/** Members to follow: first those that people in the member's circle follow, then the active ones with a full profile. */
export const usePeople = (userId: string, circle: Circle | undefined) =>
  useQuery({
    queryKey: ["feed-people", userId],
    enabled: !!userId && !!circle,
    staleTime: Infinity,
    queryFn: async (): Promise<Person[]> => {
      const near = [...new Set([...circle!.following, ...circle!.connected])].slice(0, 100);
      const second = near.length
        ? await rows<{ following_id: string }>(supabase.from("follows").select("following_id").in("follower_id", near).limit(500))
        : [];
      const common = new Map<string, number>();
      second.forEach((f) => common.set(f.following_id, (common.get(f.following_id) ?? 0) + 1));
      const columns = "user_id, full_name, avatar_url, bio, followers_count, last_seen";
      type Row = { user_id: string; full_name: string | null; avatar_url: string | null; bio: string | null; followers_count: number | null; last_seen: string | null };
      const [friends, active] = await Promise.all([
        common.size ? rows<Row>(supabase.from("profiles").select(columns).in("user_id", [...common.keys()].slice(0, 60))) : [],
        rows<Row>(supabase.from("profiles").select(columns).not("avatar_url", "is", null)
          .order("last_seen", { ascending: false, nullsFirst: false }).limit(40)),
      ]);
      const all = new Map([...active, ...friends].map((p) => [p.user_id, p]));
      const worth = (p: Row) => 5 * (common.get(p.user_id) ?? 0) + (p.followers_count ?? 0) + (p.avatar_url ? 2 : 0) + (p.bio ? 2 : 0);
      const best = [...all.values()]
        .filter((p) => p.user_id !== userId && p.full_name?.trim() && !/^demo\b/i.test(p.full_name)
          && !circle!.following.has(p.user_id))
        .sort((a, b) => worth(b) - worth(a)).slice(0, 12);
      if (!best.length) return [];
      const companies = await rows<{ user_id: string; name: string }>(
        supabase.from("companies").select("user_id, name").in("user_id", best.map((p) => p.user_id)));
      return best.map((p) => ({
        id: p.user_id, name: p.full_name!.trim(), avatar: p.avatar_url, bio: p.bio,
        company: companies.find((c) => c.user_id === p.user_id)?.name ?? null, common: common.get(p.user_id) ?? 0,
      }));
    },
  });

/** How many posts others wrote since `newest`, looked up every minute. */
export const useFreshCount = (newest: string | undefined, userId: string) =>
  useQuery({
    queryKey: ["feed-fresh", newest],
    enabled: !!newest,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase.from("feed_posts").select("id", { count: "exact", head: true })
        .gt("created_at", newest!).neq("user_id", userId).neq("post_type", "event");
      if (error) throw error;
      return count ?? 0;
    },
  });

/** One post by its id, however old: what a shared link points to. */
export const useLinkedPost = (id: string | null) =>
  useQuery({
    queryKey: ["feed-post", id],
    enabled: !!id && /^[0-9a-f-]{36}$/i.test(id),
    queryFn: async () => (await complete(await rows<RawPost>(supabase.from("feed_posts").select(COLUMNS).eq("id", id!))))[0] ?? null,
  });

export const useSavedPosts = (userId: string) =>
  useQuery({
    queryKey: [SAVED, userId],
    enabled: !!userId,
    queryFn: async () => {
      const marks = await rows<{ created_at: string; feed_posts: RawPost | null }>(
        supabase.from("post_bookmarks").select(`created_at, feed_posts (${COLUMNS})`).eq("user_id", userId)
          .order("created_at", { ascending: false }).limit(200));
      return complete(marks.map((m) => m.feed_posts).filter((p): p is RawPost => !!p));
    },
  });

export const useOpenCohorts = () =>
  useQuery({
    queryKey: ["feed-cohorts"],
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<FeedCohort[]> => {
      const today = new Date().toISOString().slice(0, 10);
      const cohorts = await rows<FeedCohort & { accelerator_id: string | null }>(
        supabase.from("accelerator_cohorts")
          .select("id, name, description, application_deadline, funding_per_startup, equity_percentage, accelerator_id")
          .in("status", ["applications_open", "upcoming"])
          .or(`application_deadline.is.null,application_deadline.gte.${today}`)
          .limit(12));
      const ids = [...new Set(cohorts.map((c) => c.accelerator_id).filter((id): id is string => !!id))];
      const orgs = ids.length
        ? await rows<{ id: string; user_id: string; organization_name: string }>(
            supabase.from("accelerator_profiles").select("id, user_id, organization_name").or(`id.in.(${ids}),user_id.in.(${ids})`))
        : [];
      return cohorts.map((c) => ({
        ...c,
        org: orgs.find((o) => o.id === c.accelerator_id || o.user_id === c.accelerator_id)?.organization_name ?? "Startup Factory Hub",
      }));
    },
  });

type Older = InfiniteData<{ posts: FeedPost[]; next: string | undefined }>;

/** Everything a member can do to a post. Lists change at once and go back if the server says no. */
export function useFeedActions(userId: string) {
  const client = useQueryClient();
  const { toast } = useToast();
  const ft = useFeedText();
  const failed = () => toast({ title: ft("actionFailed"), variant: "destructive" });
  const patch = (id: string, change: (p: FeedPost) => FeedPost) => {
    const list = (posts?: FeedPost[]) => posts?.map((p) => (p.id === id ? change(p) : p));
    client.setQueryData<FeedPost[]>(FEED, list);
    client.setQueryData<FeedPost[]>([SAVED, userId], list);
    client.setQueryData<Older>([OLDER], (old) => old && { ...old, pages: old.pages.map((g) => ({ ...g, posts: list(g.posts)! })) });
    client.setQueryData<FeedPost | null>(["feed-post", id], (p) => (p ? change(p) : p));
  };
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: FEED }),
    client.invalidateQueries({ queryKey: [SAVED, userId] }),
    client.invalidateQueries({ queryKey: ["feed-post"] }),
    client.invalidateQueries({ queryKey: [OLDER] }),
  ]);
  const setLike = (id: string, on: boolean) =>
    patch(id, (p) => ({ ...p, likes: on ? [...p.likes.filter((u) => u !== userId), userId] : p.likes.filter((u) => u !== userId) }));
  const setSaved = (post: FeedPost, on: boolean) =>
    client.setQueryData<FeedPost[]>([SAVED, userId], (list) =>
      list && (on ? [post, ...list.filter((p) => p.id !== post.id)] : list.filter((p) => p.id !== post.id)));

  const like = async (post: FeedPost) => {
    const on = !post.likes.includes(userId);
    setLike(post.id, on);
    const { error } = on
      ? await supabase.from("post_likes").insert({ post_id: post.id, user_id: userId })
      : await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId);
    if (error) {
      setLike(post.id, !on);
      failed();
    }
  };
  const save = async (post: FeedPost, on: boolean) => {
    setSaved(post, on);
    const { error } = on
      ? await supabase.from("post_bookmarks").upsert({ post_id: post.id, user_id: userId }, { onConflict: "user_id,post_id", ignoreDuplicates: true })
      : await supabase.from("post_bookmarks").delete().eq("post_id", post.id).eq("user_id", userId);
    if (error) {
      setSaved(post, !on);
      failed();
    }
  };
  /** Resolves to whether it was sent, so a failed text is not lost. */
  const comment = async (post: FeedPost, content: string, parent: string | null = null) => {
    const { error } = await supabase.from("post_comments")
      .insert({ post_id: post.id, user_id: userId, content, parent_comment_id: parent });
    if (error) {
      failed();
      return false;
    }
    await refresh();
    return true;
  };
  const repost = async (post: FeedPost) => {
    const { error } = await supabase.from("feed_posts").insert({
      content: `Reposted: ${post.content}`, user_id: userId, post_type: "update", shared_post_id: post.id, media_urls: post.media_urls,
    });
    if (error) return failed();
    toast({ title: ft("reposted") });
    await refresh();
  };
  const remove = async (post: FeedPost) => {
    // Someone else's post can only be removed by an administrator, on the server.
    const { data, error } = post.user_id === userId
      ? await supabase.from("feed_posts").delete().eq("id", post.id).eq("user_id", userId).select("id")
      : await supabase.functions.invoke("admin-delete-feed-post", { body: { postId: post.id } });
    if (error || (data as { error?: string } | null)?.error || (Array.isArray(data) && !data.length)) return failed();
    toast({ title: ft("deleted") });
    await refresh();
  };
  const follow = async (id: string, on: boolean) => {
    const set = (now: boolean) => client.setQueryData<Circle>([CIRCLE, userId], (c) => {
      if (!c) return c;
      const following = new Set(c.following);
      if (now) following.add(id); else following.delete(id);
      return { ...c, following };
    });
    set(on);
    const { error } = on
      ? await supabase.from("follows").upsert({ follower_id: userId, following_id: id }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
      : await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", id);
    if (error) {
      set(!on);
      failed();
    }
  };
  return { like, save, comment, repost, remove, refresh, follow };
}
export type FeedActions = ReturnType<typeof useFeedActions>;

/* ── Picks: one vote for an entry of a ranking ─────────────────────────── */

export interface Picks {
  total: number;
  mine: string | null;
  counts: Record<string, number>;
}

/** null means that voting is not available, so nothing about it is shown. */
export function usePicks(postId: string | undefined, enabled: boolean) {
  const client = useQueryClient();
  const { toast } = useToast();
  const ft = useFeedText();
  const key = ["feed-picks", postId];
  const query = useQuery({
    queryKey: key,
    enabled: enabled && !!postId,
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<Picks | null> => {
      const { data, error } = await db.rpc("feed_pick_totals", { p_post_id: postId });
      if (error) return null;
      const list = data as { pick: number; votes: number; mine: boolean }[];
      return {
        total: list.reduce((n, r) => n + Number(r.votes), 0),
        mine: String(list.find((r) => r.mine)?.pick ?? "") || null,
        counts: Object.fromEntries(list.map((r) => [String(r.pick), Number(r.votes)])),
      };
    },
  });
  const vote = useMutation({
    mutationFn: async ({ userId, pick }: { userId: string; pick: string }) => {
      const { error } = await db.from("feed_picks")
        .upsert({ post_id: postId, user_id: userId, pick: Number(pick) }, { onConflict: "post_id,user_id" });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: () => toast({ title: ft("actionFailed"), variant: "destructive" }),
  });
  return { picks: query.data ?? null, vote };
}

/* ── Going to an event ─────────────────────────────────────────────────── */

export function useAttendance(event: FeedEvent | undefined, userId: string) {
  const client = useQueryClient();
  const { toast } = useToast();
  const ft = useFeedText();
  const key = ["feed-event", event?.id, userId];
  const paid = !!event?.is_paid && !!event.ticket_price_cents;
  const query = useQuery({
    queryKey: key,
    enabled: !!event && !!userId,
    queryFn: async () => {
      const [mine, going, ticket] = await Promise.all([
        rows<{ status: string }>(supabase.from("event_attendees").select("status").eq("event_id", event!.id).eq("user_id", userId)),
        supabase.from("event_attendees").select("id", { count: "exact", head: true }).eq("event_id", event!.id).eq("status", "going"),
        paid
          ? rows<{ id: string }>(supabase.from("event_payments").select("id").eq("event_id", event!.id).eq("user_id", userId).eq("payment_status", "paid"))
          : [],
      ]);
      if (going.error) throw going.error;
      return { going: mine[0]?.status === "going", count: going.count ?? 0, ticket: ticket.length > 0 };
    },
  });
  const answer = useMutation({
    mutationFn: async (going: boolean) => {
      const { error } = await supabase.from("event_attendees")
        .upsert({ event_id: event!.id, user_id: userId, status: going ? "going" : "declined" }, { onConflict: "event_id,user_id" });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: () => toast({ title: ft("actionFailed"), variant: "destructive" }),
  });
  const buy = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("create-event-payment", { body: { eventId: event!.id } });
      if (error || !data?.url) throw error ?? new Error("no payment page");
      window.location.href = data.url;
    },
    onError: () => toast({ title: ft("actionFailed"), variant: "destructive" }),
  });
  return { state: query.data, paid, answer, buy };
}

export const useIsAdmin = (userId: string) =>
  useQuery({
    queryKey: ["feed-admin", userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async () => (await rows(supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin"))).length > 0,
  }).data ?? false;

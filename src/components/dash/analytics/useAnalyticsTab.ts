import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { DashRole } from "../dashNav";
import { DAY, SPAN_DAYS, daysAgo, type Moment, type Reaction, type Signals } from "./analyticsData";

// Every row is the member's own, or public. A failed read is an error on
// screen, never a zero.

type Reply = { data: unknown; error: unknown };
async function rows<T>(query: PromiseLike<Reply>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as T[];
}

const PAGE = 1000;
/** All rows, a page at a time: the server hands out at most 1,000. */
async function all<T>(page: (from: number, to: number) => PromiseLike<Reply>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const got = await rows<T>(page(from, from + PAGE - 1));
    out.push(...got);
    if (got.length < PAGE) return out;
    // Better no figure than one that silently leaves rows out.
    if (from >= 49 * PAGE) throw new Error("too many rows to count in the browser");
  }
}

/** Ids travel in the address, which has a length limit. */
async function perPosts<T>(ids: string[], read: (some: string[]) => Promise<T[]>): Promise<T[]> {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) groups.push(ids.slice(i, i + 100));
  return (await Promise.all(groups.map(read))).flat();
}

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : NaN);

async function readSignals(user: User): Promise<Signals> {
  const me = user.id;
  const from = new Date(Date.now() - (SPAN_DAYS + 1) * DAY).toISOString();
  const now = new Date().toISOString();
  const mine = (a: string, b: string) => `${a}.eq.${me},${b}.eq.${me}`;

  type Dated = { created_at: string | null };
  const [views, follows, connections, messages, posts, bookings, pitches, sessions] = await Promise.all([
    all<Dated & { viewer_id: string | null }>((a, b) => supabase.from("profile_views").select("id, created_at, viewer_id")
      .eq("viewed_profile_id", me).gte("created_at", from).order("created_at").order("id").range(a, b)),
    all<Dated & { follower_id: string }>((a, b) => supabase.from("follows").select("id, created_at, follower_id")
      .eq("following_id", me).gte("created_at", from).order("created_at").order("id").range(a, b)),
    // Not limited in time: who is a connection today does not depend on the period.
    all<Dated & { requester_id: string; addressee_id: string }>((a, b) => supabase.from("connections")
      .select("id, created_at, requester_id, addressee_id").or(mine("requester_id", "addressee_id"))
      .eq("status", "accepted").order("created_at").order("id").range(a, b)),
    all<Dated & { sender_id: string; receiver_id: string }>((a, b) => supabase.from("messages")
      .select("id, created_at, sender_id, receiver_id").or(mine("sender_id", "receiver_id"))
      .gte("created_at", from).order("created_at").order("id").range(a, b)),
    all<Dated & { id: string; content: string | null }>((a, b) => supabase.from("feed_posts").select("id, created_at, content")
      .eq("user_id", me).order("created_at").order("id").range(a, b)),
    all<{ scheduled_at: string; host_id: string; booker_id: string | null }>((a, b) => supabase.from("calendar_bookings")
      .select("id, scheduled_at, host_id, booker_id").or(mine("host_id", "booker_id")).eq("status", "confirmed")
      .gte("scheduled_at", from).lte("scheduled_at", now).order("scheduled_at").order("id").range(a, b)),
    all<{ scheduled_date: string; startup_id: string; investor_id: string }>((a, b) => supabase.from("pitch_meetings")
      .select("id, scheduled_date, startup_id, investor_id").or(mine("startup_id", "investor_id"))
      .in("status", ["scheduled", "completed"]).gte("scheduled_date", from).lte("scheduled_date", now)
      .order("scheduled_date").order("id").range(a, b)),
    all<{ scheduled_at: string; mentor_id: string; mentee_id: string }>((a, b) => supabase.from("mentoring_sessions")
      .select("id, scheduled_at, mentor_id, mentee_id").or(mine("mentor_id", "mentee_id"))
      .in("status", ["scheduled", "completed"]).gte("scheduled_at", from).lte("scheduled_at", now)
      .order("scheduled_at").order("id").range(a, b)),
  ]);

  const ids = posts.map((p) => p.id);
  type Hit = Dated & { user_id: string; post_id: string };
  const [likes, comments, shares] = await Promise.all([
    perPosts(ids, (some) => all<Hit>((a, b) => supabase.from("post_likes").select("id, created_at, user_id, post_id")
      .in("post_id", some).neq("user_id", me).gte("created_at", from).order("created_at").order("id").range(a, b))),
    perPosts(ids, (some) => all<Hit>((a, b) => supabase.from("post_comments").select("id, created_at, user_id, post_id")
      .in("post_id", some).neq("user_id", me).gte("created_at", from).order("created_at").order("id").range(a, b))),
    perPosts(ids, (some) => all<Dated & { user_id: string; shared_post_id: string }>((a, b) => supabase.from("feed_posts")
      .select("id, created_at, user_id, shared_post_id").in("shared_post_id", some).neq("user_id", me)
      .gte("created_at", from).order("created_at").order("id").range(a, b))),
  ]);

  const other = (a: string | null, b: string | null) => (a === me ? b : a);
  const sent = new Set(messages.filter((m) => m.sender_id === me).map((m) => m.receiver_id));
  const got = messages.filter((m) => m.receiver_id === me && m.sender_id !== me);
  const hit = (kind: Reaction["kind"]) => (r: Dated & { user_id: string }, post: string): Reaction =>
    ({ kind, at: time(r.created_at), who: r.user_id, post });
  const clean = <T extends Moment>(list: T[]) => list.filter((m) => !Number.isNaN(m.at));
  const links = connections.map((c) => ({ at: time(c.created_at), who: other(c.requester_id, c.addressee_id) }));

  return {
    moments: {
      views: clean(views.map((v) => ({ at: time(v.created_at), who: v.viewer_id }))),
      followers: clean(follows.map((f) => ({ at: time(f.created_at), who: f.follower_id }))),
      connections: clean(links),
      reactions: clean([
        ...likes.map((l) => hit("likes")(l, l.post_id)),
        ...comments.map((c) => hit("comments")(c, c.post_id)),
        ...shares.map((s) => hit("shares")(s, s.shared_post_id)),
      ]),
      messages: clean(got.map((m) => ({ at: time(m.created_at), who: m.sender_id }))),
      meetings: clean([
        ...bookings.map((b) => ({ at: time(b.scheduled_at), who: other(b.host_id, b.booker_id) })),
        ...pitches.map((p) => ({ at: time(p.scheduled_date), who: other(p.startup_id, p.investor_id) })),
        ...sessions.map((s) => ({ at: time(s.scheduled_at), who: other(s.mentor_id, s.mentee_id) })),
      ]),
    },
    posts: posts.map((p) => ({ id: p.id, at: time(p.created_at), text: p.content ?? "" })),
    connected: new Set(links.flatMap((l) => (l.who ? [l.who] : []))),
    talked: new Set(got.map((m) => m.sender_id).filter((id) => sent.has(id))),
    since: time(user.created_at),
  };
}

/** Everything the tab draws, read once: changing the period costs no request. */
export const useSignals = (user: User | null | undefined) =>
  useQuery({
    queryKey: ["dash-analytics", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    refetchInterval: 120_000,
    queryFn: () => readSignals(user!),
  });

/* ── What each user type achieves ──────────────────────────────────────── */

export interface Outcome {
  key: string;
  format?: "money" | "hours" | "rating";
  /** One entry per thing that happened. `n` is what it adds; 1 when left out. */
  events: { at: number; n?: number }[];
}

const ACCEPTED = ["accepted", "approved"];

async function readMeetings(me: string, side: "startup_id" | "investor_id") {
  return all<{ created_at: string; status: string }>((a, b) => supabase.from("pitch_meetings")
    .select("id, created_at, status").eq(side, me).order("created_at").order("id").range(a, b));
}
const pitchOutcomes = (list: { created_at: string; status: string }[]): Outcome[] => [
  { key: "an.oPitches", events: list.map((p) => ({ at: time(p.created_at) })) },
  { key: "an.oPitchesAgreed", events: list.filter((p) => ["scheduled", "completed", "rescheduled"].includes(p.status)).map((p) => ({ at: time(p.created_at) })) },
];

async function readJobs(me: string): Promise<Outcome[]> {
  const sent = await all<{ created_at: string | null; status: string | null }>((a, b) => supabase.from("job_applications")
    .select("id, created_at, status").eq("user_id", me).order("created_at").order("id").range(a, b));
  return [
    { key: "an.oJobs", events: sent.map((j) => ({ at: time(j.created_at) })) },
    { key: "an.oJobsAnswered", events: sent.filter((j) => j.status && j.status !== "pending").map((j) => ({ at: time(j.created_at) })) },
  ];
}

async function readGuide(me: string): Promise<Outcome[]> {
  const now = Date.now();
  const [sessions, mentees] = await Promise.all([
    all<{ id: string; scheduled_at: string; status: string | null; duration_minutes: number | null }>((a, b) =>
      supabase.from("mentoring_sessions").select("id, scheduled_at, status, duration_minutes").eq("mentor_id", me)
        .order("scheduled_at").order("id").range(a, b)),
    all<{ created_at: string | null }>((a, b) => supabase.from("mentorship_relationships").select("id, created_at")
      .eq("mentor_id", me).in("status", ["active", "completed"]).order("created_at").order("id").range(a, b)),
  ]);
  const feedback = await perPosts(sessions.map((s) => s.id), (some) =>
    all<{ created_at: string | null; rating: number | null }>((a, b) => supabase.from("session_feedback")
      .select("id, created_at, rating").in("session_id", some).order("created_at").order("id").range(a, b)));
  const done = sessions.filter((s) => ["scheduled", "completed"].includes(s.status ?? "") && time(s.scheduled_at) <= now);
  return [
    { key: "an.oSessions", events: done.map((s) => ({ at: time(s.scheduled_at) })) },
    { key: "an.oHours", format: "hours", events: done.map((s) => ({ at: time(s.scheduled_at), n: (s.duration_minutes ?? 0) / 60 })) },
    { key: "an.oCancelled", events: sessions.filter((s) => ["cancelled", "no_show"].includes(s.status ?? "")).map((s) => ({ at: time(s.scheduled_at) })) },
    { key: "an.oMentees", events: mentees.map((m) => ({ at: time(m.created_at) })) },
    { key: "an.oRating", format: "rating", events: feedback.flatMap((f) => (f.rating ? [{ at: time(f.created_at), n: f.rating }] : [])) },
  ];
}

const OUTCOMES: Record<DashRole, (me: string) => Promise<Outcome[]>> = {
  startup: async (me) => {
    const [pitches, sent] = await Promise.all([
      readMeetings(me, "startup_id"),
      all<{ created_at: string | null; status: string | null }>((a, b) => supabase.from("cohort_applications")
        .select("id, created_at, status").eq("applicant_user_id", me).order("created_at").order("id").range(a, b)),
    ]);
    return [
      ...pitchOutcomes(pitches),
      { key: "an.oCohortsSent", events: sent.map((c) => ({ at: time(c.created_at) })) },
      { key: "an.oCohortsIn", events: sent.filter((c) => ACCEPTED.includes(c.status ?? "")).map((c) => ({ at: time(c.created_at) })) },
    ];
  },
  investor: async (me) => {
    const [pitches, held] = await Promise.all([
      readMeetings(me, "investor_id"),
      all<{ created_at: string | null; investment_date: string | null; amount: number }>((a, b) => supabase.from("investments")
        .select("id, created_at, investment_date, amount").eq("investor_id", me).order("created_at").order("id").range(a, b)),
    ]);
    const events = held.map((h) => ({ at: time(h.investment_date ?? h.created_at), n: h.amount || 0 }));
    return [
      ...pitchOutcomes(pitches),
      { key: "an.oInvestments", events: events.map(({ at }) => ({ at })) },
      { key: "an.oInvested", format: "money", events },
    ];
  },
  advisor: readGuide,
  mentor: readGuide,
  student: async (me) => {
    const [courses, jobs] = await Promise.all([
      all<{ completed_at: string | null; created_at: string | null; points_earned: number | null; watch_time_minutes: number | null }>((a, b) =>
        supabase.from("course_completions").select("id, completed_at, created_at, points_earned, watch_time_minutes")
          .eq("user_id", me).order("created_at").order("id").range(a, b)),
      readJobs(me),
    ]);
    const at = (c: (typeof courses)[number]) => time(c.completed_at ?? c.created_at);
    return [
      { key: "an.oCourses", events: courses.map((c) => ({ at: at(c) })) },
      { key: "an.oPoints", events: courses.map((c) => ({ at: at(c), n: c.points_earned ?? 0 })) },
      { key: "an.oStudyHours", format: "hours", events: courses.map((c) => ({ at: at(c), n: (c.watch_time_minutes ?? 0) / 60 })) },
      ...jobs,
    ];
  },
  accelerator: async (me) => {
    const profiles = await rows<{ id: string }>(supabase.from("accelerator_profiles").select("id").eq("user_id", me));
    const cohorts = profiles.length
      ? await rows<{ id: string }>(supabase.from("accelerator_cohorts").select("id").in("accelerator_id", profiles.map((p) => p.id)))
      : [];
    const ids = cohorts.map((c) => c.id);
    type App = { created_at: string | null; status: string | null; interview_date: string | null };
    const [inside, outside] = await Promise.all([
      perPosts(ids, (some) => all<App>((a, b) => supabase.from("cohort_applications").select("id, created_at, status, interview_date")
        .in("cohort_id", some).order("created_at").order("id").range(a, b))),
      perPosts(ids, (some) => all<App>((a, b) => supabase.from("public_cohort_applications").select("id, created_at, status, interview_date")
        .in("cohort_id", some).order("created_at").order("id").range(a, b))),
    ]);
    const apps = [...inside, ...outside];
    const only = (test: (app: App) => boolean) => apps.filter(test).map((app) => ({ at: time(app.created_at) }));
    return [
      { key: "an.oApps", events: only(() => true) },
      { key: "an.oAppsInterview", events: only((app) => !!app.interview_date || app.status === "interview_scheduled") },
      { key: "an.oAppsIn", events: only((app) => ACCEPTED.includes(app.status ?? "")) },
      { key: "an.oAppsWaiting", events: only((app) => !app.status || app.status === "pending") },
    ];
  },
  member: async (me) => {
    const [teams, jobs] = await Promise.all([
      all<{ requested_at: string; status: string }>((a, b) => supabase.from("company_members").select("id, requested_at, status")
        .eq("user_id", me).order("requested_at").order("id").range(a, b)),
      readJobs(me),
    ]);
    return [
      { key: "an.oTeams", events: teams.map((x) => ({ at: time(x.requested_at) })) },
      { key: "an.oTeamsIn", events: teams.filter((x) => x.status === "approved").map((x) => ({ at: time(x.requested_at) })) },
      ...jobs,
    ];
  },
};

export const useOutcomes = (userId: string | undefined, role: DashRole) =>
  useQuery({
    queryKey: ["dash-outcomes", userId, role],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: () => OUTCOMES[role](userId!),
  });

/** What an outcome came to between `from` and `from + days` days ago. A rating without votes is null. */
export function outcomeTotal(o: Outcome, from: number, days: number, now: number): number | null {
  const some = o.events.filter((e) => {
    const ago = daysAgo(e.at, now);
    return ago >= from && ago < from + days;
  });
  const sum = some.reduce((t, e) => t + (e.n ?? 1), 0);
  if (o.format === "rating") return some.length ? sum / some.length : null;
  return sum;
}

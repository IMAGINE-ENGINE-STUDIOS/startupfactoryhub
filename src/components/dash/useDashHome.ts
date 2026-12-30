import { useQuery } from "@tanstack/react-query";
import { brandProfile } from "@/lib/feedCategories";
import { supabase } from "@/integrations/supabase/client";
import { isMentorOffer } from "@/lib/mentorships";
import type { DashRole, DashTabId } from "./dashNav";

// Everything here is read from the member's own rows. A failed read is an
// error on screen, never a zero.

const DAY = 86_400_000;
const LIVE = { staleTime: 30_000, refetchInterval: 60_000 } as const;

type Reply = { data: unknown; error: unknown; count?: number | null };
async function rows<T>(query: PromiseLike<Reply>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as T[];
}
async function count(query: PromiseLike<Reply>): Promise<number> {
  const { count: n, error } = await query;
  if (error) throw error;
  return n ?? 0;
}
const HEAD = { count: "exact", head: true } as const;

/* ── Reach ─────────────────────────────────────────────────────────────── */

export type PulseKey = "views" | "followers" | "newConnections";
export interface PulseSeries {
  /** One count per day, oldest first, today last. */
  days: number[];
  total: number;
  before: number;
}

const PAGE = 1000;
type Stamped = { created_at: string | null };
/** All rows of a period; the server hands out at most 1,000 at a time. */
async function allStamps(page: (from: number, to: number) => PromiseLike<Reply>): Promise<number[]> {
  const out: number[] = [];
  for (let from = 0; from < 20 * PAGE; from += PAGE) {
    const got = await rows<Stamped>(page(from, from + PAGE - 1));
    got.forEach((r) => r.created_at && out.push(new Date(r.created_at).getTime()));
    if (got.length < PAGE) break;
  }
  return out;
}

export function toSeries(stamps: number[], now = Date.now()): PulseSeries {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const end = midnight.getTime();
  const days = Array<number>(30).fill(0);
  let before = 0;
  for (const at of stamps) {
    // Rounded up from the end of today, so 0 is today.
    const ago = Math.floor((end - 1 - at) / DAY);
    if (ago < 0) continue;
    if (ago < 30) days[29 - ago]++;
    else if (ago < 60) before++;
  }
  return { days, total: days.reduce((a, b) => a + b, 0), before };
}

export const useDashPulse = (userId?: string) =>
  useQuery({
    queryKey: ["dash-pulse", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<Record<PulseKey, PulseSeries>> => {
      const start = new Date(Date.now() - 60 * DAY);
      start.setHours(0, 0, 0, 0);
      const since = start.toISOString();
      const [views, followers, connections] = await Promise.all([
        allStamps((a, b) => supabase.from("profile_views").select("created_at")
          .eq("viewed_profile_id", userId!).gte("created_at", since).order("created_at").range(a, b)),
        allStamps((a, b) => supabase.from("follows").select("created_at")
          .eq("following_id", userId!).gte("created_at", since).order("created_at").range(a, b)),
        allStamps((a, b) => supabase.from("connections").select("created_at")
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`).eq("status", "accepted")
          .gte("created_at", since).order("created_at").range(a, b)),
      ]);
      return { views: toSeries(views), followers: toSeries(followers), newConnections: toSeries(connections) };
    },
  });

/* ── Agenda ────────────────────────────────────────────────────────────── */

export interface AgendaItem {
  id: string;
  kind: "booking" | "pitch" | "session" | "event";
  title: string | null;
  at: string;
  /** Where the member deals with it. */
  tab: DashTabId;
}

export const useDashAgenda = (userId?: string) =>
  useQuery({
    queryKey: ["dash-agenda", userId],
    enabled: !!userId,
    ...LIVE,
    queryFn: async () => {
      // A meeting that began in the last hour is still "next".
      const from = new Date(Date.now() - 3_600_000).toISOString();
      const [bookings, pitches, sessions, events] = await Promise.all([
        rows<{ id: string; host_id: string; booker_name: string; topic: string | null; scheduled_at: string }>(
          supabase.from("calendar_bookings").select("id, host_id, booker_name, topic, scheduled_at")
            .or(`host_id.eq.${userId},booker_id.eq.${userId}`).eq("status", "confirmed")
            .gte("scheduled_at", from).order("scheduled_at").limit(50)),
        rows<{ id: string; scheduled_date: string; company: { name: string } | null }>(
          supabase.from("pitch_meetings").select("id, scheduled_date, company:companies(name)")
            .or(`investor_id.eq.${userId},startup_id.eq.${userId}`).eq("status", "scheduled")
            .gte("scheduled_date", from).order("scheduled_date").limit(50)),
        rows<{ id: string; topic: string | null; scheduled_at: string }>(
          supabase.from("mentoring_sessions").select("id, topic, scheduled_at")
            .or(`mentor_id.eq.${userId},mentee_id.eq.${userId}`).eq("status", "scheduled")
            .gte("scheduled_at", from).order("scheduled_at").limit(50)),
        rows<{ id: string; title: string; start_date: string }>(
          supabase.from("events").select("id, title, start_date").eq("is_public", true)
            .gte("start_date", from).order("start_date").limit(5)),
      ]);
      const mine: AgendaItem[] = [
        ...bookings.map((b) => ({
          id: b.id, kind: "booking" as const, at: b.scheduled_at, tab: "calendar" as const,
          title: b.topic || (b.host_id === userId ? b.booker_name : null),
        })),
        ...pitches.map((p) => ({
          id: p.id, kind: "pitch" as const, at: p.scheduled_date, tab: "meetings" as const, title: p.company?.name ?? null,
        })),
        ...sessions.map((s) => ({
          id: s.id, kind: "session" as const, at: s.scheduled_at, tab: "meetings" as const, title: s.topic,
        })),
      ].sort((a, b) => a.at.localeCompare(b.at));
      const open: AgendaItem[] = events.map((e) => ({
        id: e.id, kind: "event", at: e.start_date, tab: "calendar", title: e.title,
      }));
      return { mine, open };
    },
  });

/* ── Waiting on the member ─────────────────────────────────────────────── */

export interface WaitingItem {
  key: string;
  n: number;
  to: DashTabId | "/messages";
}

export const useDashWaiting = (userId: string | undefined, role: DashRole) =>
  useQuery({
    queryKey: ["dash-waiting", userId, role],
    enabled: !!userId,
    ...LIVE,
    queryFn: async (): Promise<WaitingItem[]> => {
      const guide = role === "mentor" || role === "advisor";
      const zero = Promise.resolve(0);
      const [connections, bookings, pitches, mentorships, messages, team, applications] = await Promise.all([
        count(supabase.from("connections").select("id", HEAD).eq("addressee_id", userId!).eq("status", "pending")),
        count(supabase.from("calendar_bookings").select("id", HEAD).eq("host_id", userId!).eq("status", "pending")
          .gte("scheduled_at", new Date().toISOString())),
        count(supabase.from("pitch_meetings").select("id", HEAD).or(`investor_id.eq.${userId},startup_id.eq.${userId}`)
          .eq("status", "pending").or(`host_id.is.null,host_id.neq.${userId}`)),
        guide || role === "startup"
          ? rows<{ mentor_id: string; goals: string | null; initiated_by?: string | null }>(
              supabase.from("mentorship_relationships").select("*")
                .eq(guide ? "mentor_id" : "mentee_id", userId!).eq("status", "pending"))
              // Only what the other side sent.
              .then((all) => all.filter((m) => isMentorOffer(m) !== guide).length)
          : zero,
        count(supabase.from("messages").select("id", HEAD).eq("receiver_id", userId!).eq("read", false)),
        role === "startup"
          ? rows<{ id: string }>(supabase.from("companies").select("id").eq("user_id", userId!)).then((own) =>
              own.length
                ? count(supabase.from("company_members").select("id", HEAD)
                    .in("company_id", own.map((c) => c.id)).eq("status", "pending"))
                : 0)
          : zero,
        role === "accelerator" ? readCohorts(userId!).then((c) => c.pending) : zero,
      ]);
      const all: WaitingItem[] = [
        { key: "dash.wApplications", n: applications, to: "applications" },
        { key: "dash.wPitches", n: pitches, to: "meetings" },
        // Members have no Meetings tab; their bookings are in the calendar.
        { key: "dash.wBookings", n: bookings, to: role === "member" ? "calendar" : "meetings" },
        { key: "dash.wMentorships", n: mentorships, to: "meetings" },
        { key: "dash.wTeam", n: team, to: "profile" },
        { key: "dash.wConnections", n: connections, to: "network" },
        { key: "dash.wMessages", n: messages, to: "/messages" },
      ];
      return all.filter((w) => w.n > 0);
    },
  });

/* ── What each user type works on ──────────────────────────────────────── */

export interface Vital {
  key: string;
  value: number | null;
  format?: "money" | "percent" | "rating";
  to: DashTabId;
}

export type RolePanel =
  | { kind: "journey"; done: string[]; custom: { total: number; done: number } }
  | { kind: "holdings"; items: { id: string; name: string; invested: number; value: number }[] }
  | { kind: "mentees"; items: { id: string; name: string; company: string | null; avatar: string | null }[] }
  | { kind: "jobs"; items: { id: string; title: string; company: string | null; place: string | null }[] }
  | { kind: "cohorts"; items: { id: string; name: string; filled: number; places: number; status: string | null }[] }
  | { kind: "teams"; items: { id: string; name: string; logo: string | null; approved: boolean }[] };

export interface RoleData {
  /** The first three figures of the strip. Profile views are the fourth. */
  vitals: Vital[];
  panel: RolePanel;
}

const acceptedConnections = (userId: string) =>
  count(supabase.from("connections").select("id", HEAD)
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`).eq("status", "accepted"));

async function readCohorts(userId: string) {
  const [profile] = await rows<{ id: string }>(
    supabase.from("accelerator_profiles").select("id").eq("user_id", userId).limit(1));
  if (!profile) return { cohorts: [], pending: 0, startups: 0 };
  const cohorts = await rows<{
    id: string; name: string; status: string | null; current_startups: number | null; max_startups: number | null;
  }>(supabase.from("accelerator_cohorts").select("id, name, status, current_startups, max_startups")
    .eq("accelerator_id", profile.id).order("created_at", { ascending: false }));
  const ids = cohorts.map((c) => c.id);
  if (!ids.length) return { cohorts, pending: 0, startups: 0 };
  const [pending, outside, startups] = await Promise.all([
    count(supabase.from("cohort_applications").select("id", HEAD).in("cohort_id", ids).eq("status", "pending")),
    // Applications sent from the public page, by people without an account.
    count(supabase.from("public_cohort_applications").select("id", HEAD).in("cohort_id", ids).eq("status", "pending")),
    count(supabase.from("cohort_startups").select("id", HEAD).in("cohort_id", ids)),
  ]);
  return { cohorts, pending: pending + outside, startups };
}

async function readStartup(userId: string): Promise<RoleData> {
  const [steps, connections] = await Promise.all([
    rows<{ step_id: string; completed: boolean | null }>(
      supabase.from("roadmap_progress").select("step_id, completed").eq("user_id", userId)),
    acceptedConnections(userId),
  ]);
  const own = steps.filter((s) => s.step_id.startsWith("custom-"));
  const done = steps.filter((s) => s.completed && !s.step_id.startsWith("custom-")).map((s) => s.step_id);
  const custom = { total: own.length, done: own.filter((s) => s.completed).length };
  return {
    vitals: [
      { key: "dash.vJourney", value: Math.round(((done.length + custom.done) / (7 + custom.total)) * 100), format: "percent", to: "journey" },
      { key: "dash.connections", value: connections, to: "network" },
    ],
    panel: { kind: "journey", done, custom },
  };
}

async function readInvestor(userId: string): Promise<RoleData> {
  const held = await rows<{
    id: string; amount: number; company_id: string | null; equity_percentage: number | null;
    external_company_name: string | null; company: { name: string } | null;
  }>(supabase.from("investments")
    .select("id, amount, company_id, equity_percentage, external_company_name, company:companies(name)")
    .eq("investor_id", userId).eq("status", "active"));
  const ids = [...new Set(held.flatMap((h) => (h.company_id ? [h.company_id] : [])))];
  const valuations = ids.length
    ? await rows<{ company_id: string; valuation_amount: number }>(
        supabase.from("company_valuations").select("company_id, valuation_amount")
          .in("company_id", ids).order("valuation_date", { ascending: false }))
    : [];
  const latest = new Map<string, number>();
  valuations.forEach((v) => latest.has(v.company_id) || latest.set(v.company_id, v.valuation_amount));
  const items = held.map((h) => {
    const worth = h.company_id ? latest.get(h.company_id) : undefined;
    return {
      id: h.id,
      name: h.external_company_name || h.company?.name || "—",
      invested: h.amount || 0,
      // Without a later valuation, a holding is worth what was paid for it.
      value: worth && h.equity_percentage ? (worth * h.equity_percentage) / 100 : h.amount || 0,
    };
  }).sort((a, b) => b.value - a.value);
  const sum = (of: (i: (typeof items)[number]) => number) => items.reduce((t, i) => t + of(i), 0);
  return {
    vitals: [
      { key: "dash.vInvested", value: sum((i) => i.invested), format: "money", to: "portfolio" },
      { key: "dash.vValue", value: sum((i) => i.value), format: "money", to: "portfolio" },
      { key: "dash.vCompanies", value: new Set(held.map((h) => h.company_id ?? h.external_company_name)).size, to: "portfolio" },
    ],
    panel: { kind: "holdings", items },
  };
}

async function readGuide(userId: string): Promise<RoleData> {
  const month = new Date();
  month.setDate(1);
  month.setHours(0, 0, 0, 0);
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const [active, sessions, monthly] = await Promise.all([
    rows<{ id: string; mentee_id: string }>(
      supabase.from("mentorship_relationships").select("id, mentee_id").eq("mentor_id", userId).eq("status", "active")),
    rows<{ id: string }>(supabase.from("mentoring_sessions").select("id").eq("mentor_id", userId)
      .order("scheduled_at", { ascending: false }).limit(200)),
    count(supabase.from("mentoring_sessions").select("id", HEAD).eq("mentor_id", userId)
      .in("status", ["scheduled", "completed"])
      .gte("scheduled_at", month.toISOString()).lt("scheduled_at", next.toISOString())),
  ]);
  const people = active.map((a) => a.mentee_id);
  const [profiles, companies, feedback] = await Promise.all([
    people.length
      ? rows<{ user_id: string; full_name: string | null; avatar_url: string | null }>(
          supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", people))
      : [],
    people.length
      ? rows<{ user_id: string; name: string }>(supabase.from("companies").select("user_id, name").in("user_id", people))
      : [],
    sessions.length
      ? rows<{ rating: number | null }>(
          supabase.from("session_feedback").select("rating").in("session_id", sessions.map((s) => s.id)))
      : [],
  ]);
  const ratings = feedback.flatMap((f) => (f.rating ? [f.rating] : []));
  return {
    vitals: [
      { key: "dash.vMentees", value: active.length, to: "meetings" },
      { key: "dash.vSessions", value: monthly, to: "calendar" },
      { key: "dash.vRating", value: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null, format: "rating", to: "profile" },
    ],
    panel: {
      kind: "mentees",
      items: active.map((a) => {
        const who = profiles.find((p) => p.user_id === a.mentee_id);
        const company = companies.find((c) => c.user_id === a.mentee_id);
        return { id: a.id, name: who?.full_name || company?.name || "—", company: company?.name ?? null, avatar: who?.avatar_url ?? null };
      }),
    },
  };
}

async function readStudent(userId: string): Promise<RoleData> {
  const [courses, sent, jobs] = await Promise.all([
    rows<{ points_earned: number | null }>(
      supabase.from("course_completions").select("points_earned").eq("user_id", userId)),
    count(supabase.from("job_applications").select("id", HEAD).eq("user_id", userId)),
    rows<{ id: string; title: string; location: string | null; company: { name: string } | null }>(
      supabase.from("jobs").select("id, title, location, company:companies(name)").eq("status", "active")
        .order("created_at", { ascending: false }).limit(5)),
  ]);
  return {
    vitals: [
      { key: "dash.vCourses", value: courses.length, to: "learn" },
      { key: "dash.vPoints", value: courses.reduce((t, c) => t + (c.points_earned || 0), 0), to: "learn" },
      { key: "dash.vJobsSent", value: sent, to: "jobs" },
    ],
    panel: {
      kind: "jobs",
      items: jobs.map((j) => ({ id: j.id, title: j.title, company: j.company?.name ?? null, place: j.location })),
    },
  };
}

async function readAccelerator(userId: string): Promise<RoleData> {
  const { cohorts, pending, startups } = await readCohorts(userId);
  return {
    vitals: [
      { key: "dash.vSupported", value: startups, to: "cohorts" },
      { key: "dash.vPending", value: pending, to: "applications" },
      { key: "dash.vOpenCohorts", value: cohorts.filter((c) => c.status === "applications_open").length, to: "cohorts" },
    ],
    panel: {
      kind: "cohorts",
      items: cohorts.map((c) => ({
        id: c.id, name: c.name, status: c.status, filled: c.current_startups ?? 0, places: c.max_startups ?? 0,
      })),
    },
  };
}

async function readMember(userId: string): Promise<RoleData> {
  const [teams, connections] = await Promise.all([
    rows<{ id: string; status: string; company: { name: string; logo_url: string | null } | null }>(
      supabase.from("company_members").select("id, status, company:companies(name, logo_url)")
        .eq("user_id", userId).in("status", ["approved", "pending"]).order("created_at", { ascending: false })),
    acceptedConnections(userId),
  ]);
  return {
    vitals: [
      { key: "dash.vTeams", value: teams.filter((x) => x.status === "approved").length, to: "startups" },
      { key: "dash.connections", value: connections, to: "network" },
    ],
    panel: {
      kind: "teams",
      items: teams.map((x) => ({
        id: x.id, name: x.company?.name ?? "—", logo: x.company?.logo_url ?? null, approved: x.status === "approved",
      })),
    },
  };
}

const READERS: Record<DashRole, (userId: string) => Promise<RoleData>> = {
  startup: readStartup,
  investor: readInvestor,
  advisor: readGuide,
  mentor: readGuide,
  student: readStudent,
  accelerator: readAccelerator,
  member: readMember,
};

export const useDashRole = (userId: string | undefined, role: DashRole) =>
  useQuery({
    queryKey: ["dash-role", userId, role],
    enabled: !!userId,
    ...LIVE,
    queryFn: () => READERS[role](userId!),
  });

/* ── The platform around them ──────────────────────────────────────────── */

export const useDashFeed = () =>
  useQuery({
    queryKey: ["dash-feed"],
    staleTime: 60_000,
    queryFn: async () => {
      const posts = await rows<{ id: string; content: string; created_at: string; user_id: string }>(
        supabase.from("feed_posts").select("id, content, created_at, user_id").neq("content", "")
          .order("created_at", { ascending: false }).limit(4));
      const ids = [...new Set(posts.map((p) => p.user_id))];
      const people = ids.length
        ? await rows<{ user_id: string; full_name: string | null; avatar_url: string | null }>(
            supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", ids))
        : [];
      return posts.map((p) => {
        const found = people.find((x) => x.user_id === p.user_id);
        const who = brandProfile(p.user_id, found && { full_name: found.full_name ?? "", avatar_url: found.avatar_url ?? undefined });
        return { ...p, name: who?.full_name ?? "", avatar: who?.avatar_url ?? null };
      });
    },
  });

export interface Prediction {
  id: string;
  question: string;
  probability: number;
}

/** The Intelligence tab's own board. The server keeps it for a day. */
export const useDashPredictions = () =>
  useQuery({
    queryKey: ["dash-predictions"],
    staleTime: 10 * 60_000,
    retry: 1,
    queryFn: async (): Promise<Prediction[]> => {
      const { data, error } = await supabase.functions.invoke("genius-predictions", { body: { view: "board" } });
      if (error || !data || data.error) throw error ?? new Error("board failed");
      type Item = { id: string; question: string; genius: { probability: number } | null };
      const seen = new Set<string>();
      return ([data.featured, ...(data.questions ?? [])] as (Item | null)[]).flatMap((q) => {
        if (!q?.genius || seen.has(q.id)) return [];
        seen.add(q.id);
        return [{ id: q.id, question: q.question, probability: q.genius.probability }];
      }).slice(0, 4);
    },
  });

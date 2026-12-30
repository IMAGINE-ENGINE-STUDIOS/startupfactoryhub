import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { isMentorOffer } from "@/lib/mentorships";
import { fetchPeople, type Person } from "@/lib/people";

// Everything the Meetings and Calendar tabs show, for every user type.
// A failed read is an error on screen, never an empty list.

type Reply = { data: unknown; error: unknown };
async function rows<T>(query: PromiseLike<Reply>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as T[];
}

const MINUTE = 60_000;
const LIVE = { staleTime: 30_000, refetchInterval: 60_000, refetchOnMount: "always" } as const;

/* ── Meetings: bookings, pitches and sessions as one list ──────────────── */

export type MeetingKind = "booking" | "pitch" | "session";
/** Where a meeting stands for the member who looks at it. */
export type MeetingState = "answer" | "sent" | "upcoming" | "done" | "cancelled" | "unanswered";
export type PitchOutcome = "follow_up" | "maybe" | "committed" | "not_interested" | "passed";

export interface Meeting {
  id: string;
  kind: MeetingKind;
  state: MeetingState;
  /** The subject, or null when nobody wrote one. */
  title: string | null;
  start: Date;
  end: Date;
  minutes: number;
  /** The other side. */
  who: string | null;
  whoId: string | null;
  avatar: string | null;
  link: string | null;
  place: string | null;
  notes: string | null;
  hostId: string | null;
  /** The member asked for this booking and does not host it. */
  booked: boolean;
  outcome: PitchOutcome | null;
  /** Stars: what the member gave as mentee, or received as mentor. */
  rating: number | null;
  feedback: string | null;
  canRate: boolean;
  raw: Tables<"calendar_bookings"> | null;
}

function stateOf(status: string | null, mine: boolean, end: Date, now: number): MeetingState {
  if (status === "cancelled" || status === "declined") return "cancelled";
  const over = end.getTime() <= now;
  if (status === "pending" || status === "requested") return over ? "unanswered" : mine ? "sent" : "answer";
  return over || status === "completed" ? "done" : "upcoming";
}

async function readMeetings(me: string): Promise<Meeting[]> {
  type Pitch = Tables<"pitch_meetings"> & { company: { name: string; logo_url: string | null } | null };
  const [bookings, pitches, sessions] = await Promise.all([
    rows<Tables<"calendar_bookings">>(
      supabase.from("calendar_bookings").select("*").or(`host_id.eq.${me},booker_id.eq.${me}`)
        .order("scheduled_at", { ascending: false }).limit(500)),
    rows<Pitch>(
      supabase.from("pitch_meetings").select("*, company:companies(name, logo_url)")
        .or(`startup_id.eq.${me},investor_id.eq.${me}`).order("scheduled_date", { ascending: false }).limit(500)),
    rows<Tables<"mentoring_sessions">>(
      supabase.from("mentoring_sessions").select("*").or(`mentor_id.eq.${me},mentee_id.eq.${me}`)
        .order("scheduled_at", { ascending: false }).limit(500)),
  ]);
  const other = (a: string, b: string) => (a === me ? b : a);
  const [people, feedback] = await Promise.all([
    fetchPeople([
      ...bookings.map((b) => (b.host_id === me ? b.booker_id : b.host_id)),
      ...pitches.map((p) => other(p.startup_id, p.investor_id)),
      ...sessions.map((s) => other(s.mentor_id, s.mentee_id)),
    ]),
    sessions.length
      ? rows<{ session_id: string; rating: number | null; feedback_text: string | null; given_by: string }>(
          supabase.from("session_feedback").select("session_id, rating, feedback_text, given_by")
            .in("session_id", sessions.map((s) => s.id)))
      : [],
  ]);

  const now = Date.now();
  const times = (at: string, minutes: number | null) => {
    const start = new Date(at);
    const length = minutes || 30;
    return { start, minutes: length, end: new Date(start.getTime() + length * MINUTE) };
  };
  const nothing = { outcome: null, rating: null, feedback: null, canRate: false, booked: false, place: null, raw: null };

  return [
    ...bookings.map((b): Meeting => {
      const at = times(b.scheduled_at, b.duration_minutes);
      const booked = b.host_id !== me;
      const person = people.get((booked ? b.host_id : b.booker_id) ?? "");
      return {
        ...nothing, ...at, id: b.id, kind: "booking", state: stateOf(b.status, booked, at.end, now),
        title: b.topic, who: person?.full_name || (booked ? null : b.booker_name),
        whoId: booked ? b.host_id : b.booker_id, avatar: person?.avatar_url ?? null,
        link: b.meeting_type === "virtual" ? b.meeting_link : null,
        place: b.meeting_type === "virtual" ? null : b.location,
        notes: b.notes, hostId: b.host_id, booked, raw: b,
      };
    }),
    ...pitches.map((p): Meeting => {
      const at = times(p.scheduled_date, p.duration_minutes);
      const investor = p.investor_id === me;
      const whoId = other(p.startup_id, p.investor_id);
      const person = people.get(whoId);
      return {
        ...nothing, ...at, id: p.id, kind: "pitch", state: stateOf(p.status, p.host_id === me, at.end, now),
        title: p.company?.name ?? null, who: person?.full_name ?? null, whoId,
        avatar: (investor && p.company?.logo_url) || person?.avatar_url || null,
        link: p.meeting_link, notes: p.meeting_notes, hostId: p.host_id,
        outcome: (p.outcome as PitchOutcome | null) ?? null,
      };
    }),
    ...sessions.map((s): Meeting => {
      const at = times(s.scheduled_at, s.duration_minutes);
      const mentee = s.mentee_id === me;
      const whoId = other(s.mentor_id, s.mentee_id);
      const person = people.get(whoId);
      const state = stateOf(s.status, mentee, at.end, now);
      const given = feedback.find((f) => f.session_id === s.id && (f.given_by === me) === mentee);
      return {
        ...nothing, ...at, id: s.id, kind: "session", state,
        title: s.topic, who: person?.full_name ?? null, whoId, avatar: person?.avatar_url ?? null,
        link: s.meeting_link, notes: s.description || s.notes, hostId: s.host_id || s.mentor_id,
        rating: given?.rating ?? null, feedback: given?.feedback_text ?? null,
        canRate: mentee && state === "done" && !given,
      };
    }),
  ].sort((a, b) => a.start.getTime() - b.start.getTime());
}

export const useMeetings = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["dash-schedule", user?.id],
    enabled: !!user,
    ...LIVE,
    queryFn: () => readMeetings(user!.id),
  });
};

/* ── Mentorships ───────────────────────────────────────────────────────── */

export interface Mentorship {
  id: string;
  state: "answer" | "sent" | "active";
  /** The member is the mentor of this pair. */
  guiding: boolean;
  personId: string;
  person: Person | null;
  company: Tables<"companies"> | null;
  goals: string | null;
  notes: string | null;
  since: string | null;
  /** The accelerator that brought the two together. */
  program: string | null;
}

/** Mentor or advisor id → accelerator, for the startups the member owns. */
async function readPrograms(me: string): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const own = await rows<{ id: string }>(supabase.from("companies").select("id").eq("user_id", me));
  if (!own.length) return found;
  const places = await rows<{ id: string; cohort: { accelerator: { organization_name: string } | null } | null }>(
    supabase.from("cohort_startups")
      .select("id, cohort:accelerator_cohorts(accelerator:accelerator_profiles(organization_name))")
      .in("company_id", own.map((c) => c.id)));
  if (!places.length) return found;
  const ids = places.map((p) => p.id);
  const [mentors, advisors] = await Promise.all([
    rows<{ cohort_startup_id: string; mentor_id: string }>(supabase.from("startup_mentor_assignments")
      .select("cohort_startup_id, mentor_id").in("cohort_startup_id", ids).eq("status", "active")),
    rows<{ cohort_startup_id: string; advisor_id: string }>(supabase.from("startup_advisor_assignments")
      .select("cohort_startup_id, advisor_id").in("cohort_startup_id", ids).eq("status", "active")),
  ]);
  const name = (place: string) => places.find((p) => p.id === place)?.cohort?.accelerator?.organization_name;
  mentors.forEach((m) => { const n = name(m.cohort_startup_id); if (n) found.set(m.mentor_id, n); });
  advisors.forEach((a) => { const n = name(a.cohort_startup_id); if (n) found.set(a.advisor_id, n); });
  return found;
}

export const useMentorships = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["dash-mentorships", user?.id],
    enabled: !!user,
    ...LIVE,
    queryFn: async (): Promise<Mentorship[]> => {
      const me = user!.id;
      const pairs = await rows<Tables<"mentorship_relationships"> & { initiated_by?: string | null }>(
        supabase.from("mentorship_relationships").select("*").or(`mentor_id.eq.${me},mentee_id.eq.${me}`)
          .in("status", ["pending", "active"]).order("created_at", { ascending: false }));
      if (!pairs.length) return [];
      const mentees = pairs.filter((p) => p.mentor_id === me).map((p) => p.mentee_id);
      const [people, companies, programs] = await Promise.all([
        fetchPeople(pairs.map((p) => (p.mentor_id === me ? p.mentee_id : p.mentor_id))),
        mentees.length ? rows<Tables<"companies">>(supabase.from("companies").select("*").in("user_id", mentees)) : [],
        pairs.some((p) => p.mentee_id === me && p.status === "active") ? readPrograms(me) : new Map<string, string>(),
      ]);
      return pairs.map((p) => {
        const guiding = p.mentor_id === me;
        const personId = guiding ? p.mentee_id : p.mentor_id;
        // Only the side that did not send it may answer.
        const sent = isMentorOffer(p) === guiding;
        return {
          id: p.id, guiding, personId,
          state: p.status === "active" ? "active" : sent ? "sent" : "answer",
          person: people.get(personId) ?? null,
          company: companies.find((c) => c.user_id === personId) ?? null,
          goals: p.goals || null, notes: p.notes, since: p.start_date || p.created_at,
          program: guiding ? null : programs.get(personId) ?? null,
        };
      });
    },
  });
};

/* ── What the platform puts on the calendar ────────────────────────────── */

export type EventRow = Tables<"events"> & { profiles?: { full_name: string }; attendees: number };

export const useScheduleEvents = () =>
  useQuery({
    queryKey: ["dash-schedule-events"],
    staleTime: 60_000,
    refetchOnMount: "always",
    queryFn: async (): Promise<EventRow[]> => {
      const [events, counts] = await Promise.all([
        rows<Tables<"events">>(supabase.from("events").select("*").order("start_date").limit(1000)),
        // Registrations are only readable by the organizer; this returns totals.
        rows<{ event_id: string; total: number }>(supabase.rpc("event_registration_counts")),
      ]);
      const people = await fetchPeople(events.map((e) => e.organizer_id));
      const total = new Map(counts.map((c) => [c.event_id, c.total]));
      return events.map((e) => {
        const name = people.get(e.organizer_id)?.full_name;
        return { ...e, attendees: total.get(e.id) ?? 0, profiles: name ? { full_name: name } : undefined };
      });
    },
  });

export type CohortRow = Tables<"accelerator_cohorts"> & {
  accelerator: { organization_name: string; logo_url: string | null; external_link: string | null } | null;
};

export const useOpenCohorts = () =>
  useQuery({
    queryKey: ["dash-schedule-cohorts"],
    staleTime: 5 * MINUTE,
    queryFn: () => rows<CohortRow>(
      supabase.from("accelerator_cohorts")
        .select("*, accelerator:accelerator_profiles(organization_name, logo_url, external_link)")
        .in("status", ["applications_open", "in_progress", "upcoming"]).order("start_date")),
  });

export interface OpenHours {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

/** The weekly hours the member's booking page offers. */
export const useOpenHours = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["dash-schedule-hours", user?.id],
    enabled: !!user,
    staleTime: MINUTE,
    refetchOnMount: "always",
    queryFn: () => rows<OpenHours>(
      supabase.from("mentor_availability").select("day_of_week, start_time, end_time")
        .eq("mentor_id", user!.id).eq("is_available", true).order("start_time")),
  });
};

/** The member's public booking page, or null before they choose an address. */
export const useBookingPage = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["dash-schedule-page", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("calendar_booking_settings").select("*").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
};

export type BookingPage = Pick<Tables<"calendar_booking_settings">, "booking_slug" | "default_duration" | "buffer_minutes" | "is_booking_enabled">;

export function useSaveBookingPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (page: BookingPage) => {
      const { error } = await supabase.from("calendar_booking_settings").upsert({ ...page, user_id: user!.id }, { onConflict: "user_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: t("sched.link.saved") });
      return client.invalidateQueries({ queryKey: ["dash-schedule-page"] });
    },
    onError: (error: { code?: string }) => {
      console.error("Booking page was not saved:", error);
      toast({ title: t(error.code === "23505" ? "sched.link.taken" : "sched.failed"), variant: "destructive" });
    },
  });
}

/* ── Keeping it live ───────────────────────────────────────────────────── */

const KEYS = ["dash-schedule", "dash-mentorships", "dash-waiting", "dash-agenda"];

export function useRefreshSchedule() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all(KEYS.map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client],
  );
}

/** Mount once in a tab: other people's answers show up without a reload. */
export function useScheduleLive() {
  const { user } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshSchedule();
  const me = user?.id;
  useEffect(() => {
    if (!me) return;
    const on = { event: "*", schema: "public" } as const;
    const channel = supabase
      .channel(`dash-schedule-${me}`)
      .on("postgres_changes", { ...on, table: "calendar_bookings" }, refresh)
      .on("postgres_changes", { ...on, table: "pitch_meetings" }, refresh)
      .on("postgres_changes", { ...on, table: "mentoring_sessions" }, refresh)
      .on("postgres_changes", { ...on, table: "mentorship_relationships" }, refresh)
      .on("postgres_changes", { ...on, table: "events" }, () => client.invalidateQueries({ queryKey: ["dash-schedule-events"] }))
      .subscribe();
    window.addEventListener("sfh:bookings-changed", refresh);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("sfh:bookings-changed", refresh);
    };
  }, [me, refresh, client]);
}

/* ── Actions ───────────────────────────────────────────────────────────── */

const notify = (user_id: string | null, title: string, message: string, type: string) =>
  user_id ? supabase.from("notifications").insert({ user_id, title, message, type }) : null;

/** An update that row level security refuses changes nothing and reports no error. */
async function changed(query: PromiseLike<{ data: unknown[] | null; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw error;
  if (!data?.length) throw new Error("nothing was updated");
}

async function emailBooker(b: Tables<"calendar_bookings">, hostName: string, confirmed: boolean) {
  const at = new Date(b.scheduled_at);
  const { error } = await supabase.functions.invoke("send-booking-email", {
    body: {
      to: b.booker_email,
      bookerName: b.booker_name,
      hostName,
      date: at.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
      time: at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      duration: b.duration_minutes,
      meetingType: b.meeting_type,
      meetingLink: b.meeting_link || undefined,
      location: b.location || undefined,
      topic: b.topic || undefined,
      type: confirmed ? "booking_confirmed" : "booking_declined",
    },
  });
  if (error) console.warn("Could not send booking status email:", error);
}

const NOUN = { booking: "Meeting", pitch: "Pitch meeting", session: "Mentoring session" } as const;

export function useScheduleActions() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const refresh = useRefreshSchedule();
  const settle = {
    onSettled: () => refresh(),
    onError: (error: unknown) => {
      console.error("Schedule action failed:", error);
      toast({ title: t("sched.failed"), description: t("sched.failedBody"), variant: "destructive" });
    },
  };

  /** Accept, decline or call off a meeting. */
  const answer = useMutation({
    ...settle,
    mutationFn: async ({ meeting: m, to }: { meeting: Meeting; to: "accept" | "decline" | "cancel" }) => {
      const yes = to === "accept";
      if (m.kind === "booking") {
        if (m.booked) {
          // Only the host may change a booking directly.
          const { data, error } = await supabase.rpc("cancel_my_booking" as never, { p_booking: m.id } as never);
          if (error) throw error;
          if (!data) throw new Error("nothing was cancelled");
          return;
        }
        await changed(supabase.from("calendar_bookings").update({ status: yes ? "confirmed" : "cancelled" }).eq("id", m.id).select("id"));
        // The database itself notifies the booker inside the site.
        if (m.raw) await emailBooker(m.raw, user?.user_metadata?.full_name || "Host", yes);
        return;
      }
      const status = yes ? "scheduled" : to === "decline" && m.kind === "session" ? "declined" : "cancelled";
      await changed(
        m.kind === "pitch"
          ? supabase.from("pitch_meetings").update({ status }).eq("id", m.id).select("id")
          : supabase.from("mentoring_sessions").update({ status }).eq("id", m.id).select("id"));
      const word = yes ? "accepted" : to === "decline" ? "declined" : "cancelled";
      await notify(m.whoId, `${NOUN[m.kind]} ${word}`, `Your ${NOUN[m.kind].toLowerCase()} was ${word}.`, yes ? "success" : "info");
    },
    onSuccess: (_, { to }) => toast({ title: t(`sched.did.${to}`) }),
  });

  const answerMentorship = useMutation({
    ...settle,
    mutationFn: async ({ pair, accept }: { pair: Mentorship; accept: boolean }) => {
      await changed(supabase.from("mentorship_relationships")
        .update({ status: accept ? "active" : "declined", start_date: accept ? new Date().toISOString() : null })
        .eq("id", pair.id).select("id"));
      const what = pair.guiding ? "request" : "offer";
      await notify(
        pair.personId,
        `Mentorship ${what} ${accept ? "accepted" : "declined"}`,
        accept ? `Your mentorship ${what} was accepted. You can now schedule sessions.` : `Your mentorship ${what} was declined.`,
        accept ? "mentorship_accepted" : "mentorship_declined",
      );
    },
    onSuccess: (_, { accept }) => toast({ title: t(accept ? "sched.did.accept" : "sched.did.decline") }),
  });

  const setOutcome = useMutation({
    ...settle,
    mutationFn: ({ id, outcome }: { id: string; outcome: PitchOutcome | null }) =>
      changed(supabase.from("pitch_meetings").update({ outcome }).eq("id", id).select("id")),
  });

  return { answer, answerMentorship, setOutcome };
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { isVisibleCommunityProfile } from "@/lib/networkProfileVisibility";
import { fetchPeople, type Person } from "@/lib/people";
import { today } from "./kit";

export type Cohort = Tables<"accelerator_cohorts">;
export type Milestone = Tables<"startup_journey_milestones">;
type PlatformApplication = Tables<"cohort_applications"> & {
  startup: Pick<Tables<"companies">, "id" | "name" | "description" | "industry" | "stage" | "logo_url" | "website"> | null;
};
type PublicApplication = Tables<"public_cohort_applications">;

/** An application, whether the startup has an account here or wrote from the public page. */
export interface Application {
  id: string;
  outside: boolean;
  cohortId: string;
  name: string;
  logo: string | null;
  founder: string | null;
  email: string | null;
  phone: string | null;
  industry: string | null;
  stage: string | null;
  text: string | null;
  website: string | null;
  deck: string | null;
  video: string | null;
  status: string;
  appliedAt: string | null;
  interview: string | null;
  notes: string | null;
  checks: { incorporated: boolean | null; mvp: boolean | null; revenue: boolean | null } | null;
  answers: [question: string, answer: string][];
  /** The row as the meetings dialog expects it; only for startups with an account. */
  row: PlatformApplication | null;
}

export interface ProgramStartup extends Tables<"cohort_startups"> {
  company: Pick<Tables<"companies">,
    "id" | "name" | "description" | "industry" | "stage" | "logo_url" | "user_id" | "website" | "pitch_deck_url" | "team_size" | "founded_year" | "location"> | null;
  mentor_assignments: Tables<"startup_mentor_assignments">[];
  advisor_assignments: Tables<"startup_advisor_assignments">[];
  milestones: Milestone[];
}
export const startupName = (s: ProgramStartup) => s.company?.name || s.external_company_name || "–";
export const startupLogo = (s: ProgramStartup) => s.company?.logo_url ?? s.external_company_logo;
export const startupIndustry = (s: ProgramStartup) => s.company?.industry ?? s.external_company_industry;

const ALL = 1000;
const answersOf = (value: unknown): [string, string][] =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).filter(([, v]) => v !== null && v !== "" && typeof v !== "object").map(([k, v]) => [k.replace(/_/g, " "), String(v)])
    : [];

function fromPlatform(a: PlatformApplication): Application {
  return {
    id: a.id, outside: false, cohortId: a.cohort_id, name: a.startup?.name ?? "–", logo: a.startup?.logo_url ?? null,
    founder: null, email: null, phone: null, industry: a.startup?.industry ?? null, stage: a.startup?.stage ?? null,
    text: a.startup?.description ?? null, website: a.startup?.website ?? null, deck: a.pitch_deck_url, video: a.video_pitch_url,
    status: a.status ?? "pending", appliedAt: a.applied_at, interview: a.interview_date, notes: a.reviewer_notes,
    checks: null, answers: answersOf(a.application_answers), row: a,
  };
}
function fromPublic(a: PublicApplication): Application {
  return {
    id: a.id, outside: true, cohortId: a.cohort_id ?? "", name: a.startup_name, logo: null,
    founder: a.founder_name, email: a.email, phone: a.phone, industry: a.industry, stage: a.stage,
    text: a.why_applying, website: a.website, deck: a.pitch_deck_url, video: a.video_pitch_url,
    status: a.status ?? "pending", appliedAt: a.applied_at, interview: a.interview_date, notes: a.reviewer_notes,
    checks: { incorporated: a.is_incorporated, mvp: a.has_working_mvp, revenue: a.has_revenue }, answers: [], row: null,
  };
}

/** Everything the accelerator's own tabs read. Each list loads, fails and retries on its own. */
export function useAccelerator(userId?: string) {
  const cache = useQueryClient();
  const base = useQuery({
    queryKey: ["accelerator", "base", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: profile, error } = await supabase.from("accelerator_profiles").select("*").eq("user_id", userId!).maybeSingle();
      if (error) throw error;
      if (!profile) return { profile: null, cohorts: [] as Cohort[] };
      const cohorts = await supabase.from("accelerator_cohorts").select("*").eq("accelerator_id", profile.id).order("created_at", { ascending: false });
      if (cohorts.error) throw cohorts.error;
      return { profile, cohorts: cohorts.data };
    },
  });
  const ids = base.data?.cohorts.map((c) => c.id) ?? [];

  const applications = useQuery({
    queryKey: ["accelerator", "applications", ids],
    enabled: !!base.data,
    queryFn: async (): Promise<Application[]> => {
      if (!ids.length) return [];
      const [inside, outside] = await Promise.all([
        supabase.from("cohort_applications").select("*, startup:companies(id, name, description, industry, stage, logo_url, website)")
          .in("cohort_id", ids).order("applied_at", { ascending: false }).limit(ALL),
        supabase.from("public_cohort_applications").select("*").in("cohort_id", ids).order("applied_at", { ascending: false }).limit(ALL),
      ]);
      const failed = inside.error || outside.error;
      if (failed) throw failed;
      return [...inside.data!.map(fromPlatform), ...outside.data!.map(fromPublic)]
        .sort((a, b) => (b.appliedAt ?? "").localeCompare(a.appliedAt ?? ""));
    },
  });

  const startups = useQuery({
    queryKey: ["accelerator", "startups", ids],
    enabled: !!base.data,
    queryFn: async (): Promise<ProgramStartup[]> => {
      if (!ids.length) return [];
      const { data, error } = await supabase.from("cohort_startups").select(`
          *,
          company:companies(id, name, description, industry, stage, logo_url, user_id, website, pitch_deck_url, team_size, founded_year, location),
          mentor_assignments:startup_mentor_assignments(*),
          advisor_assignments:startup_advisor_assignments(*),
          milestones:startup_journey_milestones(*)
        `).in("cohort_id", ids).order("joined_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => {
    void cache.invalidateQueries({ queryKey: ["accelerator"] });
    void cache.invalidateQueries({ queryKey: ["dash-role"] });
    void cache.invalidateQueries({ queryKey: ["dash-waiting"] });
  };
  return { base, applications, startups, refresh };
}
export type Accelerator = ReturnType<typeof useAccelerator>;
export type AcceleratorProfile = Tables<"accelerator_profiles">;

/* ── Changes. Each throws when the database refuses it. ─────────────────── */

const must = async (write: PromiseLike<{ error: unknown }>) => {
  const { error } = await write;
  if (error) throw error;
};

export async function createCohort(profile: AcceleratorProfile, cohort: Omit<TablesInsert<"accelerator_cohorts">, "accelerator_id">): Promise<{ posted: boolean }> {
  const { data, error } = await supabase.from("accelerator_cohorts").insert({ ...cohort, accelerator_id: profile.id }).select().single();
  if (error) throw error;
  const post = await supabase.from("feed_posts").insert({
    user_id: profile.user_id,
    post_type: "cohort",
    content: `🚀 ${profile.organization_name} is launching ${data.name}! Apply now to join our accelerator program.`,
    cohort_data: {
      cohort_id: data.id, name: data.name, description: data.description, deadline: data.application_deadline,
      funding: data.funding_per_startup, equity: data.equity_percentage, industries: data.focus_industries,
      accelerator_name: profile.organization_name, accelerator_logo: profile.logo_url, accelerator_id: profile.id,
      application_url: `/cohorts/${data.id}/apply`,
    },
  });
  if (post.error) console.error("Error announcing the cohort:", post.error);
  return { posted: !post.error };
}
export const updateCohort = (id: string, change: TablesUpdate<"accelerator_cohorts">) =>
  must(supabase.from("accelerator_cohorts").update(change).eq("id", id).select("id").single());

export const updateApplication = (
  a: Application, userId: string, change: { status?: string; interview_date?: string | null; reviewer_notes?: string | null },
) => {
  const row = { ...change, ...(change.status ? { reviewed_at: new Date().toISOString() } : {}) };
  return must(a.outside
    ? supabase.from("public_cohort_applications").update(row).eq("id", a.id).select("id").single()
    : supabase.from("cohort_applications").update({ ...row, ...(change.status ? { reviewed_by: userId } : {}) }).eq("id", a.id).select("id").single());
};

/** Gives a startup with an account its place in the cohort. Answers with the payment page when the cohort has a fee. */
export async function acceptStartup(a: Application, cohort: Cohort, profile: AcceleratorProfile): Promise<{ paymentUrl?: string; paymentFailed?: boolean }> {
  const { row } = a;
  if (!row) throw new Error("Only startups with an account take a place");
  const funding = cohort.funding_per_startup ?? 0;
  const fee = cohort.enrollment_fee ?? 0;
  const place = await supabase.from("cohort_startups").insert({
    cohort_id: cohort.id, company_id: row.startup_id, funding_received: funding, equity_given: cohort.equity_percentage ?? 0,
    payment_status: fee > 0 ? "pending_payment" : "not_required",
  }).select("id").single();
  // 23505: it already has a place, for instance after being reconsidered.
  if (place.error && place.error.code !== "23505") throw place.error;
  await updateApplication(a, profile.user_id, { status: "accepted" });
  if (!place.data) return {};
  if (funding > 0) {
    // A database trigger adds it to the company's funding.
    const { error } = await supabase.from("investments").insert({
      investor_id: profile.user_id, company_id: row.startup_id, amount: funding, equity_percentage: cohort.equity_percentage,
      investment_date: today(), investment_round: "accelerator", source: "accelerator", notes: `Cohort: ${cohort.name}`,
    });
    if (error) console.error("Error recording the cohort's investment:", error);
  }
  if (fee <= 0) return {};
  const founder = await supabase.from("profiles").select("email").eq("user_id", row.applicant_user_id).maybeSingle();
  if (!founder.data?.email) return { paymentFailed: true };
  const { data, error } = await supabase.functions.invoke("cohort-payment", {
    body: {
      cohortStartupId: place.data.id, cohortId: cohort.id, startupEmail: founder.data.email, startupName: a.name, enrollmentFee: fee,
      acceleratorName: profile.organization_name, paymentType: cohort.payment_type || "one_time", durationMonths: cohort.payment_duration_months || 1,
    },
  });
  if (error || !data?.url) {
    console.error("Error creating the payment page:", error);
    return { paymentFailed: true };
  }
  return { paymentUrl: data.url };
}

/* Emails to people who applied from the public page. */
const AF_COHORT = "21bbf578-1347-43f8-bc56-d31fbd4af03d";
const isFundraising = (cohort?: Cohort) => cohort?.id === AF_COHORT || /accelerated fundraising/i.test(cohort?.name ?? "");
export type Email = "accepted" | "followup" | "noshow" | "final";

export async function sendEmail(kind: Email, a: Application, cohort?: Cohort) {
  const af = isFundraising(cohort);
  const interviewDate = a.interview
    ? new Date(a.interview).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).replace(/, (?=\d+:)/, " at ")
    : "";
  const person = { email: a.email, name: a.founder || "Founder", startupName: a.name || "your startup", cohortName: cohort?.name || (af ? "Accelerated Fundraising" : "MVP Program") };
  const [name, body] = {
    accepted: [af ? "send-af-acceptance-email" : "send-mvp-acceptance-email", { ...person, interviewDate, applicationId: a.id }],
    followup: [af ? "send-af-follow-up" : "send-mvp-payment-reminder", { ...person, applicationId: a.id }],
    noshow: [af ? "send-af-no-show-email" : "send-mvp-no-show-email", { ...person, template: "no-show", interviewDate }],
    final: ["send-notification-email", {
      to: a.email,
      title: `Final notice: ${a.name || "Your startup"} — confirm your MVP Program seat`,
      recipientName: a.founder || "Founder",
      type: "final-notice",
      message: `Your startup was accepted into ${person.cohortName}, but we still have no record of your registration. Confirm by ${new Date(Date.now() + 72 * 3_600_000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} or your place will be released to the next startup on the waitlist. Build your product at a fraction of the usual cost with an engineering and design team, mentorship, and our global network. Confirm your seat: https://startupfactoryhub.com/mvp-program. If cost is holding you back, contact info@startupfactoryhub.com about financial support.`,
    }],
  }[kind] as [string, Record<string, unknown>];
  await must(supabase.functions.invoke(name, { body }));
}

export const updateStartup = (id: string, change: TablesUpdate<"cohort_startups">) =>
  must(supabase.from("cohort_startups").update(change).eq("id", id).select("id").single());
export const removeStartup = (id: string) => must(supabase.from("cohort_startups").delete().eq("id", id));

export const addMilestone = (row: TablesInsert<"startup_journey_milestones">) => must(supabase.from("startup_journey_milestones").insert(row));
export const setMilestone = (id: string, status: string) =>
  must(supabase.from("startup_journey_milestones")
    .update({ status, completed_date: status === "completed" ? today() : null }).eq("id", id).select("id").single());

export type GuideRole = "mentor" | "advisor";
/** Someone who was taken off before comes back through the same row. */
export const assignGuide = (role: GuideRole, startupId: string, personId: string, area: string | null, by: string) =>
  must(role === "mentor"
    ? supabase.from("startup_mentor_assignments").upsert(
        { cohort_startup_id: startupId, mentor_id: personId, focus_area: area, assigned_by: by, status: "active", ended_at: null }, { onConflict: "cohort_startup_id,mentor_id" })
    : supabase.from("startup_advisor_assignments").upsert(
        { cohort_startup_id: startupId, advisor_id: personId, expertise_area: area, assigned_by: by, status: "active", ended_at: null }, { onConflict: "cohort_startup_id,advisor_id" }));
export const endGuide = (role: GuideRole, id: string) => {
  const change = { status: "ended", ended_at: new Date().toISOString() };
  return must(role === "mentor"
    ? supabase.from("startup_mentor_assignments").update(change).eq("id", id)
    : supabase.from("startup_advisor_assignments").update(change).eq("id", id));
};

/** Everyone who is a mentor or an advisor. user_roles only shows one's own row, so the roles come from a function. */
export const useGuides = (enabled: boolean) =>
  useQuery({
    queryKey: ["guides"],
    enabled,
    staleTime: 300_000,
    queryFn: async (): Promise<(Person & { role: GuideRole })[]> => {
      const people: Person[] = [];
      for (let from = 0; ; from += ALL) {
        const { data, error } = await supabase.from("profiles").select("user_id, full_name, avatar_url, bio")
          .order("full_name").range(from, from + ALL - 1);
        if (error) throw error;
        people.push(...(data as Person[]));
        if (data.length < ALL) break;
      }
      const { data: roles, error } = await supabase.rpc("get_user_roles_batch", { user_ids: people.map((p) => p.user_id) });
      if (error) throw error;
      return people.filter(isVisibleCommunityProfile).flatMap((p) => roles
        .filter((r) => r.user_id === p.user_id && (r.role === "mentor" || r.role === "advisor"))
        .map((r) => ({ ...p, role: r.role as GuideRole })));
    },
  });

export const useAssigned = (startups: ProgramStartup[] | undefined) => {
  const ids = (startups ?? []).flatMap((s) => [...s.mentor_assignments.map((m) => m.mentor_id), ...s.advisor_assignments.map((a) => a.advisor_id)]);
  return useQuery({ queryKey: ["accelerator", "people", ids], enabled: ids.length > 0, queryFn: () => fetchPeople(ids) });
};

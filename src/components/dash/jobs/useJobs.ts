import { useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPeople } from "@/lib/people";

export type Category = "full-time" | "part-time" | "contract" | "internship";
export type Status = "pending" | "accepted" | "rejected";

export interface Job {
  id: string;
  company_id: string;
  title: string;
  description: string;
  location: string | null;
  category: Category;
  job_type: string | null;
  duration: string | null;
  compensation_type: string | null;
  hourly_rate: number | null;
  salary_range_min: number | null;
  salary_range_max: number | null;
  is_task_based: boolean;
  external_application_url: string | null;
  created_at: string;
  experience_level: string | null;
  requirements: string[] | null;
  responsibilities: string[] | null;
  benefits: string[] | null;
  status: string;
  companies: { id: string; name: string; logo_url: string | null } | null;
}

export interface Applicant {
  id: string;
  job_id: string;
  /** Members apply inside the platform; guests through the public link. */
  guest: boolean;
  user_id: string | null;
  name: string | null;
  avatar: string | null;
  email: string | null;
  phone: string | null;
  letter: string | null;
  resume: string | null;
  status: Status;
  at: string;
}

export interface HiringTask { id: string; job_id: string; title: string; description: string | null; due_date: string | null; done: number; total: number }
export interface MyTask {
  id: string; completed: boolean; completed_at: string | null; time_spent_hours: number | null; notes: string | null;
  title: string; description: string | null; due_date: string | null; job: string | null; company: string | null;
}
export interface MyApplication { id: string; job_id: string; status: string; at: string; job: Job | null }

const JOB = "*, companies(id, name, logo_url)";
// Older posts used other words for the same three states.
const statusOf = (s: string): Status => (s === "accepted" || s === "hired" ? "accepted" : s === "rejected" ? "rejected" : "pending");

export function useJobs() {
  const { user } = useAuth();
  const me = user?.id;
  const qc = useQueryClient();
  const reload = useCallback(() => { qc.invalidateQueries({ queryKey: ["jobs-tab"] }); }, [qc]);

  const openings = useQuery({
    queryKey: ["jobs-tab", "openings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select(JOB).eq("status", "active").order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Job[];
    },
  });

  const mine = useQuery({
    queryKey: ["jobs-tab", "mine", me],
    enabled: !!me,
    queryFn: async () => {
      const [apps, tasks] = await Promise.all([
        supabase.from("job_applications").select(`id, job_id, status, created_at, jobs(${JOB})`).eq("user_id", me!).order("created_at", { ascending: false }),
        supabase.from("student_job_tasks")
          .select("id, completed, completed_at, time_spent_hours, notes, job_tasks(title, description, due_date, jobs(title, companies(name)))")
          .eq("student_id", me!).order("created_at", { ascending: false }),
      ]);
      if (apps.error) throw apps.error;
      if (tasks.error) throw tasks.error;
      return {
        applications: (apps.data as any[]).map((a): MyApplication => ({ id: a.id, job_id: a.job_id, status: a.status, at: a.created_at, job: a.jobs })),
        tasks: (tasks.data as any[])
          .filter((t) => t.job_tasks)
          .map((t): MyTask => ({
            id: t.id, completed: t.completed, completed_at: t.completed_at, time_spent_hours: t.time_spent_hours, notes: t.notes,
            title: t.job_tasks.title, description: t.job_tasks.description, due_date: t.job_tasks.due_date,
            job: t.job_tasks.jobs?.title ?? null, company: t.job_tasks.jobs?.companies?.name ?? null,
          }))
          .sort((a, b) => Number(a.completed) - Number(b.completed) || (a.due_date ?? "9").localeCompare(b.due_date ?? "9")),
      };
    },
  });

  const hiring = useQuery({
    queryKey: ["jobs-tab", "hiring", me],
    enabled: !!me,
    queryFn: async () => {
      const { data: company, error: companyError } = await supabase.from("companies").select("id, name")
        .eq("user_id", me!).order("created_at", { ascending: true }).limit(1).maybeSingle();
      if (companyError) throw companyError;
      if (!company) return { company: null, jobs: [] as Job[], applicants: [] as Applicant[], tasks: [] as HiringTask[] };
      const { data: rows, error } = await supabase.from("jobs").select(JOB).eq("company_id", company.id).order("created_at", { ascending: false });
      if (error) throw error;
      const jobs = rows as unknown as Job[];
      const ids = jobs.map((j) => j.id);
      if (!ids.length) return { company, jobs, applicants: [] as Applicant[], tasks: [] as HiringTask[] };
      const [members, guests, tasks] = await Promise.all([
        supabase.from("job_applications").select("*").in("job_id", ids).order("created_at", { ascending: false }),
        supabase.from("public_job_applications").select("*").in("job_id", ids).order("created_at", { ascending: false }),
        supabase.from("job_tasks").select("id, job_id, title, description, due_date, student_job_tasks(completed)").in("job_id", ids).order("created_at", { ascending: true }),
      ]);
      const failed = members.error || guests.error || tasks.error;
      if (failed) throw failed;
      const people = await fetchPeople(members.data!.map((a) => a.user_id));
      const { data: mails } = members.data!.length
        ? await supabase.from("profiles").select("user_id, email").in("user_id", members.data!.map((a) => a.user_id))
        : { data: [] };
      const mailOf = new Map((mails ?? []).map((m) => [m.user_id, m.email]));
      const applicants: Applicant[] = [
        ...members.data!.map((a) => ({
          id: a.id, job_id: a.job_id, guest: false, user_id: a.user_id, name: people.get(a.user_id)?.full_name ?? null, avatar: people.get(a.user_id)?.avatar_url ?? null,
          email: mailOf.get(a.user_id) ?? null, phone: null, letter: a.cover_letter, resume: a.resume_url, status: statusOf(a.status), at: a.created_at,
        })),
        ...guests.data!.map((a) => ({
          id: a.id, job_id: a.job_id, guest: true, user_id: null, name: a.applicant_name, avatar: null,
          email: a.applicant_email, phone: a.applicant_phone, letter: a.cover_letter, resume: a.resume_url, status: statusOf(a.status), at: a.created_at,
        })),
      ];
      return {
        company, jobs, applicants,
        tasks: (tasks.data as any[]).map((t): HiringTask => ({
          id: t.id, job_id: t.job_id, title: t.title, description: t.description, due_date: t.due_date,
          total: t.student_job_tasks.length, done: t.student_job_tasks.filter((s: any) => s.completed).length,
        })),
      };
    },
  });

  useEffect(() => {
    if (!me) return;
    const channel = supabase.channel(`jobs-tab-${me}`);
    for (const table of ["job_applications", "public_job_applications", "job_tasks", "student_job_tasks"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, reload);
    }
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [me, reload]);

  return { me, openings, mine, hiring, reload };
}

/** Answers an applicant. Throws when the database kept the old answer. */
export async function answerApplicant(a: Applicant, status: Status, job: Job) {
  const table = a.guest ? "public_job_applications" : "job_applications";
  const { data, error } = await supabase.from(table).update({ status }).eq("id", a.id).select("id");
  if (error) throw error;
  // Without permission the database changes no row and reports no error.
  if (!data?.length) throw new Error("The answer was not saved");
  if (status !== "accepted" || !a.guest || !a.email || !job.is_task_based) return { invited: false };
  // A guest needs an account before they can be given tasks.
  const token = crypto.randomUUID();
  const { error: inviteError } = await supabase.from("application_invitations").insert({
    application_id: a.id, applicant_email: a.email, invitation_token: token, expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
  });
  if (inviteError) throw inviteError;
  const { error: mailError } = await supabase.functions.invoke("send-application-invitation", {
    body: { email: a.email, token, applicationId: a.id, jobTitle: job.title, companyName: job.companies?.name },
  });
  if (mailError) throw mailError;
  return { invited: true };
}

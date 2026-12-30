import { useEffect, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { jobsTexts, type JobsKey } from "@/translations/jobs";
import { Face } from "../TabUI";
import { useTexts } from "../useTexts";
import type { Job } from "./useJobs";

/** How a job's facts are written, everywhere in the tab. */
export function useJobWords() {
  const { x, language } = useTexts(jobsTexts);
  const money = (n: number) => n.toLocaleString(language, { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });
  const known = (prefix: string, value: string | null) => {
    if (!value) return null;
    const key = `${prefix}.${value.toLowerCase().replace("on-site", "onsite").replace(/-level$/, "")}`;
    return key in jobsTexts.en ? x(key as JobsKey) : value;
  };
  return {
    x, language,
    category: (j: Job) => known("cat", j.category),
    mode: (j: Job) => known("mode", j.job_type),
    level: (j: Job) => known("level", j.experience_level),
    pay: (j: Job) => {
      if (j.compensation_type === "unpaid") return x("payUnpaid");
      if (j.compensation_type === "equity") return x("payEquity");
      const hourly = j.compensation_type === "hourly";
      const low = hourly && j.hourly_rate ? j.hourly_rate : j.salary_range_min;
      const high = hourly && j.hourly_rate ? null : j.salary_range_max;
      if (!low && !high) return null;
      const amount = low && high && low !== high ? `${money(low)} - ${money(high)}` : !low ? x("payUpTo", { x: money(high!) }) : money(low);
      return x(hourly ? "perHour" : "perYear", { x: amount });
    },
    date: (iso: string) => new Date(iso).toLocaleDateString(language, { day: "numeric", month: "short", year: "numeric" }),
  };
}

const ALLOWED = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

function Apply({ job, onDone, onCancel }: { job: Job; onDone: () => void; onCancel: () => void }) {
  const { x } = useTexts(jobsTexts);
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ name: string; email: string; resume: string | null } | null>(null);
  const [resume, setResume] = useState<{ url: string; name: string } | null>(null);
  const [letter, setLetter] = useState("");
  const [busy, setBusy] = useState<"upload" | "send" | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, email, resume_url").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      setProfile({ name: data?.full_name || "", email: data?.email || user.email || "", resume: data?.resume_url || null });
    });
  }, [user]);

  const upload = async (file?: File) => {
    if (!file || !user) return;
    if (!ALLOWED.includes(file.type)) return void toast.error(x("resumeType"));
    if (file.size > 10 * 1024 * 1024) return void toast.error(x("resumeSize"));
    setBusy("upload");
    const path = `${user.id}/application_resume_${Date.now()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("public-resumes").upload(path, file);
    setBusy(null);
    if (error) return void toast.error(x("failed"));
    setResume({ url: supabase.storage.from("public-resumes").getPublicUrl(path).data.publicUrl, name: file.name });
  };

  const send = async () => {
    if (!user) return;
    setBusy("send");
    const { error } = await supabase.from("job_applications").insert({
      job_id: job.id, user_id: user.id, status: "pending", cover_letter: letter.trim() || null, resume_url: resume?.url ?? profile?.resume ?? null,
    });
    setBusy(null);
    // 23505: they had already applied.
    if (error && error.code !== "23505") return void toast.error(x("failed"));
    toast.success(x("appliedToast", { x: job.companies?.name ?? job.title }));
    onDone();
  };

  const current = resume?.url ?? profile?.resume;
  return (
    <form className="mt-6 border-t border-border pt-6" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <h3 className="tab-title text-lg">{x("applyTitle")}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{profile ? x("applyAs", { x: [profile.name, profile.email].filter(Boolean).join(", ") }) : "\u00A0"}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <FileText aria-hidden="true" className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
        <span className="min-w-0 flex-1 break-words">
          {resume ? resume.name : profile?.resume ? x("resumeProfile") : x("resumeNone")}
          {current && <> <a className="dash-link ms-2" href={current} target="_blank" rel="noreferrer">{x("view")}</a></>}
        </span>
        <Button asChild size="sm" variant="outline">
          <label className="cursor-pointer">
            {x(busy === "upload" ? "uploading" : current ? "resumeOther" : "resumeUpload")}
            <input type="file" accept=".pdf,.doc,.docx" className="sr-only" disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </Button>
      </div>
      <label className="mt-5 block text-sm font-medium" htmlFor="job-letter">{x("letter")}</label>
      <Textarea id="job-letter" className="mt-2" rows={5} value={letter} onChange={(e) => setLetter(e.target.value)} placeholder={x("letterHint")} />
      <div className="mt-5 flex gap-2">
        <Button type="submit" disabled={!!busy || !profile}>{x(busy === "send" ? "sending" : "send")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{x("cancel")}</Button>
      </div>
    </form>
  );
}

export function JobDetail({ job, applied, own, onApply, onApplied, onManage }: {
  job: Job;
  applied: boolean;
  own: boolean;
  /** Says whether this member may apply. */
  onApply: () => boolean;
  onApplied: () => void;
  onManage: () => void;
}) {
  const { x, category, mode, level, pay, date } = useJobWords();
  const [applying, setApplying] = useState(false);
  useEffect(() => setApplying(false), [job.id]);
  const facts = ([
    ["pay", pay(job) ?? x("payNone")], ["type", category(job)], ["place", [job.location, mode(job)].filter(Boolean).join(", ")],
    ["level", level(job)], ["duration", job.duration], ["posted", date(job.created_at)],
  ] as [JobsKey, string | null][]).filter(([, v]) => v);
  const url = job.external_application_url;
  return (
    <article>
      <div className="flex items-start gap-4">
        <Face name={job.companies?.name ?? job.title} src={job.companies?.logo_url} className="h-14 w-14" />
        <div className="min-w-0">
          <h2 className="tab-title break-words text-2xl leading-tight">{job.title}</h2>
          <p className="mt-1 text-muted-foreground">{job.companies?.name}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {own ? <Button onClick={onManage}>{x("manage")}</Button>
          : applied ? <p className="tab-good font-semibold">{x("applied")}</p>
          : url && /^https?:\/\//i.test(url) ? <Button asChild><a href={url} target="_blank" rel="noreferrer">{x("applySite")}<ExternalLink className="ms-2 h-4 w-4" /></a></Button>
          : !applying && <Button onClick={() => { if (onApply()) setApplying(true); }}>{x("apply")}</Button>}
      </div>
      {applying && !applied && <Apply job={job} onDone={onApplied} onCancel={() => setApplying(false)} />}
      <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-6 sm:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted-foreground">{x(k)}</dt><dd className="mt-1 break-words text-sm font-semibold">{v}</dd></div>
        ))}
      </dl>
      <p className="mt-6 max-w-[68ch] whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">{job.description}</p>
      {job.is_task_based && <p className="mt-4 text-sm text-muted-foreground">{x("taskBased")}</p>}
      {(["responsibilities", "requirements", "benefits"] as const).map((k) => !!job[k]?.length && (
        <section key={k} className="mt-7">
          <h3 className="tab-title text-base">{x(k)}</h3>
          <ul className="mt-3 max-w-[68ch] list-disc space-y-1.5 ps-5 text-[0.9375rem] leading-relaxed marker:text-primary">
            {job[k]!.map((line, i) => <li key={i}>{line.replace(/^[•\-*]\s*/, "")}</li>)}
          </ul>
        </section>
      ))}
    </article>
  );
}

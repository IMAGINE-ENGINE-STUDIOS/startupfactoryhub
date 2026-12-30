import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { jobsTexts, type JobsKey } from "@/translations/jobs";
import { useTexts } from "../useTexts";
import type { Job } from "./useJobs";

const lines = (v: FormDataEntryValue | null) => {
  const out = String(v ?? "").split("\n").map((l) => l.replace(/^\s*[•\-*]\s*/, "").trim()).filter(Boolean);
  return out.length ? out : null;
};

const SELECT = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";

/** Writes a new job post, or changes one. */
export default function JobForm({ companyId, job, onClose, onSaved }: { companyId: string; job?: Job; onClose: () => void; onSaved: () => void }) {
  const { x } = useTexts(jobsTexts);
  const [pay, setPay] = useState(job?.compensation_type ?? "salary");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (k: string) => String(form.get(k) ?? "").trim() || null;
    const number = (k: string) => (text(k) ? Number(text(k)) : null);
    const min = number("min"), max = number("max");
    if (min && max && min > max) return void toast.error(x("payOrder"));
    setBusy(true);
    const row = {
      title: text("title")!, description: text("description")!, location: text("location"),
      category: text("category") as Job["category"], job_type: text("mode"), experience_level: text("level"), duration: text("duration"),
      compensation_type: pay, salary_range_min: min, salary_range_max: max,
      hourly_rate: pay === "hourly" && min && !max ? min : null,
      is_task_based: form.get("tasks") === "on",
      requirements: lines(form.get("requirements")), responsibilities: lines(form.get("responsibilities")), benefits: lines(form.get("benefits")),
      external_application_url: text("url"),
    };
    const { error } = job
      ? await supabase.from("jobs").update(row).eq("id", job.id)
      : await supabase.from("jobs").insert([{ ...row, company_id: companyId, status: "active" }]);
    setBusy(false);
    if (error) {
      console.error("Error saving job:", error);
      return void toast.error(x("failed"));
    }
    toast.success(x(job ? "saved" : "posted_"));
    onSaved();
  };

  const field = (name: string, label: JobsKey, node: React.ReactNode, className = "") => (
    <div className={className}><label htmlFor={`job-${name}`} className="mb-1.5 block text-sm font-medium">{x(label)}</label>{node}</div>
  );
  const input = (name: string, label: JobsKey, value: string | number | null | undefined, more: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    field(name, label, <Input id={`job-${name}`} name={name} defaultValue={value ?? ""} {...more} />);
  const select = (name: string, label: JobsKey, value: string | null | undefined, options: [string, JobsKey][], none?: boolean) =>
    field(name, label, (
      <select id={`job-${name}`} name={name} defaultValue={value ?? ""} className={SELECT}>
        {none && <option value="">{x("unsaid")}</option>}
        {value && !options.some(([v]) => v === value) && <option value={value}>{value}</option>}
        {options.map(([v, k]) => <option key={v} value={v}>{x(k)}</option>)}
      </select>
    ));
  const area = (name: "requirements" | "responsibilities" | "benefits") =>
    field(name, name, <Textarea id={`job-${name}`} name={name} rows={3} defaultValue={job?.[name]?.join("\n") ?? ""} placeholder={x("onePerLine")} />);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="tab-dialog max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="tab-title text-xl">{x(job ? "editTitle" : "postTitle")}</DialogTitle>
          <DialogDescription>{x("postText")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          {input("title", "fTitle", job?.title, { required: true, maxLength: 140 })}
          {field("description", "fDescription", <Textarea id="job-description" name="description" rows={5} required defaultValue={job?.description ?? ""} />)}
          <div className="grid gap-5 sm:grid-cols-2">
            {select("category", "type", job?.category ?? "full-time", [["full-time", "cat.full-time"], ["part-time", "cat.part-time"], ["contract", "cat.contract"], ["internship", "cat.internship"]])}
            {input("duration", "fDuration", job?.duration)}
            {select("mode", "fMode", job ? job.job_type?.replace("onsite", "on-site") : "remote", [["remote", "mode.remote"], ["hybrid", "mode.hybrid"], ["on-site", "mode.onsite"]], true)}
            {input("location", "place", job?.location)}
            {select("level", "level", job?.experience_level?.replace(/^(entry|mid)$/, "$1-level"), [["entry-level", "level.entry"], ["junior", "level.junior"], ["mid-level", "level.mid"], ["senior", "level.senior"], ["lead", "level.lead"], ["executive", "level.executive"]], true)}
            {field("pay", "pay", (
              <select id="job-pay" value={pay} onChange={(e) => setPay(e.target.value)} className={SELECT}>
                {([["salary", "pay.salary"], ["hourly", "pay.hourly"], ["equity", "payEquity"], ["unpaid", "payUnpaid"]] as [string, JobsKey][]).map(([v, k]) => <option key={v} value={v}>{x(k)}</option>)}
              </select>
            ))}
            {(pay === "salary" || pay === "hourly") && (
              <>
                {input("min", pay === "hourly" ? "fMinHour" : "fMinYear", job?.salary_range_min ?? job?.hourly_rate, { type: "number", min: 0, step: "any" })}
                {input("max", pay === "hourly" ? "fMaxHour" : "fMaxYear", job?.salary_range_max, { type: "number", min: 0, step: "any" })}
              </>
            )}
          </div>
          {area("responsibilities")}
          {area("requirements")}
          {area("benefits")}
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="tasks" defaultChecked={job?.is_task_based} className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" />
            <span><span className="font-medium">{x("fTasks")}</span><span className="block text-muted-foreground">{x("fTasksHint")}</span></span>
          </label>
          {input("url", "fUrl", job?.external_application_url, { type: "url", placeholder: "https://" })}
          <Button type="submit" disabled={busy}>{x(job ? "save" : "post")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

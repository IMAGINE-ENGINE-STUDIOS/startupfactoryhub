import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Eye, EyeOff, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Meter, Panel, PanelLink } from "../DashUI";
import { Blank, DeleteButton, Face, IconButton } from "../TabUI";
import JobForm from "./JobForm";
import { useJobWords } from "./JobDetail";
import { answerApplicant, type Applicant, type HiringTask, type Job, type Status } from "./useJobs";

const COLUMNS: Status[] = ["pending", "accepted", "rejected"];

function ApplicantCard({ a, job, onChanged }: { a: Applicant; job: Job; onChanged: () => void }) {
  const { x, date } = useJobWords();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const name = a.name || x("noName");
  const answer = async (status: Status) => {
    setBusy(true);
    try {
      const { invited } = await answerApplicant(a, status, job);
      toast.success(invited ? x("invited", { x: a.email! }) : x(status === "accepted" ? "didAccept" : status === "rejected" ? "didReject" : "didReturn", { x: name }));
    } catch (e) {
      console.error("Error answering applicant:", e);
      toast.error(x("failed"));
    } finally {
      setBusy(false);
      onChanged();
    }
  };
  return (
    <li className="border-t border-border py-4 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <Face name={name} src={a.avatar} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          {a.user_id
            ? <Link to={`/u/${a.user_id}`} className="block truncate text-sm font-semibold hover:underline hover:underline-offset-4">{name}</Link>
            : <p className="truncate text-sm font-semibold">{name}</p>}
          <p className="text-sm text-muted-foreground">{[a.guest && x("guest"), date(a.at)].filter(Boolean).join(", ")}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {a.email && <a className="dash-link break-all" href={`mailto:${a.email}`}>{a.email}</a>}
        {a.phone && <a className="dash-link" href={`tel:${a.phone.replace(/[^\d+]/g, "")}`}>{a.phone}</a>}
        {a.resume && /^https?:\/\//i.test(a.resume) && <a className="dash-link" href={a.resume} target="_blank" rel="noreferrer">{x("resume")}</a>}
      </div>
      {a.letter && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-2 block w-full text-start text-sm leading-relaxed text-muted-foreground hover:text-foreground">
          <span className={open ? "whitespace-pre-wrap break-words" : "line-clamp-3 break-words"}>{a.letter}</span>
        </button>
      )}
      <div className="mt-3 flex gap-1">
        {a.status !== "accepted" && <Button size="sm" disabled={busy} onClick={() => answer("accepted")}>{x("accept")}</Button>}
        {a.status !== "rejected" && <Button size="sm" variant="ghost" disabled={busy} onClick={() => answer("rejected")}>{x("reject")}</Button>}
        {a.status !== "pending" && <Button size="sm" variant="ghost" disabled={busy} onClick={() => answer("pending")}>{x("reopenAnswer")}</Button>}
      </div>
    </li>
  );
}

function Tasks({ job, tasks, onChanged }: { job: Job; tasks: HiringTask[]; onChanged: () => void }) {
  const { x, date } = useJobWords();
  const [adding, setAdding] = useState(false);
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const due = String(form.get("due") ?? "");
    const { error } = await supabase.from("job_tasks").insert({
      job_id: job.id, title: String(form.get("title")).trim(), description: String(form.get("description") ?? "").trim() || null,
      // Noon, so the day is the same in every time zone of the Americas and Europe.
      due_date: due ? `${due}T12:00:00Z` : null,
    });
    if (error) return void toast.error(x("failed"));
    toast.success(x("taskAdded"));
    setAdding(false);
    onChanged();
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("job_tasks").delete().eq("id", id);
    if (error) toast.error(x("failed"));
    onChanged();
  };
  return (
    <Panel title={x("tasks")} action={!adding && <PanelLink onClick={() => setAdding(true)}>{x("taskAdd")}</PanelLink>} className="mb-px">
      {adding && (
        <form onSubmit={add} className="mb-5 grid gap-3 md:grid-cols-[2fr_3fr_auto_auto]">
          <Input name="title" required placeholder={x("taskTitle")} aria-label={x("taskTitle")} />
          <Input name="description" placeholder={x("taskDescription")} aria-label={x("taskDescription")} />
          <Input name="due" type="date" aria-label={x("due")} title={x("due")} />
          <span className="flex gap-1"><Button type="submit">{x("taskSave")}</Button><Button type="button" variant="ghost" onClick={() => setAdding(false)}>{x("cancel")}</Button></span>
        </form>
      )}
      {tasks.length ? (
        <ul>
          {tasks.map((t) => (
            <li key={t.id}>
              <div className="dash-row flex-wrap">
                <div className="min-w-[12rem] flex-1">
                  <p className="break-words text-sm font-semibold">{t.title}</p>
                  {t.description && <p className="break-words text-sm text-muted-foreground">{t.description}</p>}
                  {t.due_date && <p className="text-sm text-muted-foreground">{x("dueOn", { x: date(t.due_date) })}</p>}
                </div>
                <div className="w-40">
                  <p className="mb-1.5 text-xs tabular-nums text-muted-foreground">{t.total ? x("doneOf", { a: t.done, b: t.total }) : x("nobodyYet")}</p>
                  <Meter share={t.total ? t.done / t.total : 0} cells={20} />
                </div>
                <DeleteButton label={x("taskDelete")} confirm={x("sure")} onDelete={() => remove(t.id)} />
              </div>
            </li>
          ))}
        </ul>
      ) : !adding && <p className="text-sm text-muted-foreground">{x("tasksNone")}</p>}
    </Panel>
  );
}

export default function Hiring({ company, jobs, applicants, tasks, jobId, onJob, onChanged, onProfile }: {
  company: { id: string; name: string } | null;
  jobs: Job[];
  applicants: Applicant[];
  tasks: HiringTask[];
  jobId: string | null;
  onJob: (id: string | null) => void;
  onChanged: () => void;
  onProfile?: () => void;
}) {
  const { x, category, date } = useJobWords();
  const [form, setForm] = useState<{ job?: Job } | null>(null);
  if (!company) {
    return <Blank title={x("noCompany")} text={x("noCompanyText")} action={onProfile && <Button onClick={onProfile}>{x("openProfile")}</Button>} />;
  }
  const job = jobs.find((j) => j.id === jobId) ?? jobs[0];
  const post = <Button onClick={() => setForm({})}>{x("post")}</Button>;
  const dialog = form && <JobForm companyId={company.id} job={form.job} onClose={() => setForm(null)} onSaved={() => { setForm(null); onChanged(); }} />;
  if (!job) return <>{dialog}<Blank title={x("noPosts")} text={x("noPostsText")} action={post} /></>;

  const change = async (work: PromiseLike<{ error: unknown }>, done: string) => {
    const { error } = await work;
    if (error) {
      console.error("Error changing job:", error);
      toast.error(x("failed"));
    } else toast.success(done);
    onChanged();
  };
  const open = job.status === "active";
  const link = `${window.location.origin}/jobs/${job.id}/apply`;
  const own = applicants.filter((a) => a.job_id === job.id);
  return (
    <>
      {dialog}
      <div className="grid gap-px lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
        <section aria-label={x("posts")} className="dash-panel !p-0">
          <div className="flex items-center justify-between gap-3 px-4 py-4 md:px-6"><h2 className="tab-title text-[1.0625rem]">{x("posts")}</h2>{post}</div>
          <ul className="border-t border-border">
            {jobs.map((j) => {
              const waiting = applicants.filter((a) => a.job_id === j.id && a.status === "pending").length;
              return (
                <li key={j.id}>
                  <button type="button" className="tab-pick" aria-current={j.id === job.id} onClick={() => onJob(j.id)}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="break-words text-sm font-semibold">{j.title}</span>
                      {waiting > 0 && <span className="tab-count" data-hot title={x("toAnswer", { n: waiting })}>{waiting}</span>}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">{[category(j), x(j.status === "active" ? "isOpen" : "isClosed")].join(", ")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="min-w-0">
          <div className="dash-panel mb-px flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="tab-title break-words text-2xl leading-tight">{job.title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{[x(open ? "isOpen" : "isClosed"), x("postedOn", { x: date(job.created_at) }), x("applicants", { n: own.length })].join(", ")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {open && <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success(x("copied")), () => toast.error(link))}><Copy className="me-2 h-4 w-4" />{x("copy")}</Button>}
              <IconButton icon={Pencil} label={x("edit")} onClick={() => setForm({ job })} />
              <IconButton icon={open ? EyeOff : Eye} label={x(open ? "closeJob" : "reopenJob")}
                onClick={() => change(supabase.from("jobs").update({ status: open ? "closed" : "active" }).eq("id", job.id), x(open ? "didClose" : "didReopen"))} />
              <DeleteButton key={job.id} label={x("deleteJob")} confirm={x("deleteJobSure")}
                onDelete={() => { onJob(null); change(supabase.from("jobs").delete().eq("id", job.id), x("didDelete")); }} />
            </div>
          </div>
          {own.length ? (
            <div className="grid gap-px xl:grid-cols-3">
              {COLUMNS.map((s) => {
                const list = own.filter((a) => a.status === s);
                return (
                  <Panel key={s} title={<>{x(`st.${s}`)} <span className="tab-count ms-1">{list.length}</span></>}>
                    {list.length ? <ul>{list.map((a) => <ApplicantCard key={a.id} a={a} job={job} onChanged={onChanged} />)}</ul> : <p className="text-sm text-muted-foreground">{x("columnNone")}</p>}
                  </Panel>
                );
              })}
            </div>
          ) : (
            <Panel title={x("applicantsNone")}><p className="max-w-[56ch] text-sm leading-relaxed text-muted-foreground">{x("applicantsNoneText")}</p></Panel>
          )}
          {job.is_task_based && <div className="mt-px"><Tasks job={job} tasks={tasks.filter((t) => t.job_id === job.id)} onChanged={onChanged} /></div>}
        </div>
      </div>
    </>
  );
}

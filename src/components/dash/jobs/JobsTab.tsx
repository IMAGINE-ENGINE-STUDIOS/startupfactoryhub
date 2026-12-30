import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useNarrow } from "./useNarrow";
import { useMembershipPrompt } from "@/features/basic-plan/components/MembershipGate";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Blank, CellsWait, Chips, Face, SearchField, Views, type Option, type View } from "../TabUI";
import Hiring from "./Hiring";
import { JobDetail, useJobWords } from "./JobDetail";
import { useJobs, type Category, type Job, type MyTask } from "./useJobs";

type Place = "open" | "sent" | "tasks" | "hiring";

function TaskRow({ task, onChanged }: { task: MyTask; onChanged: () => void }) {
  const { x, date } = useJobWords();
  const [hours, setHours] = useState(task.time_spent_hours?.toString() ?? "");
  const [notes, setNotes] = useState(task.notes ?? "");
  const [done, setDone] = useState(task.completed);
  useEffect(() => setDone(task.completed), [task.completed]);
  const save = async (change: { completed?: boolean; completed_at?: string | null; time_spent_hours?: number | null; notes?: string | null }) => {
    const { data, error } = await supabase.from("student_job_tasks").update(change).eq("id", task.id).select("id");
    if (error || !data?.length) {
      setDone(task.completed);
      toast.error(x("failed"));
    } else onChanged();
  };
  const late = !done && !!task.due_date && new Date(task.due_date) < new Date();
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-border py-5 first:border-t-0 first:pt-0 lg:grid-cols-[auto_minmax(0,1fr)_19rem]">
      <input type="checkbox" checked={done} aria-label={x("markDone", { x: task.title })} className="mt-0.5 h-5 w-5 accent-[hsl(var(--primary))]"
        onChange={(e) => { setDone(e.target.checked); save({ completed: e.target.checked, completed_at: e.target.checked ? new Date().toISOString() : null }); }} />
      <div className="min-w-0">
        <p className={cn("break-words font-semibold", done && "text-muted-foreground line-through")}>{task.title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{[task.job, task.company].filter(Boolean).join(", ")}</p>
        {task.description && <p className="mt-2 max-w-[64ch] whitespace-pre-wrap break-words text-sm leading-relaxed">{task.description}</p>}
        <p className={cn("mt-2 text-sm text-muted-foreground", late && "font-semibold text-destructive")}>
          {done && task.completed_at ? x("doneOn", { x: date(task.completed_at) }) : task.due_date ? x(late ? "lateSince" : "dueOn", { x: date(task.due_date) }) : null}
        </p>
      </div>
      <div className="col-start-2 grid grid-cols-[5rem_1fr] gap-2 lg:col-start-auto">
        <Input type="number" min={0} step="0.5" value={hours} aria-label={x("hours")} placeholder={x("hours")} onChange={(e) => setHours(e.target.value)}
          onBlur={() => { if (hours !== (task.time_spent_hours?.toString() ?? "")) save({ time_spent_hours: hours ? Number(hours) : null }); }} />
        <Input value={notes} aria-label={x("notes")} placeholder={x("notes")} onChange={(e) => setNotes(e.target.value)}
          onBlur={() => { if (notes !== (task.notes ?? "")) save({ notes: notes || null }); }} />
      </div>
    </li>
  );
}

export default function JobsTab({ onProfile }: { onProfile?: () => void }) {
  const { x, category, mode, pay, date } = useJobWords();
  const { openings, mine, hiring, reload } = useJobs();
  const { requireMembership, dialog } = useMembershipPrompt("Opportunities, internships & volunteering");
  const narrow = useNarrow();
  const [place, setPlace] = useState<Place>("open");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");
  const [where, setWhere] = useState<"any" | "remote" | "hybrid" | "onsite">("any");
  const [picked, setPicked] = useState<string | null>(null);
  const [post, setPost] = useState<string | null>(null);
  // Closing the sheet keeps the last job on screen while it slides away.
  const [sheet, setSheet] = useState(false);

  // Genius sends people here with something to look for.
  useEffect(() => {
    const go = (e: Event) => {
      const search = (e as CustomEvent).detail?.search as string | undefined;
      if (!search) return;
      setPlace("open");
      setCat("all");
      setWhere("any");
      setQuery(search);
    };
    window.addEventListener("genius-job-navigate", go);
    return () => window.removeEventListener("genius-job-navigate", go);
  }, []);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return (openings.data ?? []).filter((j) =>
      (cat === "all" || j.category === cat) &&
      (where === "any" || j.job_type?.toLowerCase().replace("-", "") === where) &&
      (!words || [j.title, j.companies?.name, j.location, j.description].some((f) => f?.toLowerCase().includes(words))));
  }, [openings.data, query, cat, where]);

  const applied = useMemo(() => new Set(mine.data?.applications.map((a) => a.job_id)), [mine.data]);
  const current = shown.find((j) => j.id === picked) ?? shown[0];
  const waiting = hiring.data?.applicants.filter((a) => a.status === "pending").length ?? 0;
  const undone = mine.data?.tasks.filter((t) => !t.completed).length ?? 0;
  const company = hiring.data?.company ?? null;

  const detail = (job: Job) => (
    <JobDetail job={job} applied={applied.has(job.id)} own={job.company_id === company?.id} onApply={requireMembership} onApplied={reload}
      onManage={() => { setSheet(false); setPost(job.id); setPlace("hiring"); }} />
  );
  const failed = (q: { refetch: () => unknown }) => <Blank title={x("errorTitle")} text={x("errorText")} action={<Button onClick={() => q.refetch()}>{x("retry")}</Button>} />;
  const clear = () => { setQuery(""); setCat("all"); setWhere("any"); };

  return (
    <div className="tab-bleed">
      {dialog}
      <Views label={x("views")} view={place} onView={setPlace} views={[
        { id: "open", label: x("open"), count: openings.data?.length },
        { id: "sent", label: x("sent"), count: mine.data?.applications.length },
        { id: "tasks", label: x("myTasks"), count: undone, hot: true },
        { id: "hiring", label: x("hiring"), count: waiting, hot: true },
      ] as View<Place>[]} />

      {place === "open" && (openings.isError && !openings.data ? failed(openings) : !openings.data ? <CellsWait n={4} /> : !openings.data.length ? (
        <Blank title={x("none")} text={x(company ? "noneTextCompany" : "noneText")}
          action={company && <Button onClick={() => setPlace("hiring")}>{x("post")}</Button>} />
      ) : (
        <>
          <div className="tab-tools">
            <SearchField value={query} onChange={setQuery} label={x("search")} />
            <Chips label={x("type")} value={cat} onChange={setCat}
              options={[{ id: "all", label: x("all") }, ...(["full-time", "part-time", "contract", "internship"] as const).map((id) => ({ id, label: x(`cat.${id}`) }))] as Option<Category | "all">[]} />
            <Chips label={x("fMode")} value={where} onChange={setWhere}
              options={[{ id: "any", label: x("anywhere") }, ...(["remote", "hybrid", "onsite"] as const).map((id) => ({ id, label: x(`mode.${id}`) }))] as Option<typeof where>[]} />
          </div>
          {!current ? <Blank title={x("noMatch")} text={x("noMatchText")} action={<Button variant="outline" onClick={clear}>{x("clear")}</Button>} /> : (
            <div className="grid gap-px lg:grid-cols-[minmax(20rem,26rem)_minmax(0,1fr)]">
              <ul className="dash-panel !p-0">
                {shown.map((j) => (
                  <li key={j.id}>
                    <button type="button" className="tab-pick" aria-current={!narrow && j.id === current.id} onClick={() => { setPicked(j.id); setSheet(true); }}>
                      <span className="flex gap-3.5">
                        <Face name={j.companies?.name ?? j.title} src={j.companies?.logo_url} className="h-11 w-11" />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-semibold leading-snug">{j.title}</span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">{j.companies?.name}</span>
                          <span className="mt-2 block text-sm">{[category(j), j.location || mode(j)].filter(Boolean).join(", ")}</span>
                          {pay(j) && <span className="block text-sm tabular-nums text-muted-foreground">{pay(j)}</span>}
                          {applied.has(j.id) && <span className="tab-good mt-1 block text-sm font-semibold">{x("applied")}</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="dash-panel hidden lg:block lg:!p-8">{detail(current)}</div>
            </div>
          )}
          <Sheet open={sheet && narrow} onOpenChange={setSheet}>
            <SheetContent side="bottom" aria-describedby={undefined} className="dash-sheet h-[92dvh] overflow-y-auto border-border p-5 pt-12 lg:hidden">
              <SheetTitle className="sr-only">{current?.title ?? ""}</SheetTitle>
              {current && detail(current)}
            </SheetContent>
          </Sheet>
        </>
      ))}

      {place === "sent" && (mine.isError && !mine.data ? failed(mine) : !mine.data ? <CellsWait n={3} /> : !mine.data.applications.length ? (
        <Blank title={x("sentNone")} text={x("sentNoneText")} action={<Button onClick={() => setPlace("open")}>{x("see")}</Button>} />
      ) : (
        <ul className="dash-panel !py-2">
          {mine.data.applications.map((a) => {
            const status = a.status === "accepted" || a.status === "hired" ? "accepted" : a.status === "rejected" ? "rejected" : "pending";
            return (
              <li key={a.id}>
                <div className="dash-row !py-4">
                  <Face name={a.job?.companies?.name ?? "?"} src={a.job?.companies?.logo_url} className="h-11 w-11" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">{a.job?.title ?? x("gone")}</p>
                    <p className="text-sm text-muted-foreground">{[a.job?.companies?.name, x("sentOn", { x: date(a.at) })].filter(Boolean).join(", ")}</p>
                  </div>
                  <span className={cn("shrink-0 text-sm font-semibold", status === "accepted" ? "tab-good" : "text-muted-foreground")}>{x(`my.${status}`)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ))}

      {place === "tasks" && (mine.isError && !mine.data ? failed(mine) : !mine.data ? <CellsWait n={3} /> : !mine.data.tasks.length ? (
        <Blank title={x("myTasksNone")} text={x("myTasksNoneText")} />
      ) : (
        <ul className="dash-panel">{mine.data.tasks.map((t) => <TaskRow key={t.id} task={t} onChanged={reload} />)}</ul>
      ))}

      {place === "hiring" && (hiring.isError && !hiring.data ? failed(hiring) : !hiring.data ? <CellsWait n={3} /> : (
        <Hiring {...hiring.data} jobId={post} onJob={setPost} onChanged={reload} onProfile={onProfile} />
      ))}
    </div>
  );
}

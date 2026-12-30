import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import type { WorkText } from "@/translations/dashWork";
import { Empty, Loaded, Meter, Panel, PanelLink } from "../DashUI";
import { Field, Logo, Pick, today, useWork, WorkDialog, WorkForm } from "./kit";
import {
  addMilestone, assignGuide, endGuide, setMilestone, startupIndustry, startupLogo, startupName, updateStartup, useAssigned, useGuides,
  type Cohort, type GuideRole, type ProgramStartup,
} from "./useAccelerator";

const STAGES: [string, WorkText][] = [["onboarding", "Onboarding"], ["active", "Active"], ["graduated", "Graduated"]];
const MARKS: [string, WorkText][] = [["pending", "To do"], ["in_progress", "In progress"], ["blocked", "Blocked"], ["completed", "Completed"]];
const TEMPLATES: [WorkText, WorkText][] = [
  ["Onboarding Complete", "Complete initial accelerator onboarding"],
  ["Mentor Assigned", "Get matched with a dedicated mentor"],
  ["Product Milestone", "Achieve key product development goal"],
  ["First Customer", "Acquire first paying customer"],
  ["Pitch Practice", "Complete pitch deck preparation"],
  ["Demo Day Ready", "Finalize demo day presentation"],
];

/** Runs a change, says when it fails and reads everything again. */
export function useChange(refresh: () => void) {
  const { tx } = useWork();
  const [busy, setBusy] = useState(false);
  const run = async (change: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await change();
      if (done) toast.success(done);
      return true;
    } catch (e) {
      console.error("Error saving:", e);
      toast.error(tx("That could not be saved. Try again."));
      return false;
    } finally {
      setBusy(false);
      refresh();
    }
  };
  return { busy, run };
}

function MilestoneForm({ startup, busy, onSave, onCancel }: {
  startup: ProgramStartup; busy: boolean; onCancel: () => void; onSave: (row: Parameters<typeof addMilestone>[0]) => void;
}) {
  const { tx } = useWork();
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  return (
    <WorkForm submit={tx("Add")} busy={busy} disabled={!name.trim()} onCancel={onCancel} onSubmit={() => onSave({
      cohort_startup_id: startup.id, milestone_name: name.trim(), description: text.trim() || null, target_date: date || null, status: "pending",
      order_index: Math.max(0, ...startup.milestones.map((m) => m.order_index ?? 0)) + 1,
    })}>
      <div role="group" aria-label={tx("Common milestones")} className="flex flex-wrap gap-1">
        {TEMPLATES.map(([title, about]) => (
          <button key={title} type="button" aria-pressed={name === tx(title)} onClick={() => { setName(tx(title)); setText(tx(about)); }} className="work-pick">{tx(title)}</button>
        ))}
      </div>
      <Field label={tx("Name")}><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={tx("Description")}><Input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></Field>
      <Field label={tx("Target date")}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
    </WorkForm>
  );
}

function GuideForm({ role, taken, busy, onSave, onCancel }: {
  role: GuideRole; taken: string[]; busy: boolean; onSave: (person: string, area: string | null) => void; onCancel: () => void;
}) {
  const { tx } = useWork();
  const guides = useGuides(true);
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState("");
  const [area, setArea] = useState("");
  return (
    <WorkForm submit={tx("Assign")} busy={busy} disabled={!person} onCancel={onCancel} onSubmit={() => onSave(person, area.trim() || null)}>
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Search by name")} aria-label={tx("Search by name")} />
      <Loaded query={guides}>
        {(all) => {
          const list = all.filter((g) => g.role === role && !taken.includes(g.user_id) && (g.full_name ?? "").toLowerCase().includes(search.trim().toLowerCase()));
          return list.length === 0 ? <Empty text={tx("Nobody matches.")} /> : (
            <ul className="work-list max-h-72 overflow-y-auto">
              {list.map((g) => (
                <li key={g.user_id}>
                  <label className="work-pickable flex items-center gap-3 px-2 py-2.5">
                    <input type="radio" name="guide" checked={person === g.user_id} onChange={() => setPerson(g.user_id)} className="h-4 w-4 accent-primary" />
                    <Logo name={g.full_name ?? ""} src={g.avatar_url} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{g.full_name || tx("No name")}</span>
                      {g.bio && <span className="block truncate text-xs text-muted-foreground">{g.bio}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
      <Field label={tx("What they help with")}><Input value={area} maxLength={80} onChange={(e) => setArea(e.target.value)} /></Field>
    </WorkForm>
  );
}

/** The startups inside the program: where each one is, what it still has to reach and who helps it. */
export default function ProgramStartups({ startups, cohorts, userId, refresh }: { startups: ProgramStartup[]; cohorts: Cohort[]; userId: string; refresh: () => void }) {
  const { tx, word, date } = useWork();
  const people = useAssigned(startups);
  const { busy, run } = useChange(refresh);
  const [open, setOpen] = useState<{ startup: ProgramStartup; form: "milestone" | GuideRole } | null>(null);

  return (
    <>
      {startups.map((s) => {
        const milestones = [...s.milestones].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
        const done = milestones.filter((m) => m.status === "completed").length;
        const guides = [
          ...s.mentor_assignments.filter((m) => m.status === "active").map((m) => ({ id: m.id, person: m.mentor_id, role: "mentor" as const, area: m.focus_area })),
          ...s.advisor_assignments.filter((a) => a.status === "active").map((a) => ({ id: a.id, person: a.advisor_id, role: "advisor" as const, area: a.expertise_area })),
        ];
        return (
          <Panel
            key={s.id}
            title={
              <span className="flex items-center gap-3">
                <Logo name={startupName(s)} src={startupLogo(s)} />
                <span>
                  {startupName(s)}
                  <span className="block font-sans text-xs font-normal text-muted-foreground">
                    {[cohorts.find((c) => c.id === s.cohort_id)?.name, startupIndustry(s)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </span>
            }
            action={
              <Pick
                label={tx("Stage")} value={s.current_stage ?? "onboarding"} className="w-auto"
                options={STAGES.map(([value, label]) => ({ value, label: tx(label) }))}
                onChange={(current_stage) => void run(() => updateStartup(s.id, {
                  current_stage, ...(current_stage === "graduated" && !s.graduation_date ? { graduation_date: today() } : {}),
                }), current_stage === "graduated" ? tx("{name} graduated. It is now in Portfolio.", { name: startupName(s) }) : undefined)}
              />
            }
          >
            <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">{tx("Milestones")}</h3>
                  <PanelLink onClick={() => setOpen({ startup: s, form: "milestone" })}><span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" />{tx("Add")}</span></PanelLink>
                </div>
                {milestones.length === 0 ? <Empty text={tx("No milestones yet.")} /> : (
                  <>
                    <Meter share={done / milestones.length} />
                    <ul className="work-list mt-2">
                      {milestones.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                          <span className="min-w-0 flex-1">
                            {m.milestone_name}
                            {(m.completed_date || m.target_date) && (
                              <span className="block text-xs text-muted-foreground">
                                {m.status === "completed" && m.completed_date ? tx("Done {date}", { date: date(m.completed_date) }) : m.target_date ? tx("Due {date}", { date: date(m.target_date) }) : ""}
                              </span>
                            )}
                          </span>
                          <Pick label={`${tx("Status")}: ${m.milestone_name}`} value={m.status ?? "pending"} className="h-9 w-auto" options={MARKS.map(([value, label]) => ({ value, label: tx(label) }))} onChange={(status) => void run(() => setMilestone(m.id, status))} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">{tx("Mentors and advisors")}</h3>
                  <span className="flex gap-4">
                    <PanelLink onClick={() => setOpen({ startup: s, form: "mentor" })}>{tx("Add a mentor")}</PanelLink>
                    <PanelLink onClick={() => setOpen({ startup: s, form: "advisor" })}>{tx("Add an advisor")}</PanelLink>
                  </span>
                </div>
                {guides.length === 0 ? <Empty text={tx("Nobody is assigned yet.")} /> : (
                  <ul className="work-list">
                    {guides.map((g) => {
                      const person = people.data?.get(g.person);
                      const name = person?.full_name || tx("No name");
                      return (
                        <li key={g.id} className="flex items-center gap-3 py-2 text-sm">
                          <Logo name={name} src={person?.avatar_url} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{name}</span>
                            <span className="block truncate text-xs text-muted-foreground">{[tx(g.role === "mentor" ? "Mentor" : "Advisor"), g.area && word(g.area)].filter(Boolean).join(" · ")}</span>
                          </span>
                          <button type="button" disabled={busy} aria-label={`${tx("Remove")}: ${name}`} className="work-icon" onClick={() => void run(() => endGuide(g.role, g.id), tx("{name} no longer helps this startup", { name }))}><X className="h-4 w-4" /></button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </Panel>
        );
      })}
      <WorkDialog
        open={!!open} onClose={() => setOpen(null)}
        title={open?.form === "milestone" ? tx("Add a milestone") : open?.form === "mentor" ? tx("Add a mentor") : tx("Add an advisor")}
        text={open ? startupName(open.startup) : undefined}
      >
        {open?.form === "milestone" && (
          <MilestoneForm startup={open.startup} busy={busy} onCancel={() => setOpen(null)} onSave={async (row) => { if (await run(() => addMilestone(row))) setOpen(null); }} />
        )}
        {open && open.form !== "milestone" && (
          <GuideForm
            role={open.form} busy={busy} onCancel={() => setOpen(null)}
            taken={open.form === "mentor"
              ? open.startup.mentor_assignments.filter((m) => m.status === "active").map((m) => m.mentor_id)
              : open.startup.advisor_assignments.filter((a) => a.status === "active").map((a) => a.advisor_id)}
            onSave={async (person, area) => {
              if (await run(() => assignGuide(open.form as GuideRole, open.startup.id, person, area, userId), tx("Assigned"))) setOpen(null);
            }}
          />
        )}
      </WorkDialog>
    </>
  );
}

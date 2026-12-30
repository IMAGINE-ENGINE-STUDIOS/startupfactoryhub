import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Lock, Plus } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Loaded, Panel, PanelLink } from "../DashUI";
import { CUSTOM_SHAPE, JOURNEY_SHAPES, STEPS, TRL } from "./journeySteps";
import { Confirm, Fact, Field, Logo, Tag, useWork, WorkDialog, WorkForm, WorkHero } from "./kit";
import { StepLibrary, StepResources } from "./StepResources";
import TaskList from "./TaskList";
import { useJourney, usePrograms, useTraction, type JourneyItem, type Program } from "./useJourney";

function Readiness({ level, disabled, onChange }: { level: number; disabled: boolean; onChange: (level: number) => void }) {
  const { tx } = useWork();
  const now = TRL[level - 1];
  return (
    <Panel title={tx("Technology readiness level")} action={level > 0 && !disabled && <PanelLink onClick={() => onChange(0)}>{tx("Clear")}</PanelLink>}>
      <div role="group" aria-label={tx("Technology readiness level")} className="flex gap-[3px]">
        {TRL.map(([title], i) => (
          <button
            key={title} type="button" disabled={disabled} data-on={i < level || undefined} aria-pressed={i + 1 === level}
            aria-label={`${i + 1}. ${tx(title)}`} title={tx(title)} onClick={() => onChange(i + 1)} className="work-cell"
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-4 text-sm leading-relaxed text-muted-foreground">
        {now ? <><strong className="text-foreground">{tx(now[0])}.</strong> {tx(now[1])}.</> : tx("Pick how far your technology has come, from an idea on paper to ready for sale.")}
      </p>
    </Panel>
  );
}

function Traction({ userId, onSelect }: { userId: string; onSelect: (tab: string) => void }) {
  const { tx, number, money } = useWork();
  const navigate = useNavigate();
  const traction = useTraction(userId, true);
  return (
    <Panel title={tx("Your traction so far")}>
      <Loaded query={traction}>
        {(d) => (
          <dl>
            <Fact label={tx("Products and services listed")}>{number(d.listings)}</Fact>
            <Fact label={tx("Visits to your public page")}>{number(d.views)}</Fact>
            <Fact label={tx("Conversations")}>{number(d.conversations)}</Fact>
            <Fact label={tx("Earned from sales")}>{money(d.earned)}</Fact>
          </dl>
        )}
      </Loaded>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        <PanelLink onClick={() => navigate(`/u/${userId}?tab=shop`)}>{tx("List what you sell")}</PanelLink>
        <PanelLink onClick={() => onSelect("network")}>{tx("Find customers")}</PanelLink>
        <PanelLink onClick={() => navigate("/messages")}>{tx("Open messages")}</PanelLink>
        <PanelLink onClick={() => onSelect("analytics")}>{tx("See analytics")}</PanelLink>
      </div>
    </Panel>
  );
}

function ProgramPanel({ program }: { program: Program }) {
  const { tx, word, date } = useWork();
  return (
    <Panel title={<span className="flex items-center gap-3"><Logo name={program.accelerator} src={program.logo} />{program.accelerator}</span>} action={<Tag tone="on">{word(program.stage)}</Tag>}>
      <p className="text-sm text-muted-foreground">{program.cohort}</p>
      {program.guides.length > 0 && (
        <ul className="work-list mt-3">
          {program.guides.map((g) => (
            <li key={`${g.role}${g.id}`} className="flex items-center gap-3 py-2.5 text-sm">
              <Logo name={g.name} src={g.avatar} className="h-8 w-8" />
              <span className="min-w-0 flex-1 font-medium">{g.name}</span>
              <span className="text-xs text-muted-foreground">{[tx(g.role === "mentor" ? "Mentor" : "Advisor"), g.area].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
      {program.milestones.length > 0 && (
        <ul className="work-list mt-3">
          {program.milestones.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">{m.milestone_name}{m.target_date && <span className="block text-xs text-muted-foreground">{date(m.target_date)}</span>}</span>
              <Tag tone={m.status === "completed" ? "on" : "wait"}>{word((m.status || "pending").replace(/_/g, " "))}</Tag>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const lastSeen = "roadmap_journey_auto_shown";

/** The startup's road from idea to funding: one step at a time, saved as it goes. */
export default function JourneyTab({ onSelect }: { onSelect: (tab: string) => void }) {
  const { tx } = useWork();
  const { user } = useAuth();
  const journey = useJourney(user?.id, () => toast.error(tx("That could not be saved. Try again.")));
  const programs = usePrograms(user?.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState<"add" | "share" | "resources" | null>(null);
  const [ask, setAsk] = useState<"reset" | "remove" | "reopen" | null>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [sharing, setSharing] = useState(false);

  const items = journey.query.data;
  const standard = items?.filter((i) => !i.custom) ?? [];
  const done = standard.filter((i) => i.completed).length;
  const all = done === STEPS.length;
  const step: JourneyItem | undefined =
    items?.find((i) => i.id === picked) ?? items?.find((i) => !i.completed && !i.locked) ?? items?.[STEPS.length - 1];
  const def = STEPS.find((s) => s.id === step?.id);
  const nameOf = (item: JourneyItem) => {
    const known = STEPS.find((s) => s.id === item.id);
    return known ? tx(known.title) : item.title || tx("My step");
  };

  const complete = async () => {
    if (!step) return;
    const saved = await journey.complete(step.id);
    if (!saved) return;
    if (step.custom) return void toast.success(tx("Step completed"));
    if (done + 1 === STEPS.length) {
      if (!localStorage.getItem(lastSeen)) setOpen("share");
      localStorage.setItem(lastSeen, "true");
      return;
    }
    const next = STEPS[STEPS.findIndex((s) => s.id === step.id) + 1];
    if (next) {
      setPicked(next.id);
      toast.success(tx("Step completed. Next: {step}", { step: tx(next.title) }));
    }
  };
  const add = async () => {
    const { id, saved } = journey.add(title.trim(), text.trim());
    setOpen(null);
    setTitle("");
    setText("");
    setPicked(id);
    if (!(await saved)) setPicked(null);
  };
  const share = async () => {
    if (!user) return;
    setSharing(true);
    const { error } = await supabase.from("feed_posts").insert({
      user_id: user.id,
      content: tx("I just completed my entire startup journey on Startup Factory Hub, from idea validation to funding. #StartupJourney #Milestone"),
      post_type: "journey_completion",
      internship_data: {
        completed_steps: done, total_steps: STEPS.length, completion_date: new Date().toISOString(), milestone: "full_journey_complete",
      },
    });
    setSharing(false);
    if (error) {
      console.error("Error sharing the journey:", error);
      return void toast.error(tx("That could not be saved. Try again."));
    }
    toast.success(tx("Shared in the feed"));
    setOpen(null);
  };
  const confirmed = async () => {
    if (ask === "reopen" && step) void journey.reopen(step.id);
    if (ask === "remove" && step) {
      setPicked(null);
      void journey.remove(step.id);
    }
    if (ask === "reset") {
      setPicked(null);
      if (await journey.reset()) {
        localStorage.removeItem(lastSeen);
        toast.success(tx("Your journey starts over"));
      }
    }
  };
  /** Finished steps after this one would be reopened with it. */
  const dependents = step && !step.custom
    ? STEPS.slice(STEPS.findIndex((s) => s.id === step.id) + 1).filter((s) => standard.find((i) => i.id === s.id)?.completed).length
    : 0;

  return (
    <div className="work">
      <WorkHero
        shapes={JOURNEY_SHAPES}
        active={step ? def?.shape ?? CUSTOM_SHAPE : JOURNEY_SHAPES[0]}
        title={step ? nameOf(step) : tx("Journey")}
        text={step ? (def ? tx(def.text) : step.text) : undefined}
      >
        {step && !step.completed && !step.locked && <button type="button" onClick={complete} className="work-btn">{tx("Complete this step")}</button>}
        {step?.completed && (
          <button type="button" onClick={() => (dependents ? setAsk("reopen") : void journey.reopen(step.id))} className="work-btn work-btn-quiet">{tx("Reopen this step")}</button>
        )}
        {all && <button type="button" onClick={() => setOpen("share")} className="work-btn">{tx("Share in the feed")}</button>}
        {step?.locked && <Tag>{tx("Complete the step before it to open this one")}</Tag>}
      </WorkHero>

      <div className="dash-grid">
        <div className="dash-panel">
          <Loaded query={journey.query} lines={2}>
            {(list) => (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
                  <p className="text-sm text-muted-foreground">{tx("{done} of {total} steps completed", { done, total: STEPS.length })}</p>
                  <span className="flex gap-5">
                    <PanelLink onClick={() => setOpen("add")}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />{tx("Add your own step")}</span></PanelLink>
                    <PanelLink onClick={() => setAsk("reset")}>{tx("Start over")}</PanelLink>
                  </span>
                </div>
                <nav aria-label={tx("Journey")} className="work-steps">
                  {list.map((i) => (
                    <button
                      key={i.id} type="button" onClick={() => setPicked(i.id)} aria-current={i.id === step?.id ? "step" : undefined}
                      data-state={i.completed ? "done" : i.locked ? "locked" : "open"} className="work-step"
                    >
                      <i aria-hidden="true" />
                      <span className="flex items-start gap-1.5">
                        {i.completed && <Check aria-label={tx("Completed")} className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                        {i.locked && <Lock aria-label={tx("Locked")} className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                        {nameOf(i)}
                      </span>
                    </button>
                  ))}
                </nav>
              </>
            )}
          </Loaded>
        </div>
      </div>

      <div className="dash-grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="dash-grid mb-0 content-start">
          <Panel title={tx("Tasks")} action={step?.custom && <PanelLink onClick={() => setAsk("remove")}>{tx("Remove this step")}</PanelLink>}>
            <Loaded query={{ ...journey.query, data: step }} lines={4}>
              {(s) => <TaskList key={s.id} tasks={s.tasks} disabled={s.locked} onChange={(tasks) => void journey.setTasks(s.id, tasks)} />}
            </Loaded>
          </Panel>
          {step?.id === "3" && <Readiness level={step.trl} disabled={step.locked} onChange={(level) => void journey.setTrl(step.id, level)} />}
          {step?.id === "7" && user && <Traction userId={user.id} onSelect={onSelect} />}
          {programs.isError && <Panel title={tx("Accelerator program")}><Loaded query={programs}>{() => null}</Loaded></Panel>}
          {programs.data?.map((p) => <ProgramPanel key={p.id} program={p} />)}
        </div>
        <div className="dash-grid mb-0 content-start">
          {step && <StepLibrary step={step.id} />}
          {def && (
            <StepResources
              step={def} open={open === "resources"} onOpen={() => setOpen("resources")} onClose={() => setOpen(null)}
              onAll={() => onSelect("resources")}
            />
          )}
        </div>
      </div>

      <WorkDialog open={open === "add"} onClose={() => setOpen(null)} title={tx("Add your own step")} text={tx("For anything the seven steps do not cover: a certification, a pilot, a second product.")}>
        <WorkForm onSubmit={add} onCancel={() => setOpen(null)} submit={tx("Add")} busy={false} disabled={!title.trim()}>
          <Field label={tx("Name")}><Input autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label={tx("Description")}><Textarea value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></Field>
        </WorkForm>
      </WorkDialog>
      <WorkDialog open={open === "share"} onClose={() => setOpen(null)} title={tx("You completed the whole journey")} text={tx("From idea to funding, all seven steps are done. Tell the community: your post goes to the feed, where everyone can see it.")}>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setOpen(null)} className="work-btn work-btn-quiet">{tx("Not now")}</button>
          <button type="button" onClick={share} disabled={sharing} className="work-btn">{tx("Share in the feed")}</button>
        </div>
      </WorkDialog>
      <Confirm
        open={ask !== null} onClose={() => setAsk(null)} onConfirm={confirmed} danger={ask !== "reopen"}
        title={ask === "reset" ? tx("Start the journey over?") : ask === "remove" ? tx("Remove this step?") : tx("Reopen this step?")}
        text={
          ask === "reset" ? tx("All ticked tasks, your own steps and your readiness level are deleted. This cannot be undone.")
            : ask === "remove" ? tx("The step and its tasks are deleted. This cannot be undone.")
              : tx("The completed steps after it are reopened too. Your tasks stay as they are.")
        }
        action={ask === "reset" ? tx("Start over") : ask === "remove" ? tx("Remove") : tx("Reopen this step")}
      />
    </div>
  );
}

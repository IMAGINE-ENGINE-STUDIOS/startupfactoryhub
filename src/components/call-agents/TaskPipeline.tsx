import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Loader2,
  Play, Plus, RefreshCw, Trash2, X,
} from "lucide-react";
import { tt, ttLocale } from "@/lib/tt";
import "@/components/build/build.css";
import { supabase } from "@/integrations/supabase/client";
import { durableGetSync, durableSet, durableHydrate, durableOnAdopt } from "@/lib/durableStore";
import VoiceMicButton from "@/components/voice/VoiceMicButton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Same glass tokens as SFHCallAgents, so this section reads as part of the
// one Agents console (dashboards and the 3D office alike).
const GLASS_INPUT = "rounded-md border-border bg-background";
const FIELD_LABEL = "text-[0.8125rem] font-semibold text-foreground";
const GRADIENT_BUTTON =
  "rounded-md bg-primary text-primary-foreground transition hover:bg-primary/85 disabled:shadow-none";

// Same call-agents edge-function helper as SFHCallAgents / OfficePage (each
// surface carries its own copy; errors surface the server's message).
async function callAgentsApi(body: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase.functions.invoke("call-agents", { body });
  if (error) {
    let message = error.message;
    try {
      const parsed = await (error as any).context?.json?.();
      if (parsed?.error) message = parsed.error;
    } catch {
      /* keep the default message */
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export interface TaskQueueItem {
  id: string;
  agentId: string;
  agentName: string;
  message: string;
  queuedAt: number;
}

interface DoneRun {
  id: string;
  agent_id: string | null;
  input: string | null;
  output: string | null;
  status: string;
  created_at: string;
}

const QUEUE_KEY = "sfh:agents-task-queue:v1";

function loadStoredQueue(): TaskQueueItem[] {
  /* DURABLE STORE (2026-10-26): the queue used to live in raw
   * localStorage with a "session only" shrug on quota errors. It now
   * reads through the durable store (IndexedDB copy of record,
   * localStorage mirror, legacy values adopted automatically), so a
   * reload — or a storage cleanup — can no longer eat queued tasks. */
  const parsed = durableGetSync<TaskQueueItem[]>(QUEUE_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (i): i is TaskQueueItem =>
      !!i && typeof i.id === "string" && typeof i.agentId === "string" &&
      typeof i.message === "string"
  );
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const formatElapsed = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const formatRunTime = (iso: string) =>
  new Date(iso).toLocaleString(ttLocale(), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function StatusBadge({ status }: { status: string }) {
  if (status === "ok") {
    return (
      <span
        title={tt("Done")}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white"
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        title={tt("Failed")}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      title={status === "refunded" ? tt("Refunded") : status}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border"
    >
      <Clock className="h-3.5 w-3.5" />
    </span>
  );
}

/**
 * Task queue for the Agents tab: a client-side queue (persisted in
 * localStorage) drained one task at a time through the same call-agents run
 * action Mission Control uses, an in-progress lane with a live elapsed
 * timer, and a Done carousel fed by the server-side call_agent_runs table
 * (runs are only recorded there once they finish). Any run error halts the
 * queue on the spot — the remaining tasks are never burned through.
 *
 * Unified under Mission Control (founder, 2026-10-30): in the Agents
 * console this renders EMBEDDED inside the Mission Control panel — one
 * surface for running agents and queueing their work. The standalone
 * panel form remains for the 3D office bot Tasks view.
 */
export default function TaskPipeline({
  agents,
  onRunComplete,
}: {
  agents: { id: string; name: string }[];
  onRunComplete?: () => void;
}) {
  const [queue, setQueue] = useState<TaskQueueItem[]>(loadStoredQueue);
  const [current, setCurrent] = useState<{ item: TaskQueueItem; startedAt: number } | null>(null);
  const [failure, setFailure] = useState<{ item: TaskQueueItem; error: string } | null>(null);
  const [done, setDone] = useState<DoneRun[]>([]);
  const [doneLoading, setDoneLoading] = useState(false);
  const [formAgentId, setFormAgentId] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const carouselRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const onRunCompleteRef = useRef(onRunComplete);
  onRunCompleteRef.current = onRunComplete;

  /* ── Done lane: finished runs, straight from call_agent_runs (RLS scopes
   *    the rows to the signed-in owner). ─────────────────────────────── */
  const refreshDone = useCallback(async () => {
    setDoneLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from("call_agent_runs")
        .select("id, agent_id, input, output, status, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      setDone((data ?? []) as DoneRun[]);
    } catch {
      /* a failed refresh keeps the last list on screen */
    } finally {
      setDoneLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshDone();
  }, [refreshDone]);

  /* ── Queue persistence (durable store) ─────────────────────────────── */
  const queueHydratedRef = useRef(false);
  useEffect(() => { void durableHydrate().then(() => { queueHydratedRef.current = true; }); }, []);
  useEffect(() => durableOnAdopt(QUEUE_KEY, (data) => {
    if (Array.isArray(data)) setQueue((cur) => (cur.length ? cur : (data as TaskQueueItem[])));
  }), []);
  useEffect(() => {
    /* Never persist an empty queue before hydration completes — the
     * bootstrap read may have missed an IndexedDB-only queue, and
     * writing [] over it would delete real queued tasks. */
    if (queue.length === 0 && !queueHydratedRef.current) return;
    durableSet(QUEUE_KEY, queue);
  }, [queue]);

  // Preselect the first agent in the add form once the team loads.
  useEffect(() => {
    if (!formAgentId && agents.length) setFormAgentId(agents[0].id);
  }, [agents, formAgentId]);

  /* ── Live elapsed ticker for the in-progress lane ──────────────────── */
  useEffect(() => {
    if (!current) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [current]);

  /* ── Queue runner: one task at a time. The head item leaves the queue
   *    the moment it is dispatched (so a reload mid-run can never charge
   *    it twice — its result still lands in Done from the server). Any
   *    error parks the item in the failure card and halts the runner
   *    until the user dismisses or requeues it. ──────────────────────── */
  useEffect(() => {
    if (busyRef.current || failure || current || queue.length === 0) return;
    const item = queue[0];
    busyRef.current = true;
    setQueue((q) => q.filter((i) => i.id !== item.id));
    setCurrent({ item, startedAt: Date.now() });
    void (async () => {
      try {
        await callAgentsApi({ action: "run", agent_id: item.agentId, message: item.message });
        await refreshDone();
        onRunCompleteRef.current?.();
      } catch (e) {
        setFailure({
          item,
          error: e instanceof Error ? e.message : "The run failed.",
        });
      } finally {
        busyRef.current = false;
        setCurrent(null);
      }
    })();
  }, [queue, current, failure, refreshDone]);

  const addToQueue = () => {
    const agent = agents.find((a) => a.id === formAgentId);
    if (!agent) {
      setFormError(tt("Pick an agent for the task."));
      return;
    }
    if (!formMessage.trim()) {
      setFormError(tt("Write the task first."));
      return;
    }
    setFormError(null);
    setQueue((q) => [
      ...q,
      {
        id: newId(),
        agentId: agent.id,
        agentName: agent.name,
        message: formMessage.trim(),
        queuedAt: Date.now(),
      },
    ]);
    setFormMessage("");
  };

  const removeFromQueue = (id: string) =>
    setQueue((q) => q.filter((i) => i.id !== id));

  const requeueFailure = () => {
    if (!failure) return;
    setQueue((q) => [failure.item, ...q]);
    setFailure(null);
  };

  const scrollCarousel = (dir: number) =>
    carouselRef.current?.scrollBy({ left: dir * 300, behavior: "smooth" });

  const agentNameFor = (run: DoneRun) =>
    agents.find((a) => a.id === run.agent_id)?.name ?? tt("Agent");

  return (
    <section>
      <div>
        <h3 className="bld-h text-base">{tt("Task queue")}</h3>
        <p className="bld-note">{tt("Line up tasks for your agents. They run one at a time, and finished work lands in Done.")}</p>

        <div className="mt-4 grid min-w-0 gap-5">
          {/* ── In progress ─────────────────────────────────────────── */}
          <div className="min-w-0 border-t border-border pt-4">
            <p className={FIELD_LABEL}>{tt("In progress")}</p>
            {current ? (
              <div className="bld-scan mt-3 rounded-md border border-primary/50 bg-card px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin bld-accent" />
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                    {current.item.agentName}
                  </p>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-0.5 font-mono text-xs font-semibold bld-accent">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                    {formatElapsed(now - current.startedAt)}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                  {current.item.message}
                </p>
              </div>
            ) : failure ? (
              <div className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
                    <X className="h-3.5 w-3.5" />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                    {tt("{0}: task failed", failure.item.agentName)}
                  </p>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                  {failure.item.message}
                </p>
                <p className="mt-2 text-xs font-medium text-destructive">{failure.error}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tt("The queue is stopped. Nothing else runs until you decide.")}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={requeueFailure}
                    className={`${GRADIENT_BUTTON} px-4`}
                  >
                    <Play className="mr-1.5 h-3.5 w-3.5" /> {tt("Requeue task")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setFailure(null)}
                    className="rounded-md border-border bg-background hover:bg-muted"
                  >
                    {tt("Dismiss")}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
                {tt("Nothing running. Queued tasks start automatically, one at a time.")}
              </p>
            )}
          </div>

          {/* ── Queue ───────────────────────────────────────────────── */}
          <div className="min-w-0 border-t border-border pt-4">
            <p className={FIELD_LABEL}>
              {queue.length > 0 ? tt("Queue ({0})", queue.length) : tt("Queue")}
            </p>
            <div className="mt-3 space-y-2.5">
              <div className="space-y-2">
                <Label className={FIELD_LABEL}>{tt("Agent")}</Label>
                <Select value={formAgentId} onValueChange={setFormAgentId}>
                  <SelectTrigger className={GLASS_INPUT}>
                    <SelectValue placeholder={tt("Choose an agent")} />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tp-task" className={FIELD_LABEL}>
                  {tt("Task")}
                </Label>
                <div className="flex items-start gap-2">
                  <Textarea
                    id="tp-task"
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder={tt("Describe the task for this agent…")}
                    rows={2}
                    className={`${GLASS_INPUT} min-h-[40px] resize-none flex-1`}
                  />
                  <VoiceMicButton onText={(t) => setFormMessage((cur) => (cur.trim() ? `${cur.trim()} ${t}` : t))} className="h-10 w-10 mt-0.5" />
                </div>
              </div>
              {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}
              <Button
                onClick={addToQueue}
                disabled={agents.length === 0}
                className={`${GRADIENT_BUTTON} w-full px-5 sm:w-auto`}
              >
                <Plus className="mr-1.5 h-4 w-4" /> {tt("Add to queue")}
              </Button>
              {agents.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {tt("Create an agent first, then line up tasks for it here.")}
                </p>
              )}
            </div>

            {queue.length > 0 && (
              <div className="mt-4 space-y-1.5 border-t border-border pt-3">
                {queue.map((item, i) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.agentName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground" title={item.message}>
                        {item.message}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(item.queuedAt).toLocaleTimeString(ttLocale(), {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      title={tt("Remove from queue")}
                      aria-label={tt("Remove task for {0}", item.agentName)}
                      className="shrink-0 rounded-md border-destructive/30 bg-background px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => removeFromQueue(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {queue.length === 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {tt("The queue is empty. Add a task above and it starts on its own.")}
              </p>
            )}
          </div>
        </div>

        {/* ── Done carousel ─────────────────────────────────────────── */}
        <div className="mt-4 min-w-0 border-t border-border pt-4">
          <div className="flex items-center gap-2">
            <p className={`${FIELD_LABEL} flex-1`}>
              {done.length > 0 ? tt("Done ({0})", done.length) : tt("Done")}
            </p>
            <button
              type="button"
              onClick={() => void refreshDone()}
              title={tt("Refresh finished tasks")}
              aria-label={tt("Refresh finished tasks")}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition hover:text-foreground"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${doneLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              title={tt("Scroll back")}
              aria-label={tt("Scroll finished tasks back")}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              title={tt("Scroll forward")}
              aria-label={tt("Scroll finished tasks forward")}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {doneLoading && done.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin bld-accent" />
              {tt("Loading finished tasks…")}
            </p>
          ) : done.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {tt("No finished tasks yet. Completed runs appear here.")}
            </p>
          ) : (
            <div
              ref={carouselRef}
              className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1.5"
            >
              {done.map((run) => {
                const expanded = expandedId === run.id;
                return (
                  <article
                    key={run.id}
                    className="w-[270px] shrink-0 snap-start rounded-md border border-border bg-card p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <StatusBadge status={run.status} />
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                        {agentNameFor(run)}
                      </p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatRunTime(run.created_at)}
                      </span>
                    </div>
                    <p
                      className="mt-2 line-clamp-2 min-h-[2rem] text-xs leading-relaxed text-muted-foreground"
                      title={run.input ?? ""}
                    >
                      {run.input || "—"}
                    </p>
                    {run.output && (
                      <>
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : run.id)}
                          className="mt-2 flex items-center gap-1 text-xs font-semibold bld-accent transition"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                          />
                          {expanded ? tt("Hide output") : tt("View output")}
                        </button>
                        {expanded && (
                          <div className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/50 p-2.5 text-xs leading-relaxed text-foreground/90">
                            {run.output}
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

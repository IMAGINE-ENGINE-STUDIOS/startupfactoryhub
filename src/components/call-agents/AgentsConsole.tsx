import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Layers,
  ListChecks,
  Loader2,
  PanelLeft,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { openBuyCredits } from "@/lib/buyCredits";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { callAgentsApi, personaForModel } from "./agentShared";
import { useConnectResult } from "@/features/integrations/useIntegrations";
import { BrowserRunPanel } from "./BrowserRunPanel";
import { CodeRunPanel } from "./CodeRunPanel";
import {
  ConnectedAppsSection,
  GoogleConnectCard,
  needsGoogle,
} from "./GoogleConnection";
import { MemorySection } from "./MemorySection";
import { MorningBrief } from "./MorningBrief";
import type { CallAgent } from "./agentShared";

// ── AgentsConsole: the Muse-style Agents tab ────────────────────────
// A chat with ONE agent at a time, running on the agent-runtime edge
// function (native tool loop over the caller's own CRM / Journey /
// Resources / LightPaper and the public web, with the
// anti-hallucination guard). SFH skin
// throughout: the same glass panels, emerald + teal palette and agent
// characters as the classic management console, which stays one tap
// away under "Manage agents" (renderClassic).
//
// Conversation threads are per agent and persist server-side in
// agent_conversations / agent_messages when those tables exist (see
// migration 20261201020000). Until they do — or if a write ever fails —
// the console falls back to localStorage and behaves identically from
// the user's point of view; it never hard-fails on the tables.
//
// The composer also has a Background toggle: the message is queued on
// agent_tasks (migration 20261201030000) via the runtime's enqueue
// mode, the rail lists the queue, and a 5s poll delivers each finished
// task's answer into the conversation it was sent from. If the task
// tables are absent, the toggle notes that plainly and the message
// runs synchronously instead.
//
// Write actions (Job 6) arrive as approval prompts: when a run wants
// to change something (add a CRM contact, move a stage, create a
// LightPaper document), the runtime stores the proposal on
// agent_tasks as "awaiting_approval" and the sync response carries
// pending_approvals. The console renders the plain-language summary
// under the agent's message with "Yes, do it" / "Not now" buttons;
// the runtime's approve/decline modes settle it and the outcome
// answer lands back in the thread as a normal assistant message.
// Unresolved proposals re-render on thread load from agent_tasks,
// and the rail's Background section offers the same two buttons.
//
// Scheduled jobs (Phase 3.2) are created the same way — the agent
// proposes a repeating job with the schedule_job action and the
// member approves it — and land on agent_schedules (migration
// 20261218010000). The rail's Scheduled jobs section lists them
// with their next run and offers pause / resume and delete
// (two-step, in-app: window.confirm does not fire in the app
// webview). The runtime's every-minute drain fires due schedules
// as ordinary background tasks, and each run reports back into
// the conversation the job was created from.

const GLASS_PANEL =
  "rounded-[2rem] border border-border bg-card/70 shadow-[0_10px_40px_rgba(6,78,59,0.08)] backdrop-blur-xl";
const FIELD_LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const CONSOLE_CSS = `
@keyframes ac-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}
@keyframes ac-fadeup {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.ac-float { animation: ac-float 5.5s ease-in-out infinite; }
.ac-fadeup { animation: ac-fadeup 0.4s ease both; }
@keyframes ac-pulsering {
  0% { box-shadow: 0 0 0 0 rgba(16,185,129,0.45); }
  70% { box-shadow: 0 0 0 12px rgba(16,185,129,0); }
  100% { box-shadow: 0 0 0 0 rgba(16,185,129,0); }
}
.ac-avatar-live { animation: ac-pulsering 1.4s ease-out infinite; }
`;

const STARTERS = [
  "Find a contact in my CRM",
  "What LightPaper documents do I have?",
  "How is my startup journey going?",
  "What's the next total solar eclipse visible from Florida?",
];

interface RuntimeStep {
  tool: string;
  args?: Record<string, unknown>;
  result_summary: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: RuntimeStep[];
  provider?: string | null;
  credits?: number | null;
  status?: string;
  created_at: string;
}

interface Conversation {
  id: string;
  agent_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  local: boolean;
}

// The last coding task whose panel the member closed.
const CLOSED_CODE = "agents:closed-code-task";

// A background task row (agent_tasks, migration 20261201030000). The
// runtime's drain worker runs these through the same agent core as a
// live chat run; the console polls for outcomes and delivers finished
// answers into the conversation they were sent from.
interface BgTask {
  id: string;
  agent_id: string | null;
  conversation_id: string | null;
  task: string;
  status: string; // queued | running | awaiting_approval | done | unverified | error
  result: {
    answer?: string;
    provider?: string | null;
    credits_charged?: number;
    browser_run_id?: string; // a browser task that is under way
    code_run_id?: string; // a coding task: under way, or its files
    approval?: {
      tool: string;
      args?: Record<string, unknown>;
      summary: string;
    };
  } | null;
  error: string | null;
  credits_charged: number | null;
  created_at: string;
  finished_at: string | null;
}

// A scheduled agent job (agent_schedules, migration
// 20261218010000). Created only through the runtime's approval
// gate (the schedule_job action); the drain fires a due job as
// an ordinary background task and advances next_run_at.
interface AgentSchedule {
  id: string;
  agent_id: string | null;
  conversation_id: string | null;
  instruction: string;
  schedule_kind: string; // daily | weekly
  hour: number;
  minute: number;
  weekday: number | null; // weekly only: 0 = Sunday … 6 = Saturday
  timezone: string;
  next_run_at: string;
  last_run_at: string | null;
  is_active: boolean;
  created_at: string;
}

const SCHEDULE_WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// The schedule in plain words — the same wording the runtime's
// approval card uses: "Every day at 9:00 AM" /
// "Every Monday at 9:00 AM".
const schedulePlainWords = (s: AgentSchedule): string => {
  const h12 = s.hour % 12 === 0 ? 12 : s.hour % 12;
  const ap = s.hour < 12 ? "AM" : "PM";
  const time = `${h12}:${String(s.minute).padStart(2, "0")} ${ap}`;
  if (s.schedule_kind === "weekly") {
    const day =
      s.weekday !== null
        ? (SCHEDULE_WEEKDAY_NAMES[s.weekday] ?? "weekday")
        : "weekday";
    return `Every ${day} at ${time}`;
  }
  return `Every day at ${time}`;
};

// A schedule's next run rendered in its own timezone:
// "Monday, January 5 at 9:00 AM".
const scheduleRunLabel = (s: AgentSchedule): string => {
  const d = new Date(s.next_run_at);
  if (Number.isNaN(d.getTime())) return "to be set";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: s.timezone,
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
};

// One write proposal waiting on the member (Job 6), as carried by a
// sync run's pending_approvals or re-read from agent_tasks on thread
// load. message_id ties it to the assistant message it arrived with;
// reloaded proposals have none and render at the end of the thread.
interface PendingApproval {
  task_id: string;
  summary: string;
  conversation_id?: string | null;
}

interface ApprovalPrompt extends PendingApproval {
  message_id: string | null;
  conversation_id: string | null;
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// The deterministic agent_messages id for a background task's
// outcome: the task id with its uuid version nibble flipped
// 4 → 5 (task ids are gen_random_uuid() v4). The runtime's drain
// derives the SAME id when it reports a finished task into the
// conversation server-side (Phase 3.1), so whichever side writes
// first wins and the other side detects the existing row — the
// outcome lands in the chat exactly once. This replaces the old
// literal `bgtask-<task id>` message id, which is not a uuid:
// the insert into agent_messages (id is a uuid column) always
// failed, so delivered answers only ever lived in one browser's
// localStorage and never reached the stored conversation.
const bgResultMessageId = (taskId: string): string =>
  taskId.slice(0, 14) + "5" + taskId.slice(15);

// The inverse of bgResultMessageId, for recognising a stored
// report-back message's task: a v5-shaped id whose version
// nibble flips back to 4. Random message ids are v4, so a stored
// message with version nibble 5 is a background report-back.
const bgTaskIdFromMessageId = (messageId: string): string | null =>
  /^[0-9a-fA-F-]{36}$/.test(messageId) && messageId.charAt(14) === "5"
    ? messageId.slice(0, 14) + "4" + messageId.slice(15)
    : null;

const LS_CONVS = (uid: string) => `agents-console:v1:${uid}:conversations`;
const LS_MSGS = (uid: string) => `agents-console:v1:${uid}:messages`;

// Connecting an app leaves the page. This brings the member back to the
// same agent and conversation; it is read once.
const RESUME_KEY = "agents-console:resume";
interface Resume {
  agentId: string;
  conversationId: string | null;
}
function takeResume(): Resume | null {
  try {
    const raw = sessionStorage.getItem(RESUME_KEY);
    sessionStorage.removeItem(RESUME_KEY);
    return raw ? (JSON.parse(raw) as Resume) : null;
  } catch {
    return null;
  }
}

function lsRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function lsWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — the chat still works in memory */
  }
}

// The conversation tables are newer than the generated Supabase types,
// so they are reached through an untyped handle; every call is wrapped
// in try/catch with the localStorage fallback behind it.
const db = supabase as any;

async function runAgentRuntime(
  agentId: string,
  task: string,
  history: { role: string; content: string }[],
  conversationId?: string | null,
): Promise<any> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", {
    body: {
      agent_id: agentId,
      task,
      history,
      ...(conversationId ? { conversation_id: conversationId } : {}),
    },
  });
  if (error) {
    // The runtime answers failures with an honest JSON body (status
    // "error" / "unverified", or the no-credits message). supabase-js
    // surfaces non-2xx as an invoke error, so recover the body and let
    // it render as the agent's message — never swallowed.
    let payload: any = null;
    try {
      payload = await (error as any).context?.json?.();
    } catch {
      /* no readable body — fall through to the generic message */
    }
    if (payload && (payload.answer || payload.error)) {
      return {
        status: payload.status ?? "error",
        answer: payload.answer ?? payload.error,
        steps: payload.steps ?? [],
        credits_charged: payload.credits_charged ?? 0,
        provider: payload.provider ?? null,
      };
    }
    throw new Error(error.message || "The agent run failed.");
  }
  if (data?.error && !data?.answer) throw new Error(String(data.error));
  return data;
}

// Queue a message on the runtime's background task queue instead of
// running it now. Returns the queued task id, or — when a runtime
// without the enqueue mode answers (it runs the task synchronously
// and returns the finished result) — that result, so the caller can
// render it directly instead of running the task a second time.
async function enqueueAgentTask(
  agentId: string,
  task: string,
  history: { role: string; content: string }[],
  conversationId: string,
): Promise<{ taskId: string } | { syncResult: any }> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", {
    body: {
      mode: "enqueue",
      agent_id: agentId,
      task,
      history,
      conversation_id: conversationId,
    },
  });
  if (error) {
    let payload: any = null;
    try {
      payload = await (error as any).context?.json?.();
    } catch {
      /* no readable body — the generic failure below is honest */
    }
    throw new Error(
      payload?.error || error.message || "Could not queue the task.",
    );
  }
  if (data?.task_id) return { taskId: String(data.task_id) };
  if (data?.answer) return { syncResult: data };
  throw new Error("Could not queue the task.");
}

// Settle one write proposal (Job 6) through the runtime's
// approve/decline modes. The runtime answers handled outcomes with
// a 200 { status, answer }; anything else still carries its honest
// body, recovered the same way runAgentRuntime recovers run errors.
async function resolveApprovalRuntime(
  taskId: string,
  decision: "approve" | "decline",
): Promise<{ status: string; answer: string; kind?: string }> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", {
    body: { mode: decision, task_id: taskId },
  });
  if (error) {
    let payload: any = null;
    try {
      payload = await (error as any).context?.json?.();
    } catch {
      /* no readable body — the generic failure below is honest */
    }
    if (payload && (payload.answer || payload.error)) {
      return {
        status: String(payload.status ?? "error"),
        answer: String(payload.answer ?? payload.error),
      };
    }
    throw new Error(error.message || "That didn't go through.");
  }
  if (data?.error && !data?.answer) throw new Error(String(data.error));
  return {
    status: String(data?.status ?? "done"),
    answer: String(data?.answer ?? ""),
    kind: data?.kind,
  };
}

// Build the assistant chat message from a runtime result payload —
// the same shape the synchronous send path renders.
function agentMessageFrom(data: any): ChatMessage {
  return {
    id: newId(),
    role: "assistant",
    content: String(data?.answer ?? ""),
    steps: Array.isArray(data?.steps) ? data.steps : [],
    provider: data?.provider ?? null,
    credits:
      typeof data?.credits_charged === "number" ? data.credits_charged : null,
    status: data?.status ?? "done",
    created_at: new Date().toISOString(),
  };
}

// One approval prompt (Job 6): the plain-language summary of what
// the agent wants to do, with the member's two choices. Purely
// conversational — no tool names, no task ids, no machinery. Once
// settled, the buttons give way to the outcome line (the outcome
// also lands in the thread as its own assistant message).
function ApprovalCard({
  summary,
  outcome,
  busy,
  onDecision,
}: {
  summary: string;
  outcome: { answer: string; ok: boolean } | null;
  busy: boolean;
  onDecision: (decision: "approve" | "decline") => void;
}) {
  return (
    <div className="mt-2.5 rounded-2xl border border-emerald-500/25 bg-background/60 px-3 py-2.5">
      <p className="text-[13px] leading-snug text-foreground">{summary}</p>
      {outcome ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-muted-foreground">
          {outcome.ok && (
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
          )}
          <span>{outcome.answer}</span>
        </p>
      ) : (
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecision("approve")}
            className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] transition hover:opacity-90 disabled:opacity-50"
          >
            Yes, do it
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecision("decline")}
            className="rounded-full bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground ring-1 ring-border backdrop-blur transition hover:bg-muted disabled:opacity-50"
          >
            Not now
          </button>
          {busy && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          )}
        </div>
      )}
    </div>
  );
}

// Skill tile helpers — the same gradient/initials treatment as the
// classic console's Genius skills library.
const SKILL_GRADIENTS = [
  "from-cyan-500 to-teal-500",
  "from-emerald-500 to-teal-600",
  "from-fuchsia-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-sky-500 to-blue-600",
  "from-rose-500 to-pink-600",
];
const initialsOf = (name: string) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";
const gradientOf = (slug: string) =>
  SKILL_GRADIENTS[
    [...String(slug || "")].reduce((a, c) => a + c.charCodeAt(0), 0) %
      SKILL_GRADIENTS.length
  ];

export default function AgentsConsole({
  renderClassic,
}: {
  renderClassic: () => React.ReactNode;
}) {
  const { user } = useAuth();
  useConnectResult();
  const [view, setView] = useState<"chat" | "manage">("chat");

  const [agents, setAgents] = useState<CallAgent[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState("");

  const [skills, setSkills] = useState<any[] | null>(null);
  const [skillQuery, setSkillQuery] = useState("");
  const [addingSkill, setAddingSkill] = useState<string | null>(null);
  const [skillNote, setSkillNote] = useState("");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [runInBackground, setRunInBackground] = useState(false);
  const [bgAvailable, setBgAvailable] = useState(false);
  const [bgTasks, setBgTasks] = useState<BgTask[]>([]);
  const [closedCode, setClosedCode] = useState(() => {
    try {
      return localStorage.getItem(CLOSED_CODE) ?? "";
    } catch {
      return "";
    }
  });
  const [bgNote, setBgNote] = useState("");

  // Write-approval prompts (Job 6): proposals awaiting the member's
  // OK, keyed by their agent_tasks id, plus each settled outcome.
  const [approvalPrompts, setApprovalPrompts] = useState<ApprovalPrompt[]>(
    [],
  );
  const [approvalOutcomes, setApprovalOutcomes] = useState<
    Record<string, { answer: string; ok: boolean }>
  >({});
  const [approvalBusy, setApprovalBusy] = useState<
    Record<string, boolean>
  >({});

  // Scheduled jobs (Phase 3.2): the member's agent_schedules rows,
  // managed from the rail. Delete is two-step in-app (an armed
  // "Tap again to delete" state) — window.confirm never fires in
  // the app webview.
  const [schedules, setSchedules] = useState<AgentSchedule[]>([]);
  const [schedulesAvailable, setSchedulesAvailable] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState<
    Record<string, boolean>
  >({});
  const [scheduleDeleteArm, setScheduleDeleteArm] = useState<
    string | null
  >(null);
  const [scheduleNote, setScheduleNote] = useState("");

  const serverRef = useRef<boolean | null>(null);
  const bgServerRef = useRef<boolean | null>(null);
  const schedulesServerRef = useRef<boolean | null>(null);
  const deliveredBgRef = useRef<Set<string>>(new Set());
  const threadRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const resumeRef = useRef<Resume | null>(null);
  useEffect(() => {
    resumeRef.current ??= takeResume();
  }, []);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? null,
    [agents, selectedAgentId],
  );
  const team = useMemo(
    () =>
      [...agents].sort(
        (a, b) => Number(b.is_active) - Number(a.is_active),
      ),
    [agents],
  );
  const addedSkillNames = useMemo(
    () => new Set(agents.map((a) => String(a.name || "").toLowerCase())),
    [agents],
  );

  /* ── team ─────────────────────────────────────────────────────── */
  const loadAgents = useCallback(async () => {
    setLoadingAgents(true);
    setLoadError(null);
    try {
      const data = await callAgentsApi({ action: "list" });
      const list = (data.agents ?? []) as CallAgent[];
      setAgents(list);
      setBalance(data.balance ?? null);
      setIsAdmin(!!data.isAdmin);
      setSelectedAgentId((prev) =>
        prev && list.some((a) => a.id === prev)
          ? prev
          : (list.find((a) => a.id === resumeRef.current?.agentId)?.id ??
            list.find((a) => a.is_active)?.id ?? list[0]?.id ?? "")
      );
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : "Could not load your agents.",
      );
    } finally {
      setLoadingAgents(false);
    }
  }, []);

  useEffect(() => {
    void loadAgents();
  }, [loadAgents]);

  /* ── skills library (same source + import as the classic console) ── */
  useEffect(() => {
    let off = false;
    import("@/imagine-studio/lib/museSkills.generated")
      .then((m) => {
        if (!off) setSkills((m as any).MUSE_SKILLS as any[]);
      })
      .catch(() => {
        if (!off) setSkills([]);
      });
    return () => {
      off = true;
    };
  }, []);

  const addSkill = useCallback(
    async (s: any) => {
      const existing = agents.find(
        (a) => a.name.toLowerCase() === String(s.name).toLowerCase(),
      );
      if (existing) {
        setSelectedAgentId(existing.id);
        setDrawerOpen(false);
        return;
      }
      setAddingSkill(s.slug);
      setSkillNote("");
      try {
        const data = await callAgentsApi({
          action: "save",
          name: s.name,
          description: s.description,
          model: "llama-3.3-70b-versatile",
          system_prompt: String(s.body || "").slice(0, 19500),
          tools: ["Web search"],
        });
        await loadAgents();
        if (data?.agent?.id) {
          setSelectedAgentId(data.agent.id);
          setDrawerOpen(false);
        }
      } catch (e) {
        setSkillNote(
          e instanceof Error ? e.message : "Could not add that skill.",
        );
      } finally {
        setAddingSkill(null);
      }
    },
    [agents, loadAgents],
  );

  /* ── conversation persistence (server-first, local fallback) ──── */
  const probeServer = useCallback(async (): Promise<boolean> => {
    if (serverRef.current !== null) return serverRef.current;
    try {
      const { error } = await db
        .from("agent_conversations")
        .select("id")
        .limit(1);
      serverRef.current = !error;
    } catch {
      serverRef.current = false;
    }
    return serverRef.current;
  }, []);

  const fetchConversations = useCallback(
    async (agentId: string): Promise<Conversation[]> => {
      if (!user) return [];
      const locals = lsRead<Conversation[]>(LS_CONVS(user.id), []).filter(
        (c) => c.agent_id === agentId,
      );
      let server: Conversation[] = [];
      if (await probeServer()) {
        try {
          const { data, error } = await db
            .from("agent_conversations")
            .select("id, agent_id, title, created_at, updated_at")
            .eq("agent_id", agentId)
            .order("updated_at", { ascending: false });
          if (error) throw error;
          server = (data ?? []).map((r: any) => ({
            id: r.id,
            agent_id: r.agent_id,
            title: r.title ?? "Conversation",
            created_at: r.created_at,
            updated_at: r.updated_at,
            local: false,
          }));
        } catch {
          serverRef.current = false;
        }
      }
      return [...server, ...locals].sort((a, b) =>
        b.updated_at.localeCompare(a.updated_at)
      );
    },
    [user, probeServer],
  );

  const fetchMessages = useCallback(
    async (conv: Conversation): Promise<ChatMessage[]> => {
      if (!user) return [];
      const localMsgs =
        lsRead<Record<string, ChatMessage[]>>(LS_MSGS(user.id), {})[
          conv.id
        ] ?? [];
      if (conv.local) return localMsgs;
      try {
        const { data, error } = await db
          .from("agent_messages")
          .select("id, role, content, steps, provider, created_at")
          .eq("conversation_id", conv.id)
          .order("created_at", { ascending: true });
        if (error) throw error;
        return (data ?? []).map((r: any) => ({
          id: r.id,
          role: r.role === "user" ? "user" : "assistant",
          content: r.content,
          steps: (r.steps ?? undefined) as RuntimeStep[] | undefined,
          provider: r.provider ?? null,
          created_at: r.created_at,
        })) as ChatMessage[];
      } catch {
        return localMsgs;
      }
    },
    [user],
  );

  const createConversation = useCallback(
    async (agentId: string, title: string): Promise<Conversation> => {
      const now = new Date().toISOString();
      if (user && (await probeServer())) {
        try {
          const { data, error } = await db
            .from("agent_conversations")
            .insert({ user_id: user.id, agent_id: agentId, title })
            .select("id, agent_id, title, created_at, updated_at")
            .single();
          if (error) throw error;
          return {
            id: data.id,
            agent_id: data.agent_id,
            title: data.title ?? title,
            created_at: data.created_at,
            updated_at: data.updated_at,
            local: false,
          };
        } catch {
          serverRef.current = false;
        }
      }
      const conv: Conversation = {
        id: newId(),
        agent_id: agentId,
        title,
        created_at: now,
        updated_at: now,
        local: true,
      };
      if (user) {
        lsWrite(LS_CONVS(user.id), [
          conv,
          ...lsRead<Conversation[]>(LS_CONVS(user.id), []),
        ]);
      }
      return conv;
    },
    [user, probeServer],
  );

  const appendMessage = useCallback(
    async (conv: Conversation, msg: ChatMessage): Promise<void> => {
      if (!user) return;
      if (!conv.local) {
        try {
          const { error } = await db.from("agent_messages").insert({
            id: msg.id,
            conversation_id: conv.id,
            user_id: user.id,
            role: msg.role,
            content: msg.content,
            steps: msg.steps ?? null,
            provider: msg.provider ?? null,
          });
          if (error) throw error;
          await db
            .from("agent_conversations")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", conv.id);
          return;
        } catch {
          /* mirror locally below — the thread is never lost */
        }
      }
      const map = lsRead<Record<string, ChatMessage[]>>(LS_MSGS(user.id), {});
      map[conv.id] = [...(map[conv.id] ?? []), msg];
      lsWrite(LS_MSGS(user.id), map);
      if (conv.local) {
        const convs = lsRead<Conversation[]>(LS_CONVS(user.id), []).map(
          (c) =>
            c.id === conv.id
              ? { ...c, updated_at: new Date().toISOString() }
              : c,
        );
        lsWrite(LS_CONVS(user.id), convs);
      }
    },
    [user],
  );

  /* ── background tasks (agent_tasks; best-effort like threads) ── */
  // Latest-value mirrors so the 5s poller can deliver results into
  // whichever conversation is open without re-arming its interval.
  const stateRef = useRef({ activeConversationId, conversations });
  stateRef.current = { activeConversationId, conversations };
  const appendMessageRef = useRef(appendMessage);
  appendMessageRef.current = appendMessage;

  const probeBgTasks = useCallback(async (): Promise<boolean> => {
    if (bgServerRef.current !== null) return bgServerRef.current;
    try {
      const { error } = await db.from("agent_tasks").select("id").limit(1);
      bgServerRef.current = !error;
    } catch {
      bgServerRef.current = false;
    }
    return bgServerRef.current;
  }, []);

  // Append a finished task's answer to its conversation — once. The
  // delivered message carries the deterministic id bgResultMessageId
  // (task id) through the normal persistence path; the runtime's
  // drain writes the same row server-side when it finishes the task
  // (Phase 3.1), so before persisting we check whether that row is
  // already stored — and a reopened thread re-seeds the delivered
  // set from its own messages — so nothing is ever appended twice.
  const deliverBgResults = useCallback(async (tasks: BgTask[]) => {
    const { activeConversationId: convId, conversations: convs } =
      stateRef.current;
    if (!convId) return;
    const conv = convs.find((c) => c.id === convId);
    if (!conv) return;
    for (const t of tasks) {
      if (t.conversation_id !== convId) continue;
      if (!["done", "unverified", "error"].includes(t.status)) continue;
      if (deliveredBgRef.current.has(t.id)) continue;
      deliveredBgRef.current.add(t.id);
      let steps: RuntimeStep[] | undefined;
      try {
        const { data } = await db
          .from("agent_task_steps")
          .select("tool, args, result_summary")
          .eq("task_id", t.id)
          .order("created_at", { ascending: true });
        if (Array.isArray(data) && data.length) {
          steps = data.map((s: any) => ({
            tool: s.tool,
            args: s.args ?? undefined,
            result_summary: s.result_summary,
          }));
        }
      } catch {
        /* steps are decoration — the answer still delivers */
      }
      // A declined proposal settles server-side as status "error"
      // with the marker below — it is a normal outcome, not a
      // failure, so it delivers as a plain assistant message
      // carrying its stored answer, never the marker or a label.
      const declinedBg =
        t.status === "error" && t.error === "Declined by the member";
      const msg: ChatMessage = {
        id: bgResultMessageId(t.id),
        role: "assistant",
        content: declinedBg
          ? (t.result?.answer ?? "No problem — I didn't do it.")
          : t.status === "error"
            ? (t.error ||
              t.result?.answer ||
              "The background run failed.")
            : (t.result?.answer ??
              "The background run finished without an answer."),
        steps,
        provider: t.result?.provider ?? null,
        credits:
          typeof t.result?.credits_charged === "number"
            ? t.result.credits_charged
            : typeof t.credits_charged === "number"
              ? t.credits_charged
              : null,
        status: declinedBg ? "done" : t.status,
        created_at: t.finished_at ?? new Date().toISOString(),
      };
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
      );
      // The drain may already have stored this exact message
      // server-side (same deterministic id) — then there is
      // nothing to persist, only to render.
      void (async () => {
        if (!conv.local) {
          try {
            const { data } = await db
              .from("agent_messages")
              .select("id")
              .eq("id", msg.id)
              .maybeSingle();
            if (data) return;
          } catch {
            /* fall through to the normal persistence path */
          }
        }
        await appendMessageRef.current(conv, msg);
      })();
    }
  }, []);

  /* ── write approvals (Job 6) ──────────────────────────────────── */
  // Register proposals a run just made, tied to the message they
  // arrived with. Deduped by task id — the rail poll and the thread
  // reload discover the same rows through other paths.
  const registerApprovals = useCallback(
    (
      messageId: string | null,
      conversationId: string | null,
      list: PendingApproval[],
    ) => {
      if (!list.length) return;
      setApprovalPrompts((prev) => {
        const known = new Set(prev.map((p) => p.task_id));
        const add = list
          .filter((p) => p && p.task_id && !known.has(p.task_id))
          .map((p) => ({
            task_id: p.task_id,
            summary: p.summary,
            message_id: messageId,
            conversation_id: p.conversation_id ?? conversationId,
          }));
        return add.length ? [...prev, ...add] : prev;
      });
    },
    [],
  );

  // Re-read a conversation's still-unresolved proposals from
  // agent_tasks so their buttons come back after a reload.
  // Best-effort: any failure just leaves the prompts hidden.
  const loadApprovalsFor = useCallback(
    async (conversationId: string) => {
      if (!(await probeBgTasks())) return;
      try {
        const { data, error } = await db
          .from("agent_tasks")
          .select("id, task, result, conversation_id")
          .eq("conversation_id", conversationId)
          .eq("status", "awaiting_approval")
          .order("created_at", { ascending: true });
        if (error) throw error;
        const rows = (data ?? []) as any[];
        if (!rows.length) return;
        registerApprovals(
          null,
          conversationId,
          rows.map((r) => ({
            task_id: r.id,
            summary: String(
              r.result?.approval?.summary ??
                r.task ??
                "An action is waiting for your OK",
            ),
          })),
        );
      } catch {
        /* best-effort — the conversation itself is unaffected */
      }
    },
    [probeBgTasks, registerApprovals],
  );

  // Settle one proposal. The runtime's answer lands back in the
  // proposal's conversation as a normal assistant message (id
  // bgResultMessageId(task id) — a real uuid, so it persists, and
  // the background poller never delivers it a second time), the
  // prompt resolves inline, and the rail row flips to its final
  // state immediately.
  const handleApprovalDecision = useCallback(
    async (taskId: string, decision: "approve" | "decline") => {
      if (approvalBusy[taskId] || approvalOutcomes[taskId]) return;
      setApprovalBusy((prev) => ({ ...prev, [taskId]: true }));
      try {
        const res = await resolveApprovalRuntime(taskId, decision);
        const answer =
          res.answer ||
          (decision === "approve"
            ? "Done."
            : "No problem — I didn't do it.");
        // A browser or coding task has only started: its answer comes with the
        // poll below, when the run ends.
        if (res.status === "running") {
          setApprovalOutcomes((prev) => ({
            ...prev,
            [taskId]: { answer, ok: true },
          }));
          setBgTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    status: "running",
                    result: {
                      ...(t.result ?? {}),
                      [res.kind === "code" ? "code_run_id" : "browser_run_id"]: taskId,
                    },
                  }
                : t,
            ),
          );
          return;
        }
        const ok = res.status === "done";
        // A decline is a normal outcome, not a failure: the runtime
        // answers it with status "declined" and settles the row as
        // error / "Declined by the member" (the shape the rail
        // already reads as "Declined"). Mirror that exact shape
        // locally and land the outcome as a plain assistant
        // message — no error label.
        const declined = res.status === "declined";
        setApprovalOutcomes((prev) => ({
          ...prev,
          [taskId]: { answer, ok },
        }));
        setBgTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: ok ? "done" : "error",
                  result: { ...(t.result ?? {}), answer },
                  error: ok
                    ? null
                    : declined
                      ? "Declined by the member"
                      : answer,
                  finished_at: new Date().toISOString(),
                }
              : t,
          ),
        );
        const prompt = approvalPrompts.find((p) => p.task_id === taskId);
        const convId =
          prompt?.conversation_id ??
          bgTasks.find((t) => t.id === taskId)?.conversation_id ??
          stateRef.current.activeConversationId;
        const conv =
          stateRef.current.conversations.find((c) => c.id === convId) ??
          null;
        if (conv) {
          deliveredBgRef.current.add(taskId);
          const msg: ChatMessage = {
            id: bgResultMessageId(taskId),
            role: "assistant",
            content: answer,
            status: ok || declined ? "done" : "error",
            created_at: new Date().toISOString(),
          };
          if (stateRef.current.activeConversationId === conv.id) {
            setMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
            );
          }
          void appendMessageRef.current(conv, msg);
        }
      } catch (e) {
        setApprovalOutcomes((prev) => ({
          ...prev,
          [taskId]: {
            answer:
              e instanceof Error
                ? e.message
                : "That didn't go through — please try again.",
            ok: false,
          },
        }));
      } finally {
        setApprovalBusy((prev) => ({ ...prev, [taskId]: false }));
      }
    },
    [approvalBusy, approvalOutcomes, approvalPrompts, bgTasks],
  );

  useEffect(() => {
    if (!user) {
      setBgAvailable(false);
      setBgTasks([]);
      return;
    }
    let off = false;
    const tick = async () => {
      const ok = await probeBgTasks();
      if (off) return;
      setBgAvailable(ok);
      if (!ok) return;
      try {
        const { data, error } = await db
          .from("agent_tasks")
          .select(
            "id, agent_id, conversation_id, task, status, result, error, credits_charged, created_at, finished_at",
          )
          .order("created_at", { ascending: false })
          .limit(30);
        if (error) throw error;
        if (off) return;
        const rows = (data ?? []) as BgTask[];
        setBgTasks(rows);
        // Proposals surface in the chat too (Job 6): any task still
        // waiting on the member's OK joins the prompt list for its
        // conversation, whichever path created it.
        registerApprovals(
          null,
          null,
          rows
            .filter((t) => t.status === "awaiting_approval")
            .map((t) => ({
              task_id: t.id,
              summary:
                t.result?.approval?.summary ??
                t.task ??
                "An action is waiting for your OK",
              conversation_id: t.conversation_id,
            })),
        );
        void deliverBgResults(rows);
      } catch {
        bgServerRef.current = false;
        if (!off) setBgAvailable(false);
      }
    };
    void tick();
    const iv = setInterval(() => void tick(), 5000);
    return () => {
      off = true;
      clearInterval(iv);
    };
  }, [user, probeBgTasks, deliverBgResults, registerApprovals]);

  /* ── scheduled jobs (agent_schedules; best-effort like tasks) ── */
  const probeSchedules = useCallback(async (): Promise<boolean> => {
    if (schedulesServerRef.current !== null) {
      return schedulesServerRef.current;
    }
    try {
      const { error } = await db
        .from("agent_schedules")
        .select("id")
        .limit(1);
      schedulesServerRef.current = !error;
    } catch {
      schedulesServerRef.current = false;
    }
    return schedulesServerRef.current;
  }, []);

  const loadSchedules = useCallback(async () => {
    if (!(await probeSchedules())) {
      setSchedulesAvailable(false);
      return;
    }
    try {
      const { data, error } = await db
        .from("agent_schedules")
        .select(
          "id, agent_id, conversation_id, instruction, schedule_kind, hour, minute, weekday, timezone, next_run_at, last_run_at, is_active, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setSchedules((data ?? []) as AgentSchedule[]);
      setSchedulesAvailable(true);
    } catch {
      schedulesServerRef.current = false;
      setSchedulesAvailable(false);
    }
  }, [probeSchedules]);

  useEffect(() => {
    if (!user) {
      setSchedules([]);
      setSchedulesAvailable(false);
      return;
    }
    void loadSchedules();
    const iv = setInterval(() => void loadSchedules(), 15000);
    return () => clearInterval(iv);
  }, [user, loadSchedules]);

  const toggleScheduleActive = useCallback(
    async (s: AgentSchedule) => {
      if (scheduleBusy[s.id]) return;
      setScheduleBusy((prev) => ({ ...prev, [s.id]: true }));
      setScheduleNote("");
      try {
        const { error } = await db
          .from("agent_schedules")
          .update({
            is_active: !s.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq("id", s.id);
        if (error) throw error;
        setSchedules((prev) =>
          prev.map((x) =>
            x.id === s.id ? { ...x, is_active: !x.is_active } : x,
          ),
        );
      } catch {
        setScheduleNote("That change didn't go through — please try again.");
      } finally {
        setScheduleBusy((prev) => ({ ...prev, [s.id]: false }));
      }
    },
    [scheduleBusy],
  );

  const deleteSchedule = useCallback(
    async (s: AgentSchedule) => {
      if (scheduleBusy[s.id]) return;
      // Two-step in-app confirm: the first tap arms the button,
      // the second deletes — window.confirm never fires in the
      // app webview.
      if (scheduleDeleteArm !== s.id) {
        setScheduleDeleteArm(s.id);
        return;
      }
      setScheduleBusy((prev) => ({ ...prev, [s.id]: true }));
      setScheduleNote("");
      try {
        const { error } = await db
          .from("agent_schedules")
          .delete()
          .eq("id", s.id);
        if (error) throw error;
        setSchedules((prev) => prev.filter((x) => x.id !== s.id));
        setScheduleDeleteArm(null);
      } catch {
        setScheduleNote("That delete didn't go through — please try again.");
      } finally {
        setScheduleBusy((prev) => ({ ...prev, [s.id]: false }));
      }
    },
    [scheduleBusy, scheduleDeleteArm],
  );

  // Remember which background answers a loaded thread already holds,
  // so the poller never delivers them a second time.
  const seedDelivered = useCallback((msgs: ChatMessage[]) => {
    for (const m of msgs) {
      if (m.id.startsWith("bgtask-")) {
        // Legacy local-only deliveries (never persisted server-side).
        deliveredBgRef.current.add(m.id.slice("bgtask-".length));
        continue;
      }
      const taskId = bgTaskIdFromMessageId(m.id);
      if (taskId) deliveredBgRef.current.add(taskId);
    }
  }, []);

  /* ── selection: load the agent's threads, open the latest ─────── */
  useEffect(() => {
    if (!selectedAgentId || !user) {
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      return;
    }
    let off = false;
    (async () => {
      const convs = await fetchConversations(selectedAgentId);
      if (off) return;
      setConversations(convs);
      const first =
        convs.find((c) => c.id === resumeRef.current?.conversationId) ??
        convs[0];
      resumeRef.current = null;
      if (first) {
        setActiveConversationId(first.id);
        const msgs = await fetchMessages(first);
        if (!off) {
          seedDelivered(msgs);
          setMessages(msgs);
          void loadApprovalsFor(first.id);
        }
      } else {
        setActiveConversationId(null);
        setMessages([]);
      }
    })();
    return () => {
      off = true;
    };
  }, [
    selectedAgentId,
    user,
    fetchConversations,
    fetchMessages,
    seedDelivered,
    loadApprovalsFor,
  ]);

  const openConversation = useCallback(
    async (conv: Conversation) => {
      setActiveConversationId(conv.id);
      const msgs = await fetchMessages(conv);
      seedDelivered(msgs);
      setMessages(msgs);
      void loadApprovalsFor(conv.id);
    },
    [fetchMessages, seedDelivered, loadApprovalsFor],
  );

  const rememberPlace = () => {
    try {
      sessionStorage.setItem(
        RESUME_KEY,
        JSON.stringify({
          agentId: selectedAgentId,
          conversationId: activeConversationId,
        }),
      );
    } catch {
      /* storage unavailable: the latest conversation opens instead */
    }
  };

  const newChat = useCallback(() => {
    setActiveConversationId(null);
    setMessages([]);
    inputRef.current?.focus();
  }, []);

  /* ── keep the thread pinned to the latest message ─────────────── */
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  /* ── send (background): queue it; the poller delivers the answer ── */
  const sendBackground = useCallback(
    async (text: string) => {
      if (!selectedAgent || !user) return;
      const history = messages
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));
      const userMsg: ChatMessage = {
        id: newId(),
        role: "user",
        content: text,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      let conv =
        conversations.find((c) => c.id === activeConversationId) ?? null;
      try {
        if (!conv) {
          conv = await createConversation(
            selectedAgent.id,
            text.slice(0, 48),
          );
          setConversations((prev) => [conv as Conversation, ...prev]);
          setActiveConversationId(conv.id);
        }
        await appendMessage(conv, userMsg);
        const queued = await enqueueAgentTask(
          selectedAgent.id,
          text,
          history,
          conv.id,
        );
        if ("syncResult" in queued) {
          // A runtime without the enqueue mode ran the task
          // synchronously and returned the finished result — render
          // it here; never run the task a second time.
          const agentMsg = agentMessageFrom(queued.syncResult);
          setMessages((prev) => [...prev, agentMsg]);
          await appendMessage(conv, agentMsg);
          if (Array.isArray(queued.syncResult?.pending_approvals)) {
            registerApprovals(
              agentMsg.id,
              conv.id,
              queued.syncResult.pending_approvals,
            );
          }
          return;
        }
        setBgNote("");
        setBgTasks((prev) => [
          {
            id: queued.taskId,
            agent_id: selectedAgent.id,
            conversation_id: conv.id,
            task: text,
            status: "queued",
            result: null,
            error: null,
            credits_charged: 0,
            created_at: new Date().toISOString(),
            finished_at: null,
          },
          ...prev.filter((t) => t.id !== queued.taskId),
        ]);
      } catch {
        // The queue refused the task — run it inline instead, and
        // say so plainly above the composer.
        setBgNote("Background tasks unavailable right now");
        try {
          const data = await runAgentRuntime(
            selectedAgent.id,
            text,
            history,
            conv?.id ?? null,
          );
          const agentMsg = agentMessageFrom(data);
          setMessages((prev) => [...prev, agentMsg]);
          if (conv) {
            await appendMessage(conv, agentMsg);
            if (Array.isArray(data?.pending_approvals)) {
              registerApprovals(agentMsg.id, conv.id, data.pending_approvals);
            }
          }
        } catch (e2) {
          setMessages((prev) => [
            ...prev,
            {
              id: newId(),
              role: "assistant",
              content:
                e2 instanceof Error ? e2.message : "The run failed.",
              status: "error",
              created_at: new Date().toISOString(),
            },
          ]);
        }
      }
    },
    [
      selectedAgent,
      user,
      messages,
      conversations,
      activeConversationId,
      createConversation,
      appendMessage,
      registerApprovals,
    ],
  );

  /* ── send ─────────────────────────────────────────────────────── */
  const send = useCallback(
    async (raw?: string) => {
      const text = (raw ?? input).trim();
      if (!text || !selectedAgent) return;
      if (runInBackground) {
        // Fire-and-forget never waits on the synchronous `sending`
        // lock. If the task tables are not there yet, note it and
        // run the message synchronously below, exactly as before.
        setInput("");
        if (await probeBgTasks()) {
          void sendBackground(text);
          return;
        }
        setBgNote("Background tasks unavailable right now");
      }
      if (sending) return;
      setInput("");
      const history = messages
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));
      const userMsg: ChatMessage = {
        id: newId(),
        role: "user",
        content: text,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setSending(true);
      try {
        let conv =
          conversations.find((c) => c.id === activeConversationId) ?? null;
        if (!conv) {
          conv = await createConversation(
            selectedAgent.id,
            text.slice(0, 48),
          );
          setConversations((prev) => [conv as Conversation, ...prev]);
          setActiveConversationId(conv.id);
        }
        await appendMessage(conv, userMsg);
        const data = await runAgentRuntime(
          selectedAgent.id,
          text,
          history,
          conv.id,
        );
        const agentMsg: ChatMessage = {
          id: newId(),
          role: "assistant",
          content: String(data?.answer ?? ""),
          steps: Array.isArray(data?.steps) ? data.steps : [],
          provider: data?.provider ?? null,
          credits:
            typeof data?.credits_charged === "number"
              ? data.credits_charged
              : null,
          status: data?.status ?? "done",
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, agentMsg]);
        await appendMessage(conv, agentMsg);
        if (Array.isArray(data?.pending_approvals)) {
          registerApprovals(agentMsg.id, conv.id, data.pending_approvals);
        }
        setConversations((prev) =>
          [...prev].sort((a, b) =>
            b.updated_at.localeCompare(a.updated_at)
          ),
        );
      } catch (e) {
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: "assistant",
            content:
              e instanceof Error ? e.message : "The run failed.",
            status: "error",
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [
      input,
      sending,
      selectedAgent,
      messages,
      conversations,
      activeConversationId,
      createConversation,
      appendMessage,
      runInBackground,
      probeBgTasks,
      sendBackground,
      registerApprovals,
    ],
  );

  /* ── manage view: the classic console, untouched ──────────────── */
  if (view === "manage") {
    return (
      <div className="ac-fadeup">
        <div className="mb-4 flex items-center gap-3">
          <Button
            variant="outline"
            className="rounded-full border-border bg-background/60 backdrop-blur hover:bg-muted"
            onClick={() => {
              setView("chat");
              void loadAgents();
            }}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to chat
          </Button>
          <h3 className="text-base font-bold tracking-tight text-foreground">
            Manage agents
          </h3>
        </div>
        {renderClassic()}
      </div>
    );
  }

  const persona = selectedAgent
    ? personaForModel(selectedAgent.model)
    : null;
  // One browser at a time per member.
  const browserTask = bgTasks.find(
    (t) => t.status === "running" && t.result?.browser_run_id,
  );
  // The latest coding task stays until the member closes it, so its files
  // can still be downloaded.
  const latestCode = bgTasks.find((t) => t.result?.code_run_id);
  const codeTask = latestCode?.id === closedCode ? null : latestCode;
  const skillNeedle = skillQuery.trim().toLowerCase();
  const skillList = (skills ?? [])
    .filter(
      (s) =>
        !skillNeedle ||
        `${s.name} ${s.description} ${s.slug}`
          .toLowerCase()
          .includes(skillNeedle),
    )
    .slice(0, 40);

  return (
    <div className="relative">
      <style>{CONSOLE_CSS}</style>
      <MorningBrief />
      <div
        className={`${GLASS_PANEL} relative flex h-[76dvh] min-h-[560px] overflow-hidden`}
      >
        {drawerOpen && (
          <button
            aria-label="Close panel"
            className="absolute inset-0 z-30 bg-background/60 backdrop-blur-sm lg:hidden"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        {/* ── LEFT RAIL ─────────────────────────────────────────── */}
        <aside
          className={`absolute inset-y-0 left-0 z-40 flex w-[300px] shrink-0 flex-col border-r border-border bg-card/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:z-auto lg:w-72 lg:translate-x-0 lg:bg-card/40 ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
            {/* Your team */}
            <p className={FIELD_LABEL}>Your team</p>
            <div className="mt-2 space-y-1">
              {loadingAgents && (
                <div className="flex items-center gap-2 px-1 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading your agents…
                </div>
              )}
              {!loadingAgents && loadError && (
                <div className="px-1 py-2 text-xs text-destructive">
                  {loadError}
                </div>
              )}
              {!loadingAgents && !loadError && team.length === 0 && (
                <div className="px-1 py-2 text-xs text-muted-foreground">
                  No agents yet — add one from the skills library below, or
                  build your own under Manage agents.
                </div>
              )}
              {team.map((a) => {
                const p = personaForModel(a.model);
                const selected = a.id === selectedAgentId;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedAgentId(a.id);
                      setDrawerOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition ${
                      selected
                        ? "bg-card shadow-[0_8px_20px_rgba(6,78,59,0.10)] ring-2 ring-emerald-400/70"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    <span className="relative shrink-0">
                      <img
                        src={p.img}
                        alt={`${p.role} character`}
                        className="h-9 w-9 rounded-lg bg-background/60 object-contain p-0.5"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-card ${
                          a.is_active
                            ? "bg-emerald-500"
                            : "bg-muted-foreground/40"
                        }`}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {a.name}
                      </span>
                      <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        {p.role}
                        {a.is_active ? "" : " · Paused"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Skills library */}
            <div className="mt-5 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <p className={FIELD_LABEL}>Skills library</p>
            </div>
            <Input
              value={skillQuery}
              onChange={(e) => setSkillQuery(e.target.value)}
              placeholder="Search skills…"
              className="mt-2 h-9 rounded-full"
            />
            <div className="mt-2 max-h-60 space-y-0.5 overflow-y-auto pr-0.5">
              {skills === null && (
                <div className="flex items-center gap-2 px-1 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading the Genius skills library…
                </div>
              )}
              {skills !== null &&
                skillList.map((s) => {
                  const added = addedSkillNames.has(
                    String(s.name).toLowerCase(),
                  );
                  const busy = addingSkill === s.slug;
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      disabled={busy}
                      onClick={() => void addSkill(s)}
                      title={s.description}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-muted/60 disabled:opacity-60"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${gradientOf(s.slug)} text-[11px] font-bold text-white shadow`}
                      >
                        {initialsOf(s.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-foreground">
                          {s.name}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {added ? "On your team" : s.source}
                        </span>
                      </span>
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                      ) : added ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  );
                })}
              {skills !== null && skillList.length === 0 && (
                <div className="px-1 py-2 text-xs text-muted-foreground">
                  No skills match that search.
                </div>
              )}
            </div>
            {skillNote && (
              <div className="mt-1.5 px-1 text-xs text-destructive">
                {skillNote}
              </div>
            )}

            {/* Background tasks — renders only when agent_tasks exists */}
            {bgAvailable && (
              <>
                <div className="mt-5 flex items-center gap-2">
                  <ListChecks className="h-3.5 w-3.5 text-primary" />
                  <p className={FIELD_LABEL}>Background tasks</p>
                </div>
                <div className="mt-2 space-y-1">
                  {bgTasks.length === 0 && (
                    <div className="px-1 py-1 text-[11px] leading-snug text-muted-foreground">
                      Nothing queued. Turn on Background in the composer
                      and a message runs here while you keep working.
                    </div>
                  )}
                  {bgTasks.slice(0, 12).map((t) => {
                    const agentName =
                      agents.find((a) => a.id === t.agent_id)?.name ??
                      "Agent";
                    const snippet =
                      t.task.length > 42
                        ? `${t.task.slice(0, 42)}…`
                        : t.task;
                    const awaiting = t.status === "awaiting_approval";
                    const declined =
                      t.status === "error" &&
                      t.error === "Declined by the member";
                    const outcome = approvalOutcomes[t.id] ?? null;
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl px-2 py-1.5"
                        title={t.task}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                              t.status === "running"
                                ? "animate-pulse bg-emerald-500"
                                : t.status === "queued" || awaiting
                                  ? "bg-amber-500"
                                  : t.status === "done"
                                    ? "bg-emerald-500"
                                    : t.status === "unverified"
                                      ? "bg-amber-500"
                                      : declined
                                        ? "bg-muted-foreground/40"
                                        : "bg-destructive"
                            }`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-foreground">
                              {snippet}
                            </span>
                            <span className="block text-[10px] text-muted-foreground">
                              {agentName} ·{" "}
                              {t.status === "done"
                                ? "Done"
                                : t.status === "running"
                                  ? "Running…"
                                  : t.status === "queued"
                                    ? "Queued"
                                    : awaiting
                                      ? "Waiting for your OK"
                                      : t.status === "unverified"
                                        ? "Unverified"
                                        : declined
                                          ? "Declined"
                                          : "Failed"}
                            </span>
                          </span>
                          {(t.status === "queued" ||
                            t.status === "running") && (
                            <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                          )}
                          {t.status === "done" && (
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          )}
                        </div>
                        {awaiting &&
                          (outcome ? (
                            <p className="mt-1.5 pl-[18px] text-[11px] leading-snug text-muted-foreground">
                              {outcome.answer}
                            </p>
                          ) : (
                            <div className="mt-1.5 flex items-center gap-1.5 pl-[18px]">
                              <button
                                type="button"
                                disabled={!!approvalBusy[t.id]}
                                onClick={() =>
                                  void handleApprovalDecision(
                                    t.id,
                                    "approve",
                                  )
                                }
                                className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                              >
                                Yes, do it
                              </button>
                              <button
                                type="button"
                                disabled={!!approvalBusy[t.id]}
                                onClick={() =>
                                  void handleApprovalDecision(
                                    t.id,
                                    "decline",
                                  )
                                }
                                className="rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50"
                              >
                                Not now
                              </button>
                              {!!approvalBusy[t.id] && (
                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                              )}
                            </div>
                          ))}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <MemorySection />
            <ConnectedAppsSection onLeave={rememberPlace} />

            {/* Scheduled jobs — renders only when agent_schedules exists */}
            {schedulesAvailable && (
              <>
                <div className="mt-5 flex items-center gap-2">
                  <CalendarClock className="h-3.5 w-3.5 text-primary" />
                  <p className={FIELD_LABEL}>Scheduled jobs</p>
                </div>
                <div className="mt-2 space-y-1">
                  {schedules.length === 0 && (
                    <div className="px-1 py-1 text-[11px] leading-snug text-muted-foreground">
                      No scheduled jobs yet. Ask an agent to do something
                      every day or every week, approve it, and it runs
                      here on schedule.
                    </div>
                  )}
                  {schedules.slice(0, 12).map((s) => {
                    const agentName =
                      agents.find((a) => a.id === s.agent_id)?.name ??
                      "Agent";
                    const snippet =
                      s.instruction.length > 42
                        ? `${s.instruction.slice(0, 42)}…`
                        : s.instruction;
                    const armed = scheduleDeleteArm === s.id;
                    const busy = !!scheduleBusy[s.id];
                    return (
                      <div
                        key={s.id}
                        className="rounded-xl px-2 py-1.5"
                        title={s.instruction}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                              s.is_active
                                ? "bg-emerald-500"
                                : "bg-muted-foreground/40"
                            }`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-foreground">
                              {snippet}
                            </span>
                            <span className="block text-[10px] text-muted-foreground">
                              {agentName} · {schedulePlainWords(s)} (
                              {s.timezone})
                            </span>
                            <span className="block text-[10px] text-muted-foreground">
                              {s.is_active
                                ? `Next run: ${scheduleRunLabel(s)}`
                                : "Paused"}
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 pl-[18px]">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleScheduleActive(s)}
                            className="flex items-center gap-1 rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50"
                          >
                            {s.is_active ? (
                              <>
                                <Pause className="h-3 w-3" /> Pause
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" /> Resume
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void deleteSchedule(s)}
                            className={armed
                              ? "flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-50"
                              : "flex items-center gap-1 rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50"}
                          >
                            <Trash2 className="h-3 w-3" />
                            {armed ? "Tap again to delete" : "Delete"}
                          </button>
                          {busy && (
                            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {scheduleNote && (
                  <div className="mt-1.5 px-1 text-xs text-destructive">
                    {scheduleNote}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Rail footer: manage + credits */}
          <div className="border-t border-border px-3 py-3">
            <Button
              variant="outline"
              className="w-full rounded-full border-border bg-background/60 backdrop-blur hover:bg-muted"
              onClick={() => setView("manage")}
            >
              <Settings2 className="mr-1.5 h-4 w-4" /> Manage agents
            </Button>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              {isAdmin
                ? "Admin account — runs are not billed."
                : balance !== null
                  ? `${balance} AI credits available · each run bills 1 credit, or more for long tasks; browser tasks about 1 per step`
                  : "Each run bills 1 credit, or more for long tasks."}
              {!isAdmin && (
                <>
                  {" · "}
                  <button type="button" onClick={() => openBuyCredits()} className="font-medium text-primary underline-offset-2 hover:underline">Buy credits</button>
                </>
              )}
            </p>
          </div>
        </aside>

        {/* ── CENTER: the chat ──────────────────────────────────── */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Agent header */}
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full px-2.5 lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open agents panel"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            {selectedAgent && persona ? (
              <>
                <img
                  src={persona.img}
                  alt={`${persona.role} character`}
                  className="h-10 w-10 shrink-0 rounded-xl bg-background/60 object-contain p-0.5"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold tracking-tight text-foreground">
                    {selectedAgent.name}
                  </h3>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {persona.role} — {persona.skill}
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-background/70 px-2.5 py-1 text-[11px] font-medium text-foreground backdrop-blur">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      selectedAgent.is_active
                        ? "animate-pulse bg-emerald-500"
                        : "bg-muted-foreground/40"
                    }`}
                  />
                  {selectedAgent.is_active ? "Active" : "Paused"}
                </span>
              </>
            ) : (
              <div className="flex-1 text-sm text-muted-foreground">
                {loadingAgents
                  ? "Loading your agents…"
                  : "Pick an agent from the panel to start."}
              </div>
            )}
          </div>

          {/* Conversation switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border px-4 py-2">
            <button
              type="button"
              onClick={newChat}
              className="flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> New chat
            </button>
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => void openConversation(c)}
                title={c.title}
                className={`max-w-[160px] shrink-0 truncate rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  c.id === activeConversationId
                    ? "bg-card text-foreground ring-2 ring-emerald-400/70"
                    : "bg-muted/50 text-muted-foreground ring-1 ring-border hover:text-foreground"
                }`}
              >
                {c.title || "Conversation"}
              </button>
            ))}
            {conversations.length === 0 && (
              <span className="text-[11px] text-muted-foreground">
                No saved threads yet — your first message starts one.
              </span>
            )}
          </div>

          {/* Thread */}
          <div
            ref={threadRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4"
          >
            {selectedAgent && messages.length === 0 && !sending && (
              <div className="ac-fadeup flex flex-col items-center px-4 py-8 text-center">
                <div className="ac-float">
                  <img
                    src={persona?.img}
                    alt={`${persona?.role ?? "Agent"} character`}
                    className="h-28 w-auto object-contain drop-shadow-[0_18px_24px_rgba(6,78,59,0.28)]"
                  />
                </div>
                <h4 className="mt-3 text-base font-bold tracking-tight text-foreground">
                  Ask {selectedAgent.name} anything
                </h4>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Answers come only from your own records and the sources it
                  reads — this agent can use your CRM, Journey, Resources
                  and LightPaper, search the web and read pages, and
                  says so plainly when something is not there.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="rounded-full bg-background/60 px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-border backdrop-blur transition hover:bg-muted"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <GoogleConnectCard invite onLeave={rememberPlace} />
              </div>
            )}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={m.id} className="ac-fadeup flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm text-white shadow-[0_8px_20px_rgba(16,185,129,0.25)] sm:max-w-[75%]">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="ac-fadeup flex items-start gap-2.5">
                  <img
                    src={persona?.img}
                    alt=""
                    className="mt-1 h-8 w-8 shrink-0 rounded-lg bg-background/60 object-contain p-0.5"
                  />
                  <div className="min-w-0 max-w-[85%] rounded-3xl rounded-tl-md border border-border bg-card/70 px-4 py-2.5 backdrop-blur-xl sm:max-w-[75%]">
                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {m.content}
                    </div>
                    {m.status === "unverified" && (
                      <span className="mt-2 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                        Unverified — read with care
                      </span>
                    )}
                    {m.status === "error" && (
                      <span className="mt-2 inline-block rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                        Run error
                      </span>
                    )}
                    {needsGoogle(m.steps) && (
                      <GoogleConnectCard
                        onLeave={rememberPlace}
                        onRetry={i === messages.length - 1 && !sending &&
                            messages[i - 1]?.role === "user" &&
                            !m.steps?.some((s) => s.tool === "google_connect")
                          ? () => void send(messages[i - 1].content)
                          : undefined}
                      />
                    )}
                    {approvalPrompts
                      .filter((p) => p.message_id === m.id)
                      .map((p) => (
                        <ApprovalCard
                          key={p.task_id}
                          summary={p.summary}
                          outcome={approvalOutcomes[p.task_id] ?? null}
                          busy={!!approvalBusy[p.task_id]}
                          onDecision={(d) =>
                            void handleApprovalDecision(p.task_id, d)
                          }
                        />
                      ))}
                  </div>
                </div>
              ),
            )}

            {/* Proposals re-found on thread load (or made by a
                background run) render at the end of the thread. */}
            {approvalPrompts
              .filter(
                (p) =>
                  p.message_id === null &&
                  p.conversation_id === activeConversationId,
              )
              .map((p) => (
                <div
                  key={p.task_id}
                  className="ac-fadeup flex items-start gap-2.5"
                >
                  <img
                    src={persona?.img}
                    alt=""
                    className="mt-1 h-8 w-8 shrink-0 rounded-lg bg-background/60 object-contain p-0.5"
                  />
                  <div className="min-w-0 max-w-[85%] sm:max-w-[75%]">
                    <ApprovalCard
                      summary={p.summary}
                      outcome={approvalOutcomes[p.task_id] ?? null}
                      busy={!!approvalBusy[p.task_id]}
                      onDecision={(d) =>
                        void handleApprovalDecision(p.task_id, d)
                      }
                    />
                  </div>
                </div>
              ))}

            {sending && selectedAgent && (
              <div className="ac-fadeup flex items-start gap-2.5">
                <img
                  src={persona?.img}
                  alt=""
                  className="ac-avatar-live mt-1 h-8 w-8 shrink-0 rounded-lg bg-background/60 object-contain p-0.5"
                />
                <div className="rounded-3xl rounded-tl-md border border-border bg-card/70 px-4 py-2.5 backdrop-blur-xl">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Working…
                  </div>
                </div>
              </div>
            )}
          </div>

          {browserTask && (
            <BrowserRunPanel key={browserTask.id} taskId={browserTask.id} />
          )}
          {codeTask && (
            <CodeRunPanel
              key={codeTask.id}
              taskId={codeTask.id}
              onClose={() => {
                setClosedCode(codeTask.id);
                try {
                  localStorage.setItem(CLOSED_CODE, codeTask.id);
                } catch {
                  /* it only comes back after a reload */
                }
              }}
            />
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="border-t border-border p-3 sm:p-4"
          >
            <div className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={
                  selectedAgent
                    ? `Message ${selectedAgent.name}…`
                    : "Pick an agent to start"
                }
                rows={1}
                disabled={!selectedAgent || sending}
                className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border-input bg-background/60 backdrop-blur transition focus-visible:ring-2 focus-visible:ring-emerald-400/60"
              />
              <button
                type="button"
                onClick={() => setRunInBackground((v) => !v)}
                aria-pressed={runInBackground}
                disabled={!selectedAgent}
                title="Run in background — the answer lands in this chat when it's ready"
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition disabled:opacity-50 ${
                  runInBackground
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_6px_16px_rgba(16,185,129,0.45)]"
                    : "bg-background/60 text-muted-foreground ring-1 ring-border backdrop-blur hover:text-foreground"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Background</span>
              </button>
              <Button
                type="submit"
                disabled={!input.trim() || sending || !selectedAgent}
                className="h-11 w-11 shrink-0 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 p-0 text-white shadow-[0_6px_16px_rgba(16,185,129,0.45)] transition hover:opacity-90"
                aria-label="Send message"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            {bgNote && (
              <p className="mt-2 text-[10px] font-medium text-amber-600">
                {bgNote}
              </p>
            )}
            <p className="mt-2 text-[10px] text-muted-foreground">
              {isAdmin
                ? "Admin account — runs are not billed."
                : "Each run bills 1 credit, or more for long tasks."}{" "}
              Answers are checked against your records before they are
              shown.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}

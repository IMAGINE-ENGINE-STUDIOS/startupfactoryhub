import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Globe,
  KanbanSquare,
  KeyRound,
  Layers,
  ListChecks,
  Loader2,
  PanelLeft,
  Plus,
  Route,
  Search,
  Send,
  Settings2,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { callAgentsApi, personaForModel } from "./agentShared";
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

// The runtime's REAL toolset — the honest list shown in the rail.
const RUNTIME_TOOLS: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  blurb: string;
}[] = [
  {
    label: "CRM",
    icon: KanbanSquare,
    blurb: "Search and read your CRM contacts and cards.",
  },
  {
    label: "Journey",
    icon: Route,
    blurb: "Read your profile, company and roadmap progress.",
  },
  {
    label: "Resources",
    icon: BookOpen,
    blurb: "Search the platform resource library.",
  },
  {
    label: "LightPaper",
    icon: FileText,
    blurb: "List and read your LightPaper documents.",
  },
  {
    label: "Web search",
    icon: Search,
    blurb: "Search the web.",
  },
  {
    label: "Web fetch",
    icon: Globe,
    blurb: "Read a web page.",
  },
  {
    label: "Vault keys",
    icon: KeyRound,
    blurb: "Your saved keys power your agents.",
  },
];

const PROVIDER_LABELS: Record<string, string> = {
  gemini: "Gemini",
  openai: "OpenAI",
  groq: "Groq",
};

const STARTERS = [
  "Find a contact in my CRM",
  "List my LightPaper documents",
  "How is my startup journey going?",
  "Search the resources for pitch help",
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

// A background task row (agent_tasks, migration 20261201030000). The
// runtime's drain worker runs these through the same agent core as a
// live chat run; the console polls for outcomes and delivers finished
// answers into the conversation they were sent from.
interface BgTask {
  id: string;
  agent_id: string | null;
  conversation_id: string | null;
  task: string;
  status: string; // queued | running | done | unverified | error
  result: {
    answer?: string;
    provider?: string | null;
    credits_charged?: number;
  } | null;
  error: string | null;
  credits_charged: number | null;
  created_at: string;
  finished_at: string | null;
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const LS_CONVS = (uid: string) => `agents-console:v1:${uid}:conversations`;
const LS_MSGS = (uid: string) => `agents-console:v1:${uid}:messages`;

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
): Promise<any> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", {
    body: { agent_id: agentId, task, history },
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

function StepsBlock({ steps }: { steps: RuntimeStep[] }) {
  const [open, setOpen] = useState(false);
  if (!steps.length) return null;
  return (
    <div className="mt-2.5 border-t border-border/70 pt-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground transition hover:text-foreground"
      >
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
        {steps.length} tool {steps.length === 1 ? "step" : "steps"}
      </button>
      {open && (
        <ul className="mt-1.5 space-y-1.5">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-xs">
              <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                {s.tool}
              </span>
              <span className="text-muted-foreground">{s.result_summary}</span>
            </li>
          ))}
        </ul>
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
  const [bgNote, setBgNote] = useState("");

  const serverRef = useRef<boolean | null>(null);
  const bgServerRef = useRef<boolean | null>(null);
  const deliveredBgRef = useRef<Set<string>>(new Set());
  const threadRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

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
          : (list.find((a) => a.is_active)?.id ?? list[0]?.id ?? "")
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
  // delivered message carries id `bgtask-<task id>` through the normal
  // persistence path, so a reopened thread re-seeds the delivered set
  // from its own messages and nothing is ever appended twice.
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
      const msg: ChatMessage = {
        id: `bgtask-${t.id}`,
        role: "assistant",
        content:
          t.status === "error"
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
        status: t.status,
        created_at: t.finished_at ?? new Date().toISOString(),
      };
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
      );
      void appendMessageRef.current(conv, msg);
    }
  }, []);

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
  }, [user, probeBgTasks, deliverBgResults]);

  // Remember which background answers a loaded thread already holds,
  // so the poller never delivers them a second time.
  const seedDelivered = useCallback((msgs: ChatMessage[]) => {
    for (const m of msgs) {
      if (m.id.startsWith("bgtask-")) {
        deliveredBgRef.current.add(m.id.slice("bgtask-".length));
      }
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
      const first = convs[0];
      if (first) {
        setActiveConversationId(first.id);
        const msgs = await fetchMessages(first);
        if (!off) {
          seedDelivered(msgs);
          setMessages(msgs);
        }
      } else {
        setActiveConversationId(null);
        setMessages([]);
      }
    })();
    return () => {
      off = true;
    };
  }, [selectedAgentId, user, fetchConversations, fetchMessages, seedDelivered]);

  const openConversation = useCallback(
    async (conv: Conversation) => {
      setActiveConversationId(conv.id);
      const msgs = await fetchMessages(conv);
      seedDelivered(msgs);
      setMessages(msgs);
    },
    [fetchMessages, seedDelivered],
  );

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
          const data = await runAgentRuntime(selectedAgent.id, text, history);
          const agentMsg = agentMessageFrom(data);
          setMessages((prev) => [...prev, agentMsg]);
          if (conv) await appendMessage(conv, agentMsg);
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
        const data = await runAgentRuntime(selectedAgent.id, text, history);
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

            {/* Tools — what the agents can really use */}
            <p className={`${FIELD_LABEL} mt-5`}>Tools</p>
            <div className="mt-2 space-y-1">
              {RUNTIME_TOOLS.map((t) => (
                <div
                  key={t.label}
                  className="flex items-start gap-2.5 rounded-xl px-2 py-1.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-foreground">
                    <t.icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-foreground">
                      {t.label}
                    </span>
                    <span className="block text-[11px] leading-snug text-muted-foreground">
                      {t.blurb}
                    </span>
                  </span>
                </div>
              ))}
            </div>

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
                    return (
                      <div
                        key={t.id}
                        className="flex items-start gap-2.5 rounded-xl px-2 py-1.5"
                        title={t.task}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            t.status === "running"
                              ? "animate-pulse bg-emerald-500"
                              : t.status === "queued"
                                ? "bg-amber-500"
                                : t.status === "done"
                                  ? "bg-emerald-500"
                                  : t.status === "unverified"
                                    ? "bg-amber-500"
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
                                  : t.status === "unverified"
                                    ? "Unverified"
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
                    );
                  })}
                </div>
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
                  ? `${balance} AI credits available · each run bills 1 credit`
                  : "Each run bills 1 credit from your AI credits."}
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
              </div>
            )}

            {messages.map((m) =>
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
                    {m.steps && <StepsBlock steps={m.steps} />}
                    {(m.provider || m.credits != null) && (
                      <div className="mt-2 text-[10px] text-muted-foreground">
                        {[
                          m.provider
                            ? (PROVIDER_LABELS[m.provider] ?? m.provider)
                            : null,
                          m.credits != null
                            ? `${m.credits} credit${m.credits === 1 ? "" : "s"}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}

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
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {selectedAgent.name} is checking your tools.
                  </p>
                </div>
              </div>
            )}
          </div>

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
                : "Each run bills 1 credit from your AI credits."}{" "}
              Answers are checked against your records before they are
              shown.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen, Check, Code2, Coins, FileText, Globe, KanbanSquare, Loader2,
  Lock, Pencil, Play, Plus, Route, Share2, Sparkles, Trash2, Wand2,
} from "lucide-react";
import { openBuyCredits } from "@/lib/buyCredits";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { agentGreeter, agentGuardian } from "@/assets/agents/characters";
import TaskPipeline from "@/components/call-agents/TaskPipeline";
import AgentsConsole from "@/components/call-agents/AgentsConsole";
import {
  PERSONAS,
  callAgentsApi,
  personaForModel,
} from "@/components/call-agents/agentShared";
import type {
  AgentIntegrations,
  CallAgent,
} from "@/components/call-agents/agentShared";

export type { AgentIntegrations } from "@/components/call-agents/agentShared";
import { useLanguage } from "@/contexts/LanguageContext";
import { tt, ttLocale } from "@/lib/tt";
import "@/components/build/build.css";
import { agentChatBus } from "@/lib/agentChatBus";
import { flushDraftNow } from "@/lib/lightpaperDraft";

const GLASS_INPUT = "rounded-md border-border bg-background";
const FIELD_LABEL = "text-[0.8125rem] font-semibold text-foreground";
const PANEL = "min-w-0 bg-card px-4 py-6 md:px-6";

// Personas, the CallAgent row type and the call-agents API helper live
// in ./agentShared — the Muse-style AgentsConsole and this classic
// management console share one source of truth for the characters.
const MODEL_ORDER = [
  "llama-3.3-70b-versatile",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta/muse-spark-open",
  "llama-3.1-8b-instant",
];
const TOOL_OPTIONS = ["Web search", "Knowledge base", "Imagine Engine", "Code review"];
const TOOL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Web search": Globe,
  "Knowledge base": BookOpen,
  "Imagine Engine": Wand2,
  "Code review": Code2,
};

// Optional app integrations: when enabled on an agent, each of its run
// results can be sent into that app with one tap. Persisted inside the
// agent's coordination jsonb — no separate storage. (The
// AgentIntegrations type itself lives in ./agentShared.)
type IntegrationKey = keyof AgentIntegrations;
const NO_INTEGRATIONS: AgentIntegrations = {
  lightpaper: false,
  crm: false,
  journey: false,
  resourcemap: false,
};
const INTEGRATION_DEFS: {
  key: IntegrationKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "lightpaper", label: "LightPaper", icon: FileText },
  { key: "crm", label: "CRM", icon: KanbanSquare },
  { key: "journey", label: "Journey", icon: Route },
  { key: "resourcemap", label: "Resource Map", icon: Globe },
];
const integrationsOf = (agent: CallAgent): AgentIntegrations => ({
  ...NO_INTEGRATIONS,
  ...(agent.coordination?.integrations ?? {}),
});

interface RunStep {
  agent_id: string | null;
  name: string;
  model: string;
  output: string;
  prompt_tokens: number;
  completion_tokens: number;
  // Set on tool/action steps (Job 1b reads + Slice 1 write proposals and
  // their confirmed executions): the step is a tool call the agent made,
  // rendered in the step list with its summary like every other step.
  tool?: string;
}

// A write an agent proposed during a run (Slice 1). Nothing is executed
// until the user confirms it on the card rendered from this entry.
interface PendingAction {
  tool: string;
  // feed_post (Slice 1 shape): the exact title + text of the post.
  title?: string;
  content?: string;
  // Phase 1.1 write proposals: the exact summary the card shows (the
  // same summary text the default console produces) and the
  // server-resolved args the confirm press sends back to
  // execute_action.
  summary?: string;
  args?: Record<string, unknown>;
}

// Phase 1.1 — card wording for the write actions beyond feed_post.
// The card body itself is the server-computed summary (the exact
// action the user is approving); these are just the labels.
const PENDING_ACTION_META: Record<
  string,
  {
    label: string;
    confirmLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  crm_create_contact: { label: "Add a contact to your CRM", confirmLabel: "Add contact", icon: KanbanSquare },
  crm_move_stage: { label: "Move a CRM contact", confirmLabel: "Move contact", icon: KanbanSquare },
  crm_update: { label: "Update a CRM contact", confirmLabel: "Save changes", icon: KanbanSquare },
  resource_add: { label: "Add a resource to the Resource Map", confirmLabel: "Submit resource", icon: Globe },
  event_create: { label: "Create an event — draft", confirmLabel: "Create draft", icon: Sparkles },
  event_publish: { label: "Publish an event", confirmLabel: "Publish event", icon: Sparkles },
  contract_draft: { label: "Create a contract draft", confirmLabel: "Create draft", icon: FileText },
  lightpaper_create: { label: "Create a LightPaper document", confirmLabel: "Create document", icon: BookOpen },
  send_email: { label: "Send an email", confirmLabel: "Send email", icon: Share2 },
};

// Every tool name the classic run loop can emit (Job 1b reads +
// Slice 1 / Phase 1.1 writes) — used only to spot an unparsed
// tool-call artifact before step output is mirrored into Genius chat.
const KNOWN_AGENT_TOOL_NAMES = [
  "crm_search",
  "crm_list",
  "journey_read",
  "resources_search",
  "feed_post",
  "crm_create_contact",
  "crm_move_stage",
  "crm_update",
  "lightpaper_create",
  "send_email",
  "resource_add",
  "event_create",
  "event_publish",
  "contract_draft",
];

// Defense-in-depth for the Genius mirror (Phase 1.1 fix, 2026-12-16):
// if a step's output still contains a raw tool-call JSON object — the
// server's parser missed the model's reply shape, so the protocol
// JSON became the visible "answer" — never mirror the raw JSON (it
// can even promise a confirmation card that does not exist). Mirror
// a clean line instead. Ordinary answers pass through byte-identical:
// the fence/brace handling below only DETECTS the artifact; the
// original text is returned untouched whenever none is found.
const sanitizeMirroredOutput = (output: string): string => {
  const text = String(output ?? "");
  const unfenced = text
    .replace(/```[a-zA-Z0-9_-]*[ \t]*\n?/g, "")
    .replace(/```/g, "");
  const start = unfenced.indexOf("{");
  if (start < 0) return text;
  // Balanced-brace scan from the first "{", skipping braces inside
  // string literals — the same prefix shape the server parser accepts.
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < unfenced.length; i++) {
    const ch = unfenced[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end <= start) return text;
  try {
    const parsed = JSON.parse(unfenced.slice(start, end + 1));
    if (
      parsed &&
      typeof parsed === "object" &&
      KNOWN_AGENT_TOOL_NAMES.includes(String((parsed as { tool?: unknown }).tool ?? ""))
    ) {
      return "The agent's reply could not be completed in the expected format, so nothing was changed. Please try the request again.";
    }
  } catch {
    // Not JSON — ordinary text.
  }
  return text;
};

interface RunResult {
  steps: RunStep[];
  usage: { prompt_tokens: number; completion_tokens: number };
  credits: { charged: number; balance: number | null };
  pending_actions?: PendingAction[];
}

// Credential vault list items — metadata only; the server never returns
// the stored secret itself.
interface VaultItem {
  id: string;
  label: string;
  site_url: string | null;
  username: string | null;
  created_at: string;
}

interface AgentForm {
  name: string;
  description: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  tools: string[];
  coordinationMode: string;
  integrations: AgentIntegrations;
  isActive: boolean;
}

const EMPTY_FORM: AgentForm = {
  name: "",
  description: "",
  model: "llama-3.3-70b-versatile",
  systemPrompt: "",
  temperature: 0.7,
  maxTokens: 1024,
  tools: [],
  coordinationMode: "solo",
  integrations: { ...NO_INTEGRATIONS },
  isActive: true,
};

function SegmentedControl({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="bld-quiet"
        >
          {tt(o.label)}
        </button>
      ))}
    </div>
  );
}

/* ── Genius skills library: every skill from the owner's account,
 *    importable as a real agent. Lives inside the one Agents console, so it
 *    is identical in the dashboards and in the 3D office. ── */
function SkillsLibrarySection({ agents, onAdded }: { agents: any[]; onAdded: () => void }) {
  const [skills, setSkills] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    let off = false;
    import("@/imagine-studio/lib/museSkills.generated").then((m) => { if (!off) setSkills((m as any).MUSE_SKILLS as any[]); }).catch(() => { if (!off) setSkills([]); });
    return () => { off = true; };
  }, []);
  const addedNames = useMemo(() => new Set((agents || []).map((a) => String(a.name || "").toLowerCase())), [agents]);
  const add = async (s: any) => {
    setAdding(s.slug); setNote("");
    try {
      await callAgentsApi({ action: "save", name: s.name, description: s.description, model: "llama-3.3-70b-versatile", system_prompt: String(s.body || "").slice(0, 19500), tools: ["Web search"] });
      setNote(tt("\"{0}\" is now one of your agents.", String(s.name)));
      onAdded();
    } catch (e: any) { setNote(e?.message || tt("Could not add that skill.")); }
    setAdding(null);
  };
  if (skills === null) return <div className={`${PANEL} flex items-center gap-2 text-sm text-muted-foreground`}><Loader2 className="h-3.5 w-3.5 animate-spin" />{tt("Loading the skills library…")}</div>;
  const needle = q.trim().toLowerCase();
  const list = skills.filter((s) => !needle || `${s.name} ${s.description} ${s.slug}`.toLowerCase().includes(needle)).slice(0, 60);
  const initialsOf = (name: string) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <section className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="bld-h text-lg">{tt("Skills library")}</h3>
          <p className="bld-note">{tt("{0} skills. Choose one to add it to your team as an agent.", skills.length)}</p>
        </div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tt("Search skills")} aria-label={tt("Search skills")} className="h-9 w-full rounded-md border-border bg-background sm:w-56" />
      </div>
      <div className="mt-4 grid max-h-72 gap-x-8 overflow-y-auto border-t border-border sm:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => {
          const added = addedNames.has(String(s.name).toLowerCase());
          const busy = adding === s.slug;
          return (
            <button
              key={s.slug}
              type="button"
              disabled={added || busy}
              onClick={() => void add(s)}
              title={s.description}
              className="bld-pick border-b border-border px-1 py-2.5 disabled:opacity-60"
            >
              <span className="bld-glyph">{initialsOf(s.name)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{s.name}</span>
                <span className="bld-note line-clamp-1">{added ? tt("On your team") : s.description}</span>
              </span>
              {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : added ? <Check className="bld-accent h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>
          );
        })}
        {list.length === 0 && <p className="bld-note py-3">{tt("No skills match that search.")}</p>}
      </div>
      {note && <p role="status" className="mt-3 text-sm text-muted-foreground">{note}</p>}
    </section>
  );
}

export interface SFHCallAgentsProps {
  botLink?: {
    botName: string;
    agentId?: string;
    aiOn?: boolean;
    onChange: (patch: { agentId?: string; aiOn?: boolean }) => void;
  };
}

export function SFHCallAgentsClassic({ botLink }: SFHCallAgentsProps = {}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  useLanguage(); // tt() below follows the language
  const [agents, setAgents] = useState<CallAgent[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<AgentForm>(EMPTY_FORM);

  const [runMode, setRunMode] = useState<"solo" | "pipeline">("solo");
  const [soloId, setSoloId] = useState<string>("");
  const [pipelineIds, setPipelineIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  // Confirmation-card state per pending-action index (Slice 1).
  const [actionStates, setActionStates] = useState<
    Record<
      number,
      {
        status: "idle" | "posting" | "posted" | "done" | "cancelled" | "error";
        error?: string;
        // Phase 1.1: the server's plain-language outcome for a
        // confirmed write, shown on the card when it is done.
        answer?: string;
      }
    >
  >({});

  const [fundraiserFocus, setFundraiserFocus] = useState("");
  const [fundraiserRunning, setFundraiserRunning] = useState(false);

  const [shareImportInput, setShareImportInput] = useState("");
  const [importingShare, setImportingShare] = useState(false);
  const [shareLink, setShareLink] = useState<{ agentName: string; link: string } | null>(null);

  const [vaultConfigured, setVaultConfigured] = useState<boolean | null>(null);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultForm, setVaultForm] = useState({ label: "", siteUrl: "", username: "", secret: "" });
  const [vaultSaving, setVaultSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await callAgentsApi({ action: "list" });
      setAgents(data.agents ?? []);
      setBalance(data.balance ?? null);
      setIsAdmin(!!data.isAdmin);
      const preferred = botLink?.agentId && (data.agents ?? []).some((a: any) => a.id === botLink.agentId) ? botLink.agentId : undefined;
      if (preferred) setSoloId(preferred);
      else if (!soloId && data.agents?.length) setSoloId(data.agents[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("Could not load your agents."));
    } finally {
      setLoading(false);
    }
  }, [soloId]);

  // Quiet refresh for background completions (task-pipeline queue runs):
  // same list data as load(), but without flipping the tab into its
  // loading state or touching the current run selection.
  const refreshAfterQueueRun = useCallback(async () => {
    try {
      const data = await callAgentsApi({ action: "list" });
      setAgents(data.agents ?? []);
      setBalance(data.balance ?? null);
      setIsAdmin(!!data.isAdmin);
    } catch {
      /* keep the current list — the next manual load will catch up */
    }
  }, []);

  const loadVault = useCallback(async () => {
    setVaultLoading(true);
    try {
      const data = await callAgentsApi({ action: "vault_list" });
      setVaultConfigured(data.configured !== false);
      setVaultItems((data.items ?? []) as VaultItem[]);
    } catch {
      /* a failed vault load just leaves the panel in its last state */
    } finally {
      setVaultLoading(false);
    }
  }, []);

  // Import a shared agent from a full share link or a bare token.
  const handleImportShare = useCallback(
    async (raw: string) => {
      let token = raw.trim();
      const match = token.match(/agent_share=([^&\s#]+)/);
      if (match) token = match[1];
      if (!token) {
        toast.error(tt("Paste a share link or token."));
        return;
      }
      setImportingShare(true);
      try {
        const data = await callAgentsApi({ action: "import_share", token });
        setShareImportInput("");
        setNotice(tt("Imported \"{0}\" from the shared link.", String(data.agent?.name ?? "agent")));
        await load();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : tt("Could not import the shared agent."));
      } finally {
        setImportingShare(false);
      }
    },
    [load]
  );

  useEffect(() => {
    load();
    loadVault();
    // Arriving from a share link imports the agent copy and cleans the URL.
    const params = new URLSearchParams(window.location.search);
    const shareToken = params.get("agent_share");
    if (shareToken) {
      params.delete("agent_share");
      const rest = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`
      );
      void handleImportShare(shareToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveAgent = async (payload: Record<string, unknown>) => {
    const data = await callAgentsApi({ action: "save", ...payload });
    return data.agent as CallAgent;
  };

  const handleFormSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveAgent({
        id: editingId ?? undefined,
        // An unnamed agent takes its specialist's name.
        name: form.name.trim() || personaForModel(form.model).role,
        description: form.description.trim() || null,
        model: form.model,
        system_prompt: form.systemPrompt,
        temperature: form.temperature,
        max_tokens: form.maxTokens,
        tools: form.tools,
        coordination: { mode: form.coordinationMode, integrations: form.integrations },
        is_active: form.isActive,
      });
      setNotice(editingId ? tt("Agent updated.") : tt("Agent created."));
      setEditingId(null);
      setForm(EMPTY_FORM);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("Could not save the agent."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (agent: CallAgent, next: boolean) => {
    setError(null);
    try {
      await saveAgent({
        id: agent.id,
        name: agent.name,
        description: agent.description,
        model: agent.model,
        system_prompt: agent.system_prompt,
        temperature: Number(agent.temperature),
        max_tokens: agent.max_tokens,
        tools: agent.tools ?? [],
        coordination: agent.coordination ?? {},
        is_active: next,
      });
      setAgents((prev) => prev.map((a) => (a.id === agent.id ? { ...a, is_active: next } : a)));
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("Could not update the agent."));
    }
  };

  const handleEdit = (agent: CallAgent) => {
    setEditingId(agent.id);
    setForm({
      name: agent.name,
      description: agent.description ?? "",
      model: agent.model,
      systemPrompt: agent.system_prompt ?? "",
      temperature: Number(agent.temperature) || 0.7,
      maxTokens: agent.max_tokens || 1024,
      tools: agent.tools ?? [],
      coordinationMode: agent.coordination?.mode === "pipeline" ? "pipeline" : "solo",
      integrations: integrationsOf(agent),
      isActive: agent.is_active,
    });
    setError(null);
    setNotice(null);
  };

  const handleDelete = async (agent: CallAgent) => {
    // In-app two-step confirm: window.confirm() never surfaced in the live
    // app (scan 2026-11-14 — Delete clicked dead), so the first click arms
    // the button and only the second click actually deletes.
    if (confirmDeleteId !== agent.id) {
      setConfirmDeleteId(agent.id);
      return;
    }
    setConfirmDeleteId(null);
    setError(null);
    try {
      await callAgentsApi({ action: "delete", id: agent.id });
      if (editingId === agent.id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      setPipelineIds((prev) => prev.filter((id) => id !== agent.id));
      await load();
      toast.success(tt("Agent \"{0}\" deleted.", String(agent.name)));
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("Could not delete the agent."));
      toast.error(e instanceof Error ? e.message : tt("Could not delete the agent."));
    }
  };

  // Build this agent's share link and copy it to the clipboard.
  const handleShareAgent = async (agent: CallAgent) => {
    try {
      const data = await callAgentsApi({ action: "share_agent", agent_id: agent.id });
      const link = `${window.location.origin}/dashboard?agent_share=${data.token}`;
      // Show the link on screen too — clipboard-only left users with nothing
      // they could see, check, or paste into the Import box to verify.
      setShareLink({ agentName: agent.name, link });
      try {
        await navigator.clipboard.writeText(link);
      } catch {
        // Clipboard permission denied — fall back to a scratch textarea.
        const ta = document.createElement("textarea");
        ta.value = link;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      toast.success(tt("Share link copied — anyone with it can import a copy of this agent"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tt("Could not create the share link."));
    }
  };

  const handleVaultSave = async () => {
    if (!vaultForm.label.trim() || !vaultForm.secret) {
      toast.error(tt("Give the credential a label and a secret."));
      return;
    }
    setVaultSaving(true);
    try {
      await callAgentsApi({
        action: "vault_save",
        label: vaultForm.label.trim(),
        site_url: vaultForm.siteUrl.trim() || undefined,
        username: vaultForm.username.trim() || undefined,
        secret: vaultForm.secret,
      });
      // Clear the whole form — the secret above all — then refresh the list.
      setVaultForm({ label: "", siteUrl: "", username: "", secret: "" });
      await loadVault();
      toast.success(tt("Saved to your vault"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(
        msg === "vault_not_configured"
          ? tt("The vault needs one setup step by the platform owner before it can be used.")
          : msg || tt("Could not save the credential.")
      );
    } finally {
      setVaultSaving(false);
    }
  };

  const handleVaultDelete = async (id: string) => {
    try {
      await callAgentsApi({ action: "vault_delete", id });
      await loadVault();
      toast.success(tt("Credential deleted."));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tt("Could not delete the credential."));
    }
  };

  const togglePipelineAgent = (id: string, checked: boolean) => {
    setPipelineIds((prev) =>
      checked ? [...prev, id] : prev.filter((existing) => existing !== id)
    );
  };

  // Mirror a finished run into the Genius bubble (live, via the bus) and
  // into the saved Genius chat logs. Best-effort only — a mirror failure
  // must never fail a completed run.
  const mirrorRunToGenius = async (
    runData: RunResult,
    task: string,
    busSteps: { agentName: string; persona: string; output: string }[]
  ) => {
    try {
      const first = busSteps[0];
      if (first && user) {
        await (supabase as any).from("genius_ai_chat_logs").insert({
          user_id: user.id,
          title: `Agent · ${first.agentName} (${first.persona})`,
          messages: [
            { role: "user", content: task },
            ...runData.steps.map((s) => ({
              role: "assistant",
              content: sanitizeMirroredOutput(s.output),
            })),
          ],
          tool_used: "sfh-agent",
        });
      }
      if (first) {
        agentChatBus.publish({
          agentName: first.agentName,
          persona: first.persona,
          task,
          steps: busSteps.map((s) => ({ ...s, output: sanitizeMirroredOutput(s.output) })),
          at: Date.now(),
        });
      }
    } catch {
      /* Genius mirroring is best-effort. */
    }
  };

  const handleRun = async () => {
    if (!message.trim()) {
      setError(tt("Write a message for the agent to work on."));
      return;
    }
    if (runMode === "solo" && !soloId) {
      setError(tt("Pick an agent to run."));
      return;
    }
    if (runMode === "pipeline" && pipelineIds.length === 0) {
      setError(tt("Pick at least one agent for the pipeline."));
      return;
    }
    setRunning(true);
    setError(null);
    setResult(null);
    setActionStates({});
    try {
      const data = await callAgentsApi({
        action: "run",
        message: message.trim(),
        ...(runMode === "solo" ? { agent_id: soloId } : { pipeline: pipelineIds }),
      });
      const runData = data as RunResult;
      setResult(runData);
      if (data.credits?.balance != null) setBalance(data.credits.balance);
      const busSteps = runData.steps.map((s) => {
        const agent = agents.find((a) => a.id === s.agent_id);
        return {
          agentName: s.name,
          persona: personaForModel(agent?.model ?? s.model).role,
          output: s.output,
        };
      });
      await mirrorRunToGenius(runData, message.trim(), busSteps);
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("The run failed."));
    } finally {
      setRunning(false);
    }
  };

  // The Fundraiser special agent: one featured run that feeds the exact
  // same result state and Genius mirror as a normal run.
  const handleFundraiserRun = async () => {
    setFundraiserRunning(true);
    setError(null);
    setResult(null);
    setActionStates({});
    try {
      const focus = fundraiserFocus.trim();
      const data = await callAgentsApi({
        action: "run_fundraiser",
        ...(focus ? { focus } : {}),
      });
      const runData = data as RunResult;
      setResult(runData);
      if (data.credits?.balance != null) setBalance(data.credits.balance);
      const task = focus || "Find investors and draft my application";
      await mirrorRunToGenius(
        runData,
        task,
        runData.steps.map((s) => ({
          agentName: "Fundraiser",
          persona: "Fundraising specialist",
          output: s.output,
        }))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : tt("The Fundraiser run failed."));
    } finally {
      setFundraiserRunning(false);
    }
  };

  // Slice 1 — confirmation-card actions. "Post it" executes the proposed
  // write server-side (execute_action, zero credits); Cancel dismisses
  // the card and nothing is posted.
  const handleConfirmAction = async (idx: number, pa: PendingAction) => {
    // Phase 1.1 writes confirm through the generic path below;
    // feed_post keeps its Slice 1 flow.
    if (pa.tool !== "feed_post") {
      await handleConfirmWriteAction(idx, pa);
      return;
    }
    setActionStates((prev) => ({ ...prev, [idx]: { status: "posting" } }));
    try {
      const data = await callAgentsApi({
        action: "execute_action",
        tool: pa.tool,
        title: pa.title,
        content: pa.content,
      });
      if (!data?.ok) throw new Error("The post could not be published. Please try again.");
      setActionStates((prev) => ({ ...prev, [idx]: { status: "posted" } }));
      // The executed action joins the run's step list, so the whole run —
      // reads, the proposal and the confirmed write — stays visible.
      setResult((prev) =>
        prev
          ? {
              ...prev,
              steps: [
                ...prev.steps,
                {
                  agent_id: null,
                  name: "Action · feed_post",
                  model: "",
                  output: `Posted to the feed${pa.title ? ` — "${pa.title}"` : ""}. The post is live in the platform feed.`,
                  prompt_tokens: 0,
                  completion_tokens: 0,
                  tool: "feed_post",
                },
              ],
            }
          : prev
      );
      toast.success(tt("Posted to the feed"));
    } catch (e) {
      setActionStates((prev) => ({
        ...prev,
        [idx]: {
          status: "error",
          error:
            e instanceof Error
              ? e.message
              : "The post could not be published. Please try again.",
        },
      }));
    }
  };

  // Phase 1.1 — confirmation for the parity write actions. The press
  // sends back the exact args the server proposed with; the server
  // executes as the signed-in user (zero credits) and answers in
  // plain language, which becomes the card's done line and a step in
  // the run's step list — reads, the proposal and the confirmed
  // write all stay visible.
  const handleConfirmWriteAction = async (idx: number, pa: PendingAction) => {
    setActionStates((prev) => ({ ...prev, [idx]: { status: "posting" } }));
    try {
      const data = await callAgentsApi({
        action: "execute_action",
        tool: pa.tool,
        args: pa.args ?? {},
      });
      if (!data?.ok) throw new Error("That action could not be completed. Please try again.");
      const answer =
        typeof data.answer === "string" && data.answer ? data.answer : "Done.";
      setActionStates((prev) => ({ ...prev, [idx]: { status: "done", answer } }));
      setResult((prev) =>
        prev
          ? {
              ...prev,
              steps: [
                ...prev.steps,
                {
                  agent_id: null,
                  name: `Action · ${pa.tool}`,
                  model: "",
                  output: answer,
                  prompt_tokens: 0,
                  completion_tokens: 0,
                  tool: pa.tool,
                },
              ],
            }
          : prev
      );
      toast.success(tt("Done"));
    } catch (e) {
      setActionStates((prev) => ({
        ...prev,
        [idx]: {
          status: "error",
          error:
            e instanceof Error
              ? e.message
              : "That action could not be completed. Please try again.",
        },
      }));
    }
  };

  const handleCancelAction = (idx: number) => {
    setActionStates((prev) => ({ ...prev, [idx]: { status: "cancelled" } }));
  };

  // Send one step's output into another SFH app (client-side, the user's own
  // session/RLS — the same write paths those apps use themselves).
  const sendStepToApp = async (step: RunStep, key: IntegrationKey) => {
    if (!user) {
      const appLabel = INTEGRATION_DEFS.find((d) => d.key === key)?.label ?? "that app";
      toast.error(tt("Sign in to send to {0}", appLabel));
      return;
    }
    const title = message.trim().slice(0, 80) || "Agent output";
    const body = step.output;
    const busyKey = `${step.agent_id}:${key}`;
    setSendingKey(busyKey);
    try {
      if (key === "lightpaper") {
        // LightPaper documents store the editor payload from buildSaveContent()
        // in LightPaperDocument: page HTML + editor defaults.
        const escapeHtml = (s: string) =>
          s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const pageHtml =
          body
            .split(/\n{2,}/)
            .map(
              (p) =>
                `<p style="font-size: 14pt; color: inherit;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`
            )
            .join("") || `<p style="font-size: 14pt; color: inherit;"></p>`;
        const content = {
          html: pageHtml,
          pages: [pageHtml],
          font: "Arial",
          size: "14",
          darkMode: false,
          currentPage: 1,
          totalPages: 1,
          pageFormat: "a4",
          orientation: "portrait",
          viewMode: false,
          viewModeImages: [],
          overlayTextBoxes: [],
        };
        const { data: created, error } = await supabase
          .from("lightpaper_projects")
          .insert({
            user_id: user.id,
            project_type: "document",
            title,
            content,
            last_accessed_at: new Date().toISOString(),
          })
          .select("id")
          .single();
        if (error) throw error;
        // Hand the document straight to the LightPaper editor: it restores
        // this draft on mount, so the new document opens ready to read/edit.
        await flushDraftNow({
          projectId: created.id,
          title,
          content,
          savedAt: Date.now(),
        });
        toast.success(tt("Sent to LightPaper — opening it now"));
        navigate("/lightpaper");
      } else if (key === "crm") {
        // Same lazy bootstrap as CRMBoard.initializePipeline: first pipeline
        // (creating it with the default stages when the user has none).
        const { data: pipelines, error: pipelineError } = await supabase
          .from("crm_pipelines")
          .select("id")
          .eq("user_id", user.id)
          .limit(1);
        if (pipelineError) throw pipelineError;
        let pipelineId = pipelines?.[0]?.id as string | undefined;
        if (!pipelineId) {
          const { data: newPipeline, error: createError } = await supabase
            .from("crm_pipelines")
            .insert({
              user_id: user.id,
              name: "Sales Pipeline",
              description: "Default sales pipeline",
            })
            .select()
            .single();
          if (createError) throw createError;
          pipelineId = newPipeline.id;
          const { error: stageError } = await supabase.from("crm_stages").insert(
            [
              { name: "Leads", color: "blue", position: 0 },
              { name: "Contacted", color: "purple", position: 1 },
              { name: "Meeting", color: "yellow", position: 2 },
              { name: "Proposal", color: "orange", position: 3 },
              { name: "Closed", color: "green", position: 4 },
            ].map((stage) => ({ ...stage, pipeline_id: pipelineId }))
          );
          if (stageError) throw stageError;
        }
        const { data: stages, error: stagesError } = await supabase
          .from("crm_stages")
          .select("id")
          .eq("pipeline_id", pipelineId)
          .order("position");
        if (stagesError) throw stagesError;
        if (!stages?.length) throw new Error("No CRM stage is available yet.");
        const { error } = await supabase.from("crm_cards").insert({
          stage_id: stages[0].id,
          user_id: user.id,
          title,
          description: body,
          notes: `From SFH Agent ${step.name}`,
          status: "active",
          priority: "medium",
          tasks: [],
        } as any);
        if (error) throw error;
        toast.success(tt("Sent to CRM"));
      } else if (key === "journey") {
        // Custom journey step, same shape as the Journey tab (useJourney).
        const { error } = await supabase.from("roadmap_progress").insert({
          user_id: user.id,
          step_id: `custom-${Date.now()}`,
          completed: false,
          notes: JSON.stringify({ title, description: body, checklist: [] }),
        });
        if (error) throw error;
        toast.success(tt("Sent to Journey"));
      } else {
        const { error } = await supabase.from("resources").insert({
          author_id: user.id,
          is_verified: false,
          title,
          description: body,
          resource_type: "other",
          location_type: "online",
        });
        if (error) throw error;
        toast.success(tt("Sent to Resource Map"));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tt("Could not send that just now."));
    } finally {
      setSendingKey(null);
    }
  };

  const scrollToStudio = () => {
    document
      .getElementById("ca-design-studio")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (!user) {
    return <p className={`${PANEL} text-sm text-muted-foreground`}>{tt("Please sign in to configure and run your agents.")}</p>;
  }

  // The agents that will run, in run order (selection display + avatar chain).
  const vizAgents: CallAgent[] =
    runMode === "solo"
      ? agents.filter((a) => a.id === soloId)
      : pipelineIds
          .map((id) => agents.find((a) => a.id === id))
          .filter((a): a is CallAgent => !!a);

  const isSelectedForRun = (agent: CallAgent) =>
    runMode === "solo" ? soloId === agent.id : pipelineIds.includes(agent.id);

  // Card click feeds the same run selection the Mission Control panel uses:
  // solo picks the one agent; pipeline toggles it in the ordered list.
  const handleCardSelect = (agent: CallAgent) => {
    if (runMode === "solo") {
      setSoloId(agent.id);
    } else {
      togglePipelineAgent(agent.id, !pipelineIds.includes(agent.id));
    }
  };

  const tempPct = ((form.temperature - 0) / 2) * 100;

  return (
    <div className="grid min-w-0 gap-px border-b border-border bg-border">
        {/* ── Office character link (only when embedded in the 3D office) ── */}
        {botLink && (
          <section className={PANEL}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">{botLink.botName}</div>
                <div className="text-xs text-muted-foreground">{tt("This 3D character works with the agent you choose here. Agents, runs and credits are the same as in your dashboard.")}</div>
              </div>
              <select value={botLink.agentId || ""} onChange={(e) => botLink.onChange({ agentId: e.target.value || undefined })} className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground">
                <option value="">{tt("Choose an agent…")}</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={!!botLink.aiOn} disabled={!botLink.agentId} onChange={(e) => botLink.onChange({ aiOn: e.target.checked })} className="h-4 w-4 accent-primary" />
                {tt("Powered by AI")}
              </label>
            </div>
          </section>
        )}

        <section className={`${PANEL} flex flex-wrap items-center justify-between gap-4`}>
          <div className="min-w-0">
            <h3 className="bld-h text-2xl">{tt("Build your team")}</h3>
            <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">
              {tt("Set up agents, line them up so each one works on the last one's answer, and run them. Runs use your AI credits.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="me-2 text-sm tabular-nums text-muted-foreground">
              {isAdmin
                ? tt("Admin, unlimited")
                : balance == null
                  ? null
                  : tt("{0} AI credits", Number(balance).toLocaleString(ttLocale(), { maximumFractionDigits: 2 }))}
            </p>
            {!isAdmin && <button type="button" onClick={() => openBuyCredits()} className="bld-quiet">{tt("Buy credits")}</button>}
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
                scrollToStudio();
              }}
              className="bld-btn"
            >
              <Plus className="h-4 w-4" /> {tt("New agent")}
            </button>
          </div>
        </section>

        {error && (
          <div className="bg-card px-4 py-4 md:px-6 text-sm text-destructive">
            {error}
          </div>
        )}
        {notice && (
          <div className="bg-card px-4 py-4 md:px-6 text-sm bld-accent">
            {notice}
          </div>
        )}
        {shareLink && (
          <div className="bg-card px-4 py-4 md:px-6">
            <p className="text-sm bld-accent">
              {tt("Share link for {0}. Anyone with it can import a copy of this agent.", shareLink.agentName)}
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                readOnly
                value={shareLink.link}
                onFocus={(e) => e.target.select()}
                className={GLASS_INPUT}
                aria-label={tt("Agent share link")}
              />
              <Button
                onClick={() => {
                  void navigator.clipboard.writeText(shareLink.link).catch(() => {});
                  toast.success(tt("Share link copied"));
                }}
                className="shrink-0 rounded-md bg-primary px-5 text-primary-foreground transition hover:bg-primary/85"
              >
                {tt("Copy link")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShareLink(null)}
                className="shrink-0 rounded-md px-4"
              >
                {tt("Dismiss")}
              </Button>
            </div>
          </div>
        )}

        {/* ── Genius skills library ─────────────────────── */}
        <SkillsLibrarySection agents={agents} onAdded={load} />

        <section className="min-w-0 bg-card">
          <div className="px-4 pb-4 pt-6 md:px-6">
            <h3 className="bld-h text-lg">{tt("Your team")}</h3>
            <p className="bld-note">
              {loading ? tt("Loading your agents…") : tt("Choose an agent to include it in the next run.")}
            </p>
          </div>
          {!loading && agents.length === 0 && (
            <div className="flex flex-wrap items-center gap-5 border-t border-border px-4 py-6 md:px-6">
              <img src={agentGreeter} alt="" className="h-20 w-20 object-contain" />
              <p className="max-w-[48ch] flex-1 text-sm text-muted-foreground">
                {tt("Your team is empty. Pick a specialist, give it instructions, and put it to work.")}
              </p>
              <button type="button" onClick={scrollToStudio} className="bld-btn">{tt("Create your first agent")}</button>
            </div>
          )}
          {agents.length > 0 && (
            <div className="bld-cells border-t border-border sm:grid-cols-2 xl:grid-cols-3">
              {agents.map((agent) => {
                const selected = isSelectedForRun(agent);
                const order = pipelineIds.indexOf(agent.id);
                const persona = personaForModel(agent.model);
                return (
                  <article key={agent.id} className="flex min-w-0 flex-col bg-card">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleCardSelect(agent)}
                      className="bld-pick flex-1 !items-start px-4 py-4 md:px-6"
                    >
                      <img
                        src={persona.img}
                        alt=""
                        className={`h-20 w-20 shrink-0 object-contain ${agent.is_active ? "" : "opacity-40 grayscale"}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="bld-h block truncate text-base">{agent.name}</span>
                        <span className="bld-note block">
                          {[tt(persona.role), agent.coordination?.mode === "pipeline" ? tt("Pipeline") : tt("Solo"), ...(agent.tools ?? []).map((tool) => tt(tool))].join(", ")}
                        </span>
                        {agent.description && (
                          <span className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">{agent.description}</span>
                        )}
                        {selected && (
                          <span className="bld-accent mt-1.5 block text-xs font-semibold">
                            {runMode === "pipeline" && order >= 0 ? tt("Step {0} of the run", order + 1) : tt("In the next run")}
                          </span>
                        )}
                      </span>
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 px-4 pb-4 md:px-6">
                      <button
                        type="button"
                        className="bld-quiet bld-sm"
                        onClick={() => {
                          handleEdit(agent);
                          scrollToStudio();
                        }}
                      >
                        <Pencil className="h-3 w-3" /> {tt("Edit")}
                      </button>
                      <button type="button" className="bld-quiet bld-sm" onClick={() => handleShareAgent(agent)}>
                        <Share2 className="h-3 w-3" /> {tt("Share")}
                      </button>
                      <button
                        type="button"
                        className={`bld-quiet bld-sm ${confirmDeleteId === agent.id ? "bld-danger" : ""}`}
                        onClick={() => handleDelete(agent)}
                      >
                        <Trash2 className="h-3 w-3" /> {confirmDeleteId === agent.id ? tt("Tap again to delete") : tt("Delete")}
                      </button>
                      <label className="ms-auto flex items-center gap-2 text-xs text-muted-foreground">
                        {agent.is_active ? tt("Active") : tt("Paused")}
                        <Switch
                          checked={agent.is_active}
                          onCheckedChange={(checked) => handleToggleActive(agent, checked)}
                        />
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Special agent — Fundraiser ─────────────────── */}
        <section className={PANEL}>
          <div>
            <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="flex min-w-0 items-start gap-5">
                <img src={agentGuardian} alt="" className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32" />
                <div className="min-w-0">
                  <h3 className="bld-h text-lg">{tt("Fundraiser")}</h3>
                  <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
                    {tt("Finds investors who fit your startup and drafts your applications from your profile, deck, investor Q&A and journey stage. It searches the web for live firm and application pages.")}
                  </p>
                </div>
              </div>
              <div className="flex w-full flex-col gap-3">
                <div className="space-y-2">
                  <Label htmlFor="ca-fundraiser-focus" className={FIELD_LABEL}>
                    {tt("Focus (optional)")}
                  </Label>
                  <Input
                    id="ca-fundraiser-focus"
                    value={fundraiserFocus}
                    onChange={(e) => setFundraiserFocus(e.target.value)}
                    placeholder={tt("Seed investors in Florida")}
                    className={GLASS_INPUT}
                  />
                </div>
                <Button
                  onClick={handleFundraiserRun}
                  disabled={fundraiserRunning}
                  className="w-full rounded-md bg-primary py-6 text-base font-semibold text-primary-foreground transition hover:bg-primary/85 disabled:shadow-none"
                >
                  {fundraiserRunning ? (
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-5 w-5" />
                  )}
                  {fundraiserRunning ? tt("Working…") : tt("Run Fundraiser")}
                </Button>
                <p className="bld-note">
                  {tt("Your shortlist and draft land in your Genius chat when the run finishes.")}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Credential vault ─────────────────────────── */}
        <section className={PANEL}>
          <div>
            <h3 className="bld-h text-lg">{tt("Credential vault")}</h3>
            <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
              {tt("Passwords and keys your agents can use. They are stored encrypted, never shown again and never sent to the AI.")}
            </p>

            {vaultConfigured === false ? (
              <p className="mt-4 rounded-md border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                {tt("The vault needs one setup step by the platform owner before it can be used.")}
              </p>
            ) : (
              <>
                {vaultLoading && vaultItems.length === 0 ? (
                  <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin bld-accent" />
                    {tt("Loading your vault…")}
                  </p>
                ) : vaultItems.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    {tt("No credentials yet. Add one below and your browsing agents can sign in to that site when they fetch its pages.")}
                  </p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {vaultItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-md border border-border bg-background px-4 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {tt(item.label)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[item.site_url, item.username].filter(Boolean).join(" · ") ||
                              tt("No site linked")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          title={tt("Delete this credential")}
                          aria-label={tt("Delete {0}", String(item.label))}
                          className="rounded-md border-destructive/30 bg-background px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleVaultDelete(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor="ca-vault-label" className={FIELD_LABEL}>
                      {tt("Label")}
                    </Label>
                    <Input
                      id="ca-vault-label"
                      value={vaultForm.label}
                      onChange={(e) => setVaultForm({ ...vaultForm, label: e.target.value })}
                      placeholder={tt("e.g. My Crunchbase login")}
                      className={GLASS_INPUT}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ca-vault-site" className={FIELD_LABEL}>
                      {tt("Site URL")}
                    </Label>
                    <Input
                      id="ca-vault-site"
                      value={vaultForm.siteUrl}
                      onChange={(e) => setVaultForm({ ...vaultForm, siteUrl: e.target.value })}
                      placeholder="https://example.com"
                      className={GLASS_INPUT}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ca-vault-username" className={FIELD_LABEL}>
                      {tt("Username")}
                    </Label>
                    <Input
                      id="ca-vault-username"
                      value={vaultForm.username}
                      onChange={(e) => setVaultForm({ ...vaultForm, username: e.target.value })}
                      placeholder={tt("you@example.com")}
                      autoComplete="off"
                      className={GLASS_INPUT}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ca-vault-secret" className={FIELD_LABEL}>
                      {tt("Password / secret")}
                    </Label>
                    <Input
                      id="ca-vault-secret"
                      type="password"
                      autoComplete="off"
                      value={vaultForm.secret}
                      onChange={(e) => setVaultForm({ ...vaultForm, secret: e.target.value })}
                      placeholder={tt("Stored encrypted")}
                      className={GLASS_INPUT}
                    />
                  </div>
                  <div className="sm:col-span-2 xl:col-span-4">
                    <Button
                      onClick={handleVaultSave}
                      disabled={vaultSaving}
                      className="w-full rounded-md bg-primary px-6 text-primary-foreground transition hover:bg-primary/85 sm:w-auto"
                    >
                      {vaultSaving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Lock className="mr-2 h-4 w-4" />
                      )}
                      {tt("Save to vault")}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        {/* ── 3 · Workspace ──────────────────────────────── */}
        <div className="grid min-w-0 gap-px xl:grid-cols-2">
          {/* ── Design studio (configure) ── */}
          <section
            id="ca-design-studio"
            className={`${PANEL} scroll-mt-24`}
          >
            <div>
              <h3 className="bld-h text-lg">{editingId ? tt("Edit agent") : tt("New agent")}</h3>
              <p className="bld-note">{tt("Pick a specialist, give it instructions, and choose how it works with the others.")}</p>
              <div className="mt-5 space-y-5">
                {/* Import a shared agent (link or bare token) */}
                <div className="border-b border-border pb-5">
                  <p className={FIELD_LABEL}>{tt("Import a shared agent")}</p>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={shareImportInput}
                      onChange={(e) => setShareImportInput(e.target.value)}
                      placeholder={tt("Paste a share link or token")}
                      className={GLASS_INPUT}
                    />
                    <Button
                      onClick={() => handleImportShare(shareImportInput)}
                      disabled={importingShare}
                      className="shrink-0 rounded-md bg-primary px-5 text-primary-foreground transition hover:bg-primary/85"
                    >
                      {importingShare && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                      {tt("Import")}
                    </Button>
                  </div>
                </div>


                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="ca-name" className={FIELD_LABEL}>
                      {tt("Name")}
                    </Label>
                    <Input
                      id="ca-name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={tt("e.g. Pitch Reviewer")}
                      className={GLASS_INPUT}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ca-description" className={FIELD_LABEL}>
                      {tt("Description (optional)")}
                    </Label>
                    <Input
                      id="ca-description"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder={tt("What this agent is for")}
                      className={GLASS_INPUT}
                    />
                  </div>
                </div>

                {/* Character-select specialist picker */}
                <div className="space-y-2.5">
                  <Label className={FIELD_LABEL}>{tt("Specialist")}</Label>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {MODEL_ORDER.map((id) => {
                      const persona = PERSONAS[id];
                      const active = form.model === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setForm({ ...form, model: id })}
                          className="bld-quiet !flex-col !py-2"
                          aria-pressed={active}
                        >
                          <span
                            className="relative block"
                          >
                            <img
                              src={persona.img}
                              alt=""
                              className="h-14 w-14 object-contain"
                            />
                          </span>
                          <span
                            className={`text-center text-xs font-medium leading-tight ${
                              active ? "bld-accent" : "text-muted-foreground"
                            }`}
                          >
                            {tt(persona.role)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {tt(personaForModel(form.model).role)}:
                    </span>{" "}
                    {tt(personaForModel(form.model).skill)}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className={FIELD_LABEL}>{tt("Coordination mode")}</Label>
                  <SegmentedControl
                    value={form.coordinationMode}
                    options={[
                      { value: "solo", label: "Solo" },
                      { value: "pipeline", label: "Pipeline" },
                    ]}
                    onChange={(v) => setForm({ ...form, coordinationMode: v })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ca-prompt" className={FIELD_LABEL}>
                    {tt("Instructions")}
                  </Label>
                  <Textarea
                    id="ca-prompt"
                    value={form.systemPrompt}
                    onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
                    placeholder={tt("You are a sharp pitch reviewer for early-stage startups…")}
                    rows={4}
                    className={`${GLASS_INPUT} min-h-[44px] resize-none`}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="ca-temperature" className={FIELD_LABEL}>
                        {tt("Temperature")}
                      </Label>
                      <span className="rounded-md bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold bld-accent">
                        {form.temperature.toFixed(1)}
                      </span>
                    </div>
                    <div className="px-0.5 pt-1">
                      <input
                        id="ca-temperature"
                        type="range"
                        min={0}
                        max={2}
                        step={0.1}
                        value={form.temperature}
                        onChange={(e) =>
                          setForm({ ...form, temperature: Number(e.target.value) })
                        }
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-primary"
                        style={{
                          background: `linear-gradient(to right, hsl(var(--primary)) ${tempPct}%, hsl(var(--muted)) ${tempPct}%, hsl(var(--muted)) 100%)`,
                        }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {tt("Lower is more focused, higher is more creative.")}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ca-max-tokens" className={FIELD_LABEL}>
                      {tt("Max tokens")}
                    </Label>
                    <Input
                      id="ca-max-tokens"
                      type="number"
                      min={1}
                      max={8000}
                      value={form.maxTokens}
                      onChange={(e) =>
                        setForm({ ...form, maxTokens: Number(e.target.value) || 1024 })
                      }
                      className={GLASS_INPUT}
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Label className={FIELD_LABEL}>{tt("Tools")}</Label>
                  <div className="flex flex-wrap gap-2">
                    {TOOL_OPTIONS.map((tool) => {
                      const ToolIcon = TOOL_ICONS[tool];
                      const active = form.tools.includes(tool);
                      return (
                        <button
                          key={tool}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setForm({
                              ...form,
                              tools: active
                                ? form.tools.filter((t) => t !== tool)
                                : [...form.tools, tool],
                            })
                          }
                          className="bld-quiet"
                        >
                          {ToolIcon && <ToolIcon className="h-3.5 w-3.5" />}
                          {tt(tool)}
                          {active && <Check className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tt("Tools are saved with the agent's configuration. Web search is live: agents with it on browse the web during runs.")}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <Label className={FIELD_LABEL}>{tt("App integrations")}</Label>
                  <div className="flex flex-wrap gap-2">
                    {INTEGRATION_DEFS.map(({ key, label, icon: IntegrationIcon }) => {
                      const active = form.integrations[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setForm({
                              ...form,
                              integrations: { ...form.integrations, [key]: !active },
                            })
                          }
                          className="bld-quiet"
                        >
                          <IntegrationIcon className="h-3.5 w-3.5" />
                          {tt(label)}
                          {active && <Check className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tt("Let this agent work inside your other apps — send its work there after a run.")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={form.isActive}
                      onCheckedChange={(checked) => setForm({ ...form, isActive: checked })}
                    />
                    <Label>{tt("Active")}</Label>
                  </div>
                  {editingId && (
                    <Button
                      variant="outline"
                      className="rounded-md border-border bg-background hover:bg-muted"
                      onClick={() => {
                        setEditingId(null);
                        setForm(EMPTY_FORM);
                      }}
                    >
                      {tt("Cancel")}
                    </Button>
                  )}
                  <Button
                    onClick={handleFormSave}
                    disabled={saving}
                    className="flex-1 rounded-md bg-primary text-primary-foreground transition hover:bg-primary/85 sm:flex-none sm:px-8"
                  >
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {editingId ? tt("Save changes") : tt("Create agent")}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* ── Mission control (run) ── */}
          <section
            className={`${PANEL} ${running ? "bld-scan" : ""}`}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="bld-h text-lg">{tt("Mission control")}</h3>
                <p role="status" className="bld-note">{running ? tt("Running…") : result ? tt("Last run complete") : ""}</p>
              </div>
              <p className="bld-note">{tt("Solo runs one agent. Pipeline runs the agents you pick, in that order, and hands each answer to the next.")}</p>
              <div className="mt-5 space-y-5">
                <div className="space-y-2">
                  <Label className={FIELD_LABEL}>{tt("Run mode")}</Label>
                  <SegmentedControl
                    value={runMode}
                    options={[
                      { value: "solo", label: "Solo" },
                      { value: "pipeline", label: "Pipeline" },
                    ]}
                    onChange={(v) => setRunMode(v as "solo" | "pipeline")}
                  />
                </div>

                {runMode === "solo" ? (
                  <div className="space-y-2">
                    <Label className={FIELD_LABEL}>{tt("Agent")}</Label>
                    <Select value={soloId} onValueChange={setSoloId}>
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
                ) : (
                  <div className="space-y-2">
                    <Label className={FIELD_LABEL}>{tt("Pipeline agents (in run order)")}</Label>
                    <div className="space-y-1.5">
                      {agents.length === 0 && (
                        <p className="text-sm text-muted-foreground">{tt("Create an agent first.")}</p>
                      )}
                      {agents.map((a) => {
                        const order = pipelineIds.indexOf(a.id);
                        return (
                          <label
                            key={a.id}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm transition ${
                              order >= 0
                                ? "border-primary/60 bg-primary/10 text-foreground"
                                : "border-border bg-background text-foreground/80 hover:border-primary/40"
                            }`}
                          >
                            <Checkbox
                              checked={order >= 0}
                              onCheckedChange={(checked) =>
                                togglePipelineAgent(a.id, checked === true)
                              }
                            />
                            <img
                              src={personaForModel(a.model).img}
                              alt=""
                              className="h-8 w-8 shrink-0 object-contain"
                            />
                            {order >= 0 && (
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                                {order + 1}
                              </span>
                            )}
                            <span className="min-w-0 truncate font-medium">{a.name}</span>
                            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                              {personaForModel(a.model).role}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Avatar chain — the run, as characters */}
                {vizAgents.length > 0 && (
                  <div className="min-w-0 border-y border-border py-4">
                    <p className={FIELD_LABEL}>
                      {runMode === "pipeline" ? tt("Run sequence") : tt("On deck")}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center">
                      {vizAgents.map((a, i) => {
                        const done = !!result && i < (result?.steps.length ?? 0);
                        return (
                          <span key={a.id} className="flex items-center">
                            <span className="flex flex-col items-center gap-1">
                              <span
                                className="relative block"
                              >
                                <img
                                  src={personaForModel(a.model).img}
                                  alt={a.name}
                                  className={`h-12 w-12 object-contain ${running ? "animate-pulse" : ""}`}
                                />
                                {done && (
                                  <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white ring-2 ring-background">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </span>
                              <span className="max-w-[4.5rem] truncate text-xs font-medium text-muted-foreground">
                                {a.name}
                              </span>
                            </span>
                            {i < vizAgents.length - 1 && (
                              <svg
                                className="mx-1.5 mb-4 shrink-0"
                                width="34"
                                height="10"
                                viewBox="0 0 34 10"
                                fill="none"
                                aria-hidden
                              >
                                <path
                                  d="M1 5 H29 M25 1.5 L30 5 L25 8.5"
                                  stroke="hsl(var(--primary))"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="ca-message" className={FIELD_LABEL}>
                    {tt("Message")}
                  </Label>
                  <Textarea
                    id="ca-message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={tt("Give your team a task…")}
                    rows={3}
                    className={`${GLASS_INPUT} min-h-[44px] resize-none`}
                  />
                </div>

                <Button
                  onClick={handleRun}
                  disabled={running || agents.length === 0}
                  className="w-full rounded-md bg-primary py-6 text-base font-semibold text-primary-foreground transition hover:bg-primary/85 disabled:shadow-none"
                >
                  {running ? (
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-5 w-5" />
                  )}
                  {running ? tt("Running…") : tt("Run")}
                </Button>

                {result && (
                  <div className="space-y-3">
                    <p className={FIELD_LABEL}>
                      {tt("Results ({0})", result.steps.length)}
                    </p>
                    {result.steps.map((step, i) => {
                      const stepAgent = agents.find((a) => a.id === step.agent_id);
                      const stepIntegrations = stepAgent
                        ? INTEGRATION_DEFS.filter(
                            (d) => integrationsOf(stepAgent)[d.key]
                          )
                        : [];
                      // Receipt row only — the step's answer text itself lives
                      // in the Genius chat (mirrored on run). Output stays in
                      // state for the Send-to chips below.
                      const totalRunTokens =
                        result.usage.prompt_tokens + result.usage.completion_tokens;
                      const stepTokens = step.prompt_tokens + step.completion_tokens;
                      const stepCredits =
                        totalRunTokens > 0
                          ? (Number(result.credits.charged) * stepTokens) / totalRunTokens
                          : 0;
                      return (
                      <div
                        key={`${step.agent_id}-${i}`}
                        className="rounded-md border border-border bg-card p-4"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={personaForModel(step.model).img}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-md object-contain"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {step.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {tt(personaForModel(step.model).role)}
                            </p>
                          </div>
                          <span className="flex shrink-0 items-center gap-1 rounded-md bg-primary/15 px-2.5 py-0.5 text-xs font-semibold bld-accent">
                            <Check className="h-3 w-3" />
                            {tt("Done")}
                          </span>
                        </div>
                        <p className="mt-2.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-xs text-muted-foreground">
                          <span>
                            {tt("{0} tokens ({1} in, {2} out)", stepTokens, step.prompt_tokens, step.completion_tokens)}
                          </span>
                          <span>{tt("{0} credits", stepCredits.toFixed(2))}</span>
                        </p>
                        {stepIntegrations.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium text-muted-foreground">
                              {tt("Send to")}
                            </span>
                            {stepIntegrations.map(({ key, label, icon: SendIcon }) => {
                              const busy = sendingKey === `${step.agent_id}:${key}`;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  disabled={busy}
                                  onClick={() => sendStepToApp(step, key)}
                                  className="flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold bld-accent transition hover:bg-primary/20 disabled:opacity-60"
                                >
                                  {busy ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <SendIcon className="h-3 w-3" />
                                  )}
                                  {tt(label)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      );
                    })}
                    {(result.pending_actions ?? []).map((pa, idx) => {
                      const st = actionStates[idx]?.status ?? "idle";
                      const stErr = actionStates[idx]?.error;
                      const stAnswer = actionStates[idx]?.answer;
                      const meta = PENDING_ACTION_META[pa.tool];
                      const MetaIcon = meta?.icon ?? Sparkles;
                      return (
                        <div
                          key={`pending-action-${idx}`}
                          className="rounded-md border border-primary/40 bg-primary/5 p-4"
                        >
                          <p className="flex items-center gap-1.5 text-xs font-semibold bld-accent">
                            {pa.tool === "feed_post" ? (
                              <>
                                <Share2 className="h-3.5 w-3.5" />
                                {tt("Post to the platform feed")}
                              </>
                            ) : (
                              <>
                                <MetaIcon className="h-3.5 w-3.5" />
                                {meta?.label ?? tt("Confirm this action")}
                              </>
                            )}
                          </p>
                          {pa.tool === "feed_post" ? (
                            <>
                              {pa.title ? (
                                <p className="mt-2 text-sm font-semibold text-foreground">
                                  {pa.title}
                                </p>
                              ) : null}
                              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">
                                {pa.content}
                              </p>
                            </>
                          ) : (
                            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">
                              {pa.summary}
                            </p>
                          )}
                          {pa.tool !== "feed_post" ? (
                            st === "done" ? (
                              <p className="mt-3 flex items-start gap-1.5 text-sm font-semibold bld-accent">
                                <Check className="mt-0.5 h-4 w-4 shrink-0" />
                                {stAnswer ?? tt("Done.")}
                              </p>
                            ) : st === "cancelled" ? (
                              <p className="mt-3 text-sm text-muted-foreground">
                                {tt("Cancelled. Nothing was done.")}
                              </p>
                            ) : (
                              <div className="mt-3 space-y-2">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={st === "posting"}
                                    onClick={() => handleConfirmAction(idx, pa)}
                                    className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/85 disabled:opacity-60"
                                  >
                                    {st === "posting" ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Check className="h-3.5 w-3.5" />
                                    )}
                                    {st === "posting" ? tt("Working…") : tt(meta?.confirmLabel ?? "Confirm")}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={st === "posting"}
                                    onClick={() => handleCancelAction(idx)}
                                    className="rounded-md border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground disabled:opacity-60"
                                  >
                                    {tt("Cancel")}
                                  </button>
                                </div>
                                {st === "error" && stErr ? (
                                  <p className="text-xs font-medium text-destructive">
                                    {stErr}
                                  </p>
                                ) : null}
                              </div>
                            )
                          ) : st === "posted" ? (
                            <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold bld-accent">
                              <Check className="h-4 w-4" />
                              {tt("Posted to the feed")}
                            </p>
                          ) : st === "cancelled" ? (
                            <p className="mt-3 text-sm text-muted-foreground">
                              {tt("Cancelled. Nothing was posted.")}
                            </p>
                          ) : (
                            <div className="mt-3 space-y-2">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={st === "posting"}
                                  onClick={() => handleConfirmAction(idx, pa)}
                                  className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/85 disabled:opacity-60"
                                >
                                  {st === "posting" ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Share2 className="h-3.5 w-3.5" />
                                  )}
                                  {st === "posting" ? tt("Posting…") : tt("Post it")}
                                </button>
                                <button
                                  type="button"
                                  disabled={st === "posting"}
                                  onClick={() => handleCancelAction(idx)}
                                  className="rounded-md border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground disabled:opacity-60"
                                >
                                  {tt("Cancel")}
                                </button>
                              </div>
                              {st === "error" && stErr ? (
                                <p className="text-xs font-medium text-destructive">
                                  {stErr}
                                </p>
                              ) : null}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 bld-accent" />
                      {tt("The full answer is in your Genius chat.")}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-muted/50 px-5 py-3 text-sm text-muted-foreground">
                      <span>
                        {tt("{0} tokens ({1} in, {2} out)", result.usage.prompt_tokens + result.usage.completion_tokens, result.usage.prompt_tokens, result.usage.completion_tokens)}
                      </span>
                      <span className="ms-auto text-foreground">
                        {tt("{0} credits used", Number(result.credits.charged).toFixed(2))}
                        {result.credits.balance != null &&
                          `, ${tt("{0} left", Number(result.credits.balance).toLocaleString(ttLocale(), { maximumFractionDigits: 2 }))}`}
                      </span>
                    </div>
                  </div>
                )}

                {/* Task queue — unified into Mission Control (the former
                    standalone Task pipeline section lives here now) */}
                <div className="border-t border-border pt-5">
                  <TaskPipeline agents={agents} onRunComplete={refreshAfterQueueRun} />
                </div>
              </div>
            </div>
          </section>
        </div>
    </div>
  );
}

/* ── Agents tab entry point ──────────────────────────────────────────
 * Every role dashboard mounts this default export for the Agents tab.
 * The tab now opens on the Muse-style AgentsConsole — a chat with the
 * selected agent on the real agent-runtime engine — and the classic
 * management console above stays fully intact, one tap away through
 * the console's "Manage agents" view (builder/editor, vault, sharing,
 * fundraiser, task pipeline). The Imagine Studio office passes
 * botLink and keeps the classic view directly, exactly as before. */
export default function SFHCallAgents(props: SFHCallAgentsProps = {}) {
  if (props.botLink) return <SFHCallAgentsClassic {...props} />;
  return <AgentsConsole renderClassic={() => <SFHCallAgentsClassic />} />;
}

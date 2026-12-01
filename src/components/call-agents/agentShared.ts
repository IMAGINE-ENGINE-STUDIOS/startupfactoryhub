import { supabase } from "@/integrations/supabase/client";
import {
  agentInstant,
  agentLlama33,
  agentMaverick,
  agentScout,
  agentSpark,
} from "@/assets/agents/characters";

// ── Shared pieces for the two Agents surfaces (the Muse-style
// AgentsConsole and the classic SFHCallAgents management console):
// the agent row type, the call-agents edge-function helper, and the
// persona/character treatment. Users pick specialists by what they do,
// never by the model underneath: the model id stays in state/data (the
// backend needs it), while the UI only ever speaks in personas — role,
// skill, and character. ────────────────────────────────────────────────

export interface AgentIntegrations {
  lightpaper: boolean;
  crm: boolean;
  journey: boolean;
  resourcemap: boolean;
}

export interface CallAgent {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  tools: string[];
  coordination: { mode?: string; integrations?: Partial<AgentIntegrations> };
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Persona {
  role: string;
  skill: string;
  img: string;
}

export const PERSONAS: Record<string, Persona> = {
  "llama-3.3-70b-versatile": {
    role: "Builder",
    skill: "Builds, writes and ships — pages, plans, code and documents.",
    img: agentLlama33,
  },
  "meta-llama/llama-4-maverick-17b-128e-instruct": {
    role: "Launcher",
    skill: "Launches ideas fast — campaigns, pitches and go-to-market.",
    img: agentMaverick,
  },
  "meta-llama/llama-4-scout-17b-16e-instruct": {
    role: "Analyst",
    skill: "Researches and analyzes — markets, data and competitors.",
    img: agentScout,
  },
  "meta/muse-spark-open": {
    role: "Architect",
    skill: "Designs systems and strategy — deep, structured thinking.",
    img: agentSpark,
  },
  "llama-3.1-8b-instant": {
    role: "Ideator",
    skill: "Quick ideas and snappy answers in seconds.",
    img: agentInstant,
  },
};

export const personaForModel = (model: string): Persona =>
  PERSONAS[model] ?? PERSONAS["llama-3.3-70b-versatile"];

// The classic call-agents edge function (list/save/delete/share/vault/
// pipeline runs + the fundraiser). The chat console's live answers come
// from agent-runtime instead, but team management stays on this API.
export async function callAgentsApi(
  body: Record<string, unknown>,
): Promise<any> {
  const { data, error } = await supabase.functions.invoke("call-agents", {
    body,
  });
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

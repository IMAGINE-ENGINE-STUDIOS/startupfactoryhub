-- SFH Agents Console: persisted chat threads for the Muse-style Agents
-- console (AgentsConsole.tsx). One conversation belongs to one user and
-- one of their call_agents; messages carry the agent-runtime response
-- metadata (tool steps + serving provider) alongside the text, so a
-- reopened thread shows exactly what the agent did. The console treats
-- these tables as best-effort: until this migration is applied it keeps
-- threads in localStorage instead, so the UI never hard-fails on a
-- database that does not have them yet.

CREATE TABLE public.agent_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agent_id uuid REFERENCES public.call_agents(id) ON DELETE CASCADE,
  title text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_conversations TO authenticated;
GRANT ALL ON public.agent_conversations TO service_role;
ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own agent conversations" ON public.agent_conversations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own agent conversations" ON public.agent_conversations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own agent conversations" ON public.agent_conversations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own agent conversations" ON public.agent_conversations FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX agent_conversations_user_idx ON public.agent_conversations(user_id, updated_at DESC);
CREATE INDEX agent_conversations_agent_idx ON public.agent_conversations(agent_id, updated_at DESC);
CREATE TRIGGER update_agent_conversations_updated_at BEFORE UPDATE ON public.agent_conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.agent_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.agent_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  steps jsonb,
  provider text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_messages TO authenticated;
GRANT ALL ON public.agent_messages TO service_role;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own agent messages" ON public.agent_messages FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own agent messages" ON public.agent_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own agent messages" ON public.agent_messages FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own agent messages" ON public.agent_messages FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX agent_messages_conversation_idx ON public.agent_messages(conversation_id, created_at ASC);

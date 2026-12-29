import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// The morning brief (supabase/functions/morning-brief). Members read their
// own rows; every change goes through the function.

export interface BriefItem {
  key: string;
  kind:
    | "agenda"
    | "task"
    | "approval"
    | "signature"
    | "email"
    | "message"
    | "connection"
    | "contact"
    | "journey"
    | "event";
  title: string;
  detail?: string;
  at?: string;
  allDay?: boolean;
  eventId?: string;
}

export interface MorningBrief {
  id: string;
  brief_date: string;
  status: "writing" | "done";
  opened_at: string | null;
  content: {
    summary?: string;
    first?: { key: string; why: string }[];
    items?: BriefItem[];
    note?: "no_credits" | "no_model" | "quiet";
    googleFailed?: boolean;
  };
}

export interface BriefSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  timezone: string;
  language: string;
  paused_at: string | null;
}

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("morning-brief", {
    body,
  });
  if (error) throw error;
  return data;
}

export function useMorningBrief() {
  const { user } = useAuth();
  const client = useQueryClient();
  const queryKey = ["morning-brief", user?.id];
  // A brief takes some seconds to write: look again until it is there.
  const [waiting, setWaiting] = useState(false);

  const query = useQuery({
    queryKey,
    enabled: !!user,
    refetchInterval: waiting ? 4000 : 60_000,
    queryFn: async () => {
      const [settings, brief] = await Promise.all([
        supabase
          .from("brief_settings" as any)
          .select("enabled, hour, minute, timezone, language, paused_at")
          .eq("user_id", user!.id)
          .maybeSingle(),
        supabase
          .from("morning_briefs" as any)
          .select("id, brief_date, status, opened_at, content")
          .eq("user_id", user!.id)
          .order("brief_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (settings.error) throw settings.error;
      if (brief.error) throw brief.error;
      return {
        settings: settings.data as unknown as BriefSettings | null,
        brief: brief.data as unknown as MorningBrief | null,
      };
    },
  });
  const brief = query.data?.brief ?? null;
  useEffect(() => {
    setWaiting(brief?.status === "writing");
  }, [brief?.status]);

  const refresh = () => client.invalidateQueries({ queryKey });
  const save = useMutation({
    mutationFn: (s: Omit<BriefSettings, "paused_at">) =>
      call({ mode: "settings", ...s }),
    onSettled: refresh,
  });
  const writeNow = useMutation({
    mutationFn: () => call({ mode: "now" }),
    onSettled: refresh,
  });
  const markOpened = useMutation({
    mutationFn: () => call({ mode: "opened" }),
    onSettled: refresh,
  });

  return {
    // Hidden, not broken, where the tables are not there yet.
    ready: query.isSuccess,
    settings: query.data?.settings ?? null,
    brief,
    save,
    writeNow,
    markOpened,
  };
}

import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { useToast } from "@/hooks/use-toast";

export type IntegrationProvider = {
  id: string;
  name: string;
  auth_type: "oauth2" | "oauth2_pkce" | "api_key";
  icon_url: string | null;
  default_scopes: string[];
  docs_url: string | null;
  enabled: boolean;
};

export type UserIntegration = {
  id: string;
  provider_id: string;
  account_label: string | null;
  status: "active" | "revoked" | "error";
  scopes: string[];
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

// Apps can be connected from Tools, the admin panel and any agents chat: the
// provider sends people back to the page they started from.
const RETURN_KEY = "sfh-connect-return";
export const connectReturnPath = () => sessionStorage.getItem(RETURN_KEY) ?? "/tools";

/** Says how a connection went when the provider sends the member back. */
export function useConnectResult() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const status = params.get("integration");
    if (!status) return;
    const provider = params.get("provider") ?? "the provider";
    const message = params.get("message");
    if (status === "success") {
      toast({ title: "Connected", description: `${provider} is now linked to your account.` });
    } else {
      toast({
        title: "Connection failed",
        description: message ? `${provider}: ${message}` : `Could not connect ${provider}.`,
        variant: "destructive",
      });
    }
    const rest = new URLSearchParams(params);
    ["integration", "provider", "message"].forEach((k) => rest.delete(k));
    setParams(rest, { replace: true });
  }, [params, setParams, toast]);
}

export function useIntegrations() {
  const qc = useQueryClient();
  const isAdmin = useUserRole().roles.includes("admin");

  const providersQuery = useQuery({
    queryKey: ["integration_providers", isAdmin],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integration_providers")
        .select("*")
        .order("name");
      if (error) throw error;
      // Google is open to admins first, to test it before Google's review.
      return (data as IntegrationProvider[]).filter(
        (p) => p.enabled || (p.id === "google" && isAdmin),
      );
    },
  });

  const connectionsQuery = useQuery({
    queryKey: ["user_integrations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_integrations")
        .select("id,provider_id,account_label,status,scopes,expires_at,created_at,updated_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as UserIntegration[];
    },
  });

  const startOAuth = useMutation({
    mutationFn: async (provider_id: string) => {
      const here = window.location.pathname + window.location.search;
      sessionStorage.setItem(RETURN_KEY, here);
      const { data, error } = provider_id === "google"
        ? await supabase.functions.invoke("google-connect", { body: { mode: "start" } })
        : await supabase.functions.invoke("integrations-start", {
          body: { provider_id, redirect_to: `${window.location.origin}${here}` },
        });
      if (error) throw error;
      if (!data?.url) throw new Error("No OAuth URL returned");
      window.location.href = data.url;
    },
  });

  const setApiKey = useMutation({
    mutationFn: async (params: { provider_id: string; api_key: string }) => {
      const { data, error } = await supabase.functions.invoke("integrations-set-api-key", {
        body: params,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["user_integrations"] }),
  });

  const disconnect = useMutation({
    mutationFn: async ({ id, provider_id }: { id: string; provider_id: string }) => {
      const { data, error } = provider_id === "google"
        ? await supabase.functions.invoke("google-connect", { body: { mode: "disconnect" } })
        : await supabase.functions.invoke("integrations-disconnect", {
          body: { integration_id: id },
        });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["user_integrations"] }),
  });

  return {
    providers: providersQuery.data ?? [],
    connections: connectionsQuery.data ?? [],
    isLoading: providersQuery.isLoading || connectionsQuery.isLoading,
    startOAuth,
    setApiKey,
    disconnect,
    refetch: () => {
      qc.invalidateQueries({ queryKey: ["user_integrations"] });
      qc.invalidateQueries({ queryKey: ["integration_providers"] });
    },
  };
}

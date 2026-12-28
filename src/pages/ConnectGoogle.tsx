import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { connectReturnPath } from "@/features/integrations/useIntegrations";

// Google sends the member back here after the permission page. The code is
// traded with the member's own session, then the page they started from shows how it went.
export default function ConnectGoogle() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    if (loading || started.current) return;
    started.current = true;
    const back = (message?: string) => {
      const result = new URLSearchParams({
        integration: message ? "error" : "success",
        provider: "Google",
        ...(message ? { message } : {}),
      });
      const path = connectReturnPath();
      navigate(`${path}${path.includes("?") ? "&" : "?"}${result}`, { replace: true });
    };
    if (!user) return back("please sign in and connect again");
    if (params.get("error")) return back("you did not give permission");
    void supabase.functions
      .invoke("google-connect", {
        body: {
          mode: "finish",
          code: params.get("code"),
          state: params.get("state"),
        },
      })
      .then(({ error }) =>
        back(error ? "that did not go through, please connect again" : undefined)
      );
  }, [loading, user, params, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Connecting Google…
    </div>
  );
}

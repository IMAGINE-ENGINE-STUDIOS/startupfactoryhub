import { useEffect, useState } from "react";
import { Check, Loader2, Plug } from "lucide-react";
import { useIntegrations } from "@/features/integrations/useIntegrations";
import { useToast } from "@/hooks/use-toast";

// Connecting Gmail, Calendar and Drive without leaving the agents: a card
// inside the chat, and a line in the side panel.

/** What agent-runtime/google.ts reports when a run needed Google. */
export const needsGoogle = (steps?: { result_summary: string }[]) =>
  (steps ?? []).some((s) => s.result_summary === "Google is not connected");

const CONNECT =
  "flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] transition hover:opacity-90 disabled:opacity-50";
const QUIET =
  "rounded-full bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-foreground ring-1 ring-border transition hover:bg-muted disabled:opacity-50";

function useGoogle(onLeave?: () => void) {
  const { providers, connections, isLoading, startOAuth, disconnect, refetch } =
    useIntegrations();
  const { toast } = useToast();
  const failed = (title: string) => () =>
    toast({ title, description: "Please try again.", variant: "destructive" });
  const connection = connections.find((c) =>
    c.provider_id === "google" && c.status === "active"
  );
  return {
    ready: !isLoading,
    // Google opens to members once its review is done.
    available: providers.some((p) => p.id === "google"),
    connection,
    busy: startOAuth.isPending || disconnect.isPending,
    refetch,
    connect: () => {
      onLeave?.();
      startOAuth.mutate("google", { onError: failed("Google did not open") });
    },
    disconnect: () =>
      connection &&
      disconnect.mutate(
        { id: connection.id, provider_id: "google" },
        { onError: failed("Google could not be disconnected") },
      ),
  };
}

interface CardProps {
  /** Runs just before the browser leaves for Google. */
  onLeave: () => void;
  /** Asks again what could not be done without Google. */
  onRetry?: () => void;
  /** In an empty chat the card only invites: nothing to say once connected. */
  invite?: boolean;
}

export function GoogleConnectCard({ onLeave, onRetry, invite }: CardProps) {
  const google = useGoogle(onLeave);
  const { refetch } = google;
  // The agent just found out how things stand; the page may still hold older news.
  useEffect(() => {
    if (!invite) refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!google.ready) return null;

  if (google.connection) {
    if (invite) return null;
    return (
      <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-500/25 bg-background/60 px-3 py-2.5 text-xs text-muted-foreground">
        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
        <span className="min-w-0 break-words">
          Google is connected: {google.connection.account_label}
        </span>
        {onRetry && (
          <button type="button" className={QUIET} onClick={onRetry}>
            Ask again
          </button>
        )}
      </div>
    );
  }
  if (!google.available) return null;
  return (
    <div className="mt-2.5 rounded-2xl border border-emerald-500/25 bg-background/60 px-3 py-2.5 text-left">
      <p className="text-[13px] font-semibold text-foreground">
        Connect Gmail, Calendar and Drive
      </p>
      <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
        Your agents ask you before they send or create anything. You can
        disconnect at any time.
      </p>
      <button
        type="button"
        className={`${CONNECT} mt-2`}
        disabled={google.busy}
        onClick={google.connect}
      >
        {google.busy
          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
          : <Plug className="h-3.5 w-3.5" />}
        Connect Google
      </button>
    </div>
  );
}

export function ConnectedAppsSection({ onLeave }: { onLeave: () => void }) {
  const google = useGoogle(onLeave);
  const [armed, setArmed] = useState(false);
  if (!google.ready || (!google.available && !google.connection)) return null;
  return (
    <section aria-label="Connected apps">
      <div className="mt-5 flex items-center gap-2">
        <Plug className="h-3.5 w-3.5 text-primary" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Connected apps
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-xl px-2 py-1.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-foreground">Google</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {google.connection?.account_label ?? "Gmail, Calendar and Drive"}
          </p>
        </div>
        {google.connection
          ? (
            <button
              type="button"
              className={QUIET}
              disabled={google.busy}
              onClick={() => {
                if (!armed) return setArmed(true);
                setArmed(false);
                google.disconnect();
              }}
            >
              {armed ? "Tap again" : "Disconnect"}
            </button>
          )
          : (
            <button
              type="button"
              className={QUIET}
              disabled={google.busy}
              onClick={google.connect}
            >
              Connect
            </button>
          )}
      </div>
    </section>
  );
}

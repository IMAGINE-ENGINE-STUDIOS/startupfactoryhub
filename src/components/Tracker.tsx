import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, X, ArrowRight } from "lucide-react";
import {
  APP_VERSION,
  CHANGELOG,
  getLastSeenVersion,
  setLastSeenVersion,
  getUnseenEntries,
  isUpdatePromptSuppressed,
} from "@/lib/changelog";
import { cn } from "@/lib/utils";

/**
 * Tracker — detects app version changes and proposes the Take-the-Tour
 * to give a detailed, informed update of what's new.
 *
 * Renders a small toast-style card bottom-left when a new version is
 * available compared to the user's last-seen version.
 */
export default function Tracker() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (isUpdatePromptSuppressed()) return;
    // Only trigger on the dashboard so the tour can target dashboard elements.
    if (!location.pathname.startsWith("/dashboard")) return;

    const last = getLastSeenVersion();
    if (last === APP_VERSION) return;
    // Defer slightly so the dashboard mounts first.
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [user, location.pathname]);

  if (!open) return null;

  const unseen = getUnseenEntries(getLastSeenVersion());
  const latest = unseen[0] ?? CHANGELOG[0];

  const dismiss = (markSeen: boolean) => {
    if (markSeen) setLastSeenVersion(APP_VERSION);
    setOpen(false);
  };

  const startTour = () => {
    setLastSeenVersion(APP_VERSION);
    setOpen(false);
    // Re-use the existing Take-the-Tour engine.
    window.dispatchEvent(new CustomEvent("sfh:start-tour"));
  };

  return (
    <div
      className={cn(
        "fixed bottom-20 left-4 z-[80] lg:bottom-4 lg:left-64 w-[360px] max-w-[calc(100vw-2rem)]",
        "rounded-xl border border-border bg-popover text-popover-foreground",
        "shadow-[0_20px_60px_-20px_hsl(220_25%_4%/0.7)] animate-scale-in"
      )}
      role="alertdialog"
      aria-label="App update available"
    >
      <button
        onClick={() => dismiss(false)}
        aria-label="Close"
        className="absolute top-2.5 right-2.5 text-muted-foreground hover:text-foreground transition"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="relative">
            <div className="relative h-7 w-7 rounded-lg bg-primary flex items-center justify-center">
              <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-muted-foreground">
              Tracker · v{APP_VERSION}
            </div>
            <h4 className="text-sm font-semibold leading-tight truncate">{latest.title}</h4>
          </div>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed mb-3">
          {latest.summary}
        </p>

        {latest.highlights.length > 0 && (
          <ul className="mb-3 space-y-1">
            {latest.highlights.slice(0, 4).map((h) => (
              <li
                key={h}
                className="text-[11px] text-foreground/80 flex items-start gap-1.5"
              >
                <span className="mt-1 h-1 w-1 rounded-full bg-primary shrink-0" />
                <span className="leading-snug">{h}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dismiss(true)}
            className="text-xs text-muted-foreground"
          >
            Dismiss
          </Button>
          <Button
            size="sm"
            onClick={startTour}
            className="gap-1.5"
          >
            Take the tour <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

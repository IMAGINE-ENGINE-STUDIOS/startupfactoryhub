import { tt } from "@/lib/tt";
import { useCallback, useEffect, useRef, useState } from "react";
import { Globe, Hand, Loader2, Maximize2, Minimize2, Square } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// The live browser of an approved browser task: what it shows, what it has
// done, and the member's part in it (say yes or no, answer, take over,
// stop). Everything goes through agent-runtime, which checks that the run
// is the member's own.

interface RunView {
  status: string; // queued | running | waiting | done | error | stopped
  goal: string;
  steps: number;
  max_steps: number;
  credits: number | null; // taken so far; null when nothing is charged
  journal: { at: string; text: string }[];
  waiting: {
    id: string;
    kind: "confirm" | "question" | "hand_over";
    text: string;
    why: string;
    details: { label: string; value: string }[];
  } | null;
  live_url: string | null;
}

type Decision = "stop" | "take_over" | "give_back" | "yes" | "no" | "answer";

async function call(body: Record<string, unknown>): Promise<RunView> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", { body });
  if (error) {
    const reply = await (error as any).context?.json?.().catch(() => null);
    throw new Error(reply?.error || "The browser can't be reached right now.");
  }
  return data as RunView;
}

// Only Browserbase's own live view is ever framed.
function liveUrl(raw: string | null): string | null {
  try {
    const u = new URL(raw ?? "");
    if (u.protocol !== "https:" || !/(^|\.)browserbase\.com$/.test(u.hostname)) return null;
    u.searchParams.set("navbar", "false");
    return u.toString();
  } catch {
    return null;
  }
}

export function BrowserRunPanel({ taskId }: { taskId: string }) {
  const [view, setView] = useState<RunView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [large, setLarge] = useState(false);
  // The address is signed anew on every read; keep the first one for a page
  // so the view does not reload every few seconds.
  const [frame, setFrame] = useState<string | null>(null);
  const shown = useRef("");
  const stepsRef = useRef<HTMLOListElement>(null);

  const show = useCallback((v: RunView) => {
    setView(v);
    setError("");
    const url = liveUrl(v.live_url);
    const page = url ? new URL(url).pathname + (new URL(url).searchParams.get("wss") ?? "").split("?")[0] : "";
    if (page !== shown.current) {
      shown.current = page;
      setFrame(url);
    }
  }, []);

  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const v = await call({ mode: "browser_view", task_id: taskId });
        if (!off) show(v);
      } catch (e) {
        if (!off) setError(e instanceof Error ? e.message : String(e));
      }
      if (!off) timer = setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [taskId, show]);

  const count = view?.journal.length ?? 0;
  useEffect(() => {
    stepsRef.current?.scrollTo({ top: stepsRef.current.scrollHeight });
  }, [count]);

  const act = async (decision: Decision) => {
    setBusy(true);
    try {
      show(
        await call({
          mode: "browser_act",
          task_id: taskId,
          decision,
          text: reply.trim(),
          waiting_id: view?.waiting?.id ?? "",
        }),
      );
      setReply("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const waiting = view?.waiting ?? null;
  const ended = !!view && ["done", "error", "stopped"].includes(view.status);
  const theirs = waiting?.kind === "hand_over";
  const status = !view
    ? "Opening the browser…"
    : ended
      ? "Finished"
      : theirs
        ? "You have the browser"
        : waiting
          ? "Waiting for you"
          : `Working · step ${view.steps} of up to ${view.max_steps}`;

  return (
    <section
      aria-label={tt("Live browser")}
      className="max-h-[62%] shrink-0 overflow-y-auto border-t border-border bg-background px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Globe className="h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground" title={view?.goal}>
          {status}
          {view?.credits != null && (
            <span className="font-normal text-muted-foreground">
              {tt(" · {0} {1} used", view.credits, String(view.credits === 1 ? "credit" : "credits"))}
            </span>
          )}
        </p>
        {!ended && (
          <>
            {frame && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 rounded-md px-2"
                aria-label={large ? tt("Make the browser smaller") : tt("Make the browser larger")}
                onClick={() => setLarge((v) => !v)}
              >
                {large ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </Button>
            )}
            {theirs ? (
              <Button size="sm" className="h-7 rounded-md px-3 text-xs" disabled={busy} onClick={() => void act("give_back")}>
                {tt("Give it back")}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="h-7 rounded-md px-3 text-xs"
                disabled={busy || !frame}
                onClick={() => void act("take_over")}
              >
                <Hand className="mr-1 h-3.5 w-3.5" /> {tt("Take over")}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              className="h-7 rounded-md px-3 text-xs text-destructive"
              disabled={busy || !view}
              onClick={() => void act("stop")}
            >
              <Square className="mr-1 h-3 w-3" /> {tt("Stop")}
            </Button>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {waiting && (
        <div role="status" className="mt-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2.5">
          <p className="whitespace-pre-wrap break-words text-sm font-medium text-foreground">
            {waiting.kind === "confirm" ? `${waiting.text}?` : waiting.text}
          </p>
          {waiting.details.length > 0 && (
            <dl className="mt-1.5 space-y-0.5 text-xs">
              {waiting.details.map((d, i) => (
                <div key={i} className="flex gap-2">
                  <dt className="shrink-0 text-muted-foreground">{d.label || tt("Field")}:</dt>
                  <dd className="min-w-0 break-words text-foreground">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {waiting.why && <p className="mt-1 text-xs text-muted-foreground">{waiting.why}</p>}
          {waiting.kind === "confirm" && (
            <div className="mt-2 flex gap-2">
              <Button size="sm" className="h-7 rounded-md px-3 text-xs" disabled={busy} onClick={() => void act("yes")}>
                {tt("Yes, do it")}
              </Button>
              <Button size="sm" variant="outline" className="h-7 rounded-md px-3 text-xs" disabled={busy} onClick={() => void act("no")}>
                {tt("No")}
              </Button>
            </div>
          )}
          {waiting.kind === "question" && (
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (reply.trim()) void act("answer");
              }}
            >
              <Input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={tt("Your answer")}
                aria-label={tt("Your answer")}
                className="h-8 rounded-md text-xs"
              />
              <Button size="sm" type="submit" className="h-8 rounded-md px-3 text-xs" disabled={busy || !reply.trim()}>
                {tt("Send")}
              </Button>
            </form>
          )}
        </div>
      )}

      <div className={`mt-2 grid gap-3 ${large ? "" : "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`}>
        <div className="aspect-[16/10] overflow-hidden rounded-md border border-border bg-muted">
          {frame && !ended ? (
            <iframe
              title={tt("Live browser")}
              src={frame}
              sandbox="allow-same-origin allow-scripts"
              allow="clipboard-read; clipboard-write"
              // Only the member's turn makes it clickable.
              className={`h-full w-full ${theirs ? "" : "pointer-events-none"}`}
              tabIndex={theirs ? 0 : -1}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              {ended ? tt("The browser is closed.") : <Loader2 className="h-4 w-4 animate-spin" aria-label={tt("Opening the browser")} />}
            </div>
          )}
        </div>
        <ol ref={stepsRef} className="max-h-48 space-y-1.5 overflow-y-auto text-xs text-muted-foreground">
          {(view?.journal ?? []).map((j, i) => (
            <li key={`${j.at}-${i}`} className={i === count - 1 ? "break-words text-foreground" : "break-words"}>
              {j.text}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

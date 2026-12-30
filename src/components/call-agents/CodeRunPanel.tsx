import { tt } from "@/lib/tt";
import { useEffect, useRef, useState } from "react";
import { Code2, Download, Loader2, Square, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

// An approved coding task: what the coding agent is doing, and the files it
// made. Everything goes through agent-runtime, which checks that the run is
// the member's own.

interface RunView {
  status: string; // running | done | error | stopped
  goal: string;
  journal: { at: string; text: string }[];
  files: { id: string; name: string; size: number }[];
  credits: number | null; // null when nothing is charged
  max_credits: number | null;
}

async function call(body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke("agent-runtime", { body });
  if (error) {
    const reply = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(reply?.error || "The coding agent can't be reached right now.");
  }
  return data;
}

const sizeOf = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;

const STATUS: Record<string, string> = {
  running: "Writing code",
  done: "Code ready",
  error: "Coding ended early",
  stopped: "Coding stopped",
};

export function CodeRunPanel({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const [view, setView] = useState<RunView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const stepsRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      let running = true;
      try {
        const v = (await call({ mode: "code_view", task_id: taskId })) as RunView;
        if (off) return;
        setView(v);
        setError("");
        running = v.status === "running";
      } catch (e) {
        if (!off) setError(e instanceof Error ? e.message : String(e));
      }
      if (!off && running) timer = setTimeout(tick, 4000);
    };
    void tick();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [taskId]);

  const count = view?.journal.length ?? 0;
  useEffect(() => {
    stepsRef.current?.scrollTo({ top: stepsRef.current.scrollHeight });
  }, [count]);

  const running = !view || view.status === "running";

  const stop = async () => {
    setBusy("stop");
    try {
      setView((await call({ mode: "code_stop", task_id: taskId })) as RunView);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  };

  const download = async (file: RunView["files"][number]) => {
    setBusy(file.id);
    try {
      const data = await call({ mode: "code_file", task_id: taskId, file_id: file.id });
      if (!(data instanceof Blob)) throw new Error("That file couldn't be downloaded.");
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name.split("/").pop() || "file";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <section aria-label={tt("Coding task")} className="max-h-[50%] shrink-0 overflow-y-auto border-t border-border bg-background px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
        ) : (
          <Code2 className="h-4 w-4 shrink-0 text-primary" />
        )}
        <p role="status" className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground" title={view?.goal}>
          {view ? (STATUS[view.status] ?? view.status) : error ? tt("Coding task") : tt("Opening the coding task…")}
          {view?.credits != null && (
            <span className="font-normal text-muted-foreground">
              {running
                ? tt(" · {0} of up to {1} credits", view.credits, view.max_credits)
                : tt(" · {0} {1} used", view.credits, String(view.credits === 1 ? "credit" : "credits"))}
            </span>
          )}
        </p>
        {view && running && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 rounded-md px-3 text-xs text-destructive"
            disabled={!!busy}
            onClick={() => void stop()}
          >
            <Square className="mr-1 h-3 w-3" /> {tt("Stop")}
          </Button>
        )}
        {(!running || error) && (
          <Button size="sm" variant="ghost" className="h-7 rounded-md px-2" aria-label={tt("Close the coding panel")} onClick={onClose}>
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {!!view?.files.length && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {view.files.map((f) => (
            <li key={f.id} className="max-w-full">
              <Button
                size="sm"
                variant="outline"
                className="h-8 max-w-full rounded-md px-3 text-xs"
                disabled={!!busy}
                onClick={() => void download(f)}
              >
                {busy === f.id ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                ) : (
                  <Download className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">{f.name}</span>
                <span className="ml-1.5 shrink-0 opacity-60">{sizeOf(f.size)}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {count > 0 && (
        <ol ref={stepsRef} className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs text-muted-foreground">
          {view!.journal.map((j, i) => (
            <li key={`${j.at}-${i}`} className={i === count - 1 ? "break-words text-foreground" : "break-words"}>
              {j.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

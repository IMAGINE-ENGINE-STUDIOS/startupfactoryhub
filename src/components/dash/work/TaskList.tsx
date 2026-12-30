import { useEffect, useRef, useState, type FormEvent } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { Check, GripVertical, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Empty, Meter } from "../DashUI";
import type { Task } from "./journeySteps";
import { useWork } from "./kit";

interface RowProps {
  task: Task;
  disabled: boolean;
  onToggle: () => void;
  onRename: (text: string) => void;
  onRemove: () => void;
  onMove: (by: 1 | -1) => void;
  onDrop: () => void;
}

function TaskRow({ task, disabled, onToggle, onRename, onRemove, onMove, onDrop }: RowProps) {
  const { tx, word } = useWork();
  const drag = useDragControls();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = word(task.text);
  const keep = () => {
    const text = draft?.trim();
    if (text && text !== shown) onRename(text);
    setDraft(null);
  };
  return (
    <Reorder.Item value={task.id} dragListener={false} dragControls={drag} onDragEnd={onDrop} className="flex items-start gap-3 bg-card py-2.5">
      <button
        type="button" role="checkbox" aria-checked={task.completed} aria-label={shown} disabled={disabled}
        onClick={onToggle} className="work-check mt-1.5"
      >
        <Check className="h-4 w-4" strokeWidth={3} />
      </button>
      {draft === null ? (
        <button
          type="button" disabled={disabled} onClick={() => setDraft(shown)} title={tx("Edit")}
          className={cn("min-h-9 min-w-0 flex-1 py-1.5 text-start leading-relaxed [overflow-wrap:anywhere]", task.completed && "text-muted-foreground line-through decoration-1")}
        >
          {shown}
        </button>
      ) : (
        <Input
          autoFocus value={draft} maxLength={300} aria-label={tx("Edit")} className="h-9 flex-1"
          onChange={(e) => setDraft(e.target.value)} onBlur={keep}
          onKeyDown={(e) => {
            if (e.key === "Enter") keep();
            if (e.key === "Escape") setDraft(null);
          }}
        />
      )}
      {!disabled && (
        <span className="flex shrink-0">
          <button type="button" onClick={onRemove} aria-label={`${tx("Remove")}: ${shown}`} className="work-icon"><Trash2 className="h-4 w-4" /></button>
          <button
            type="button" aria-label={tx("Move {name}. Drag, or use the arrow keys.", { name: shown })}
            className="work-icon cursor-grab touch-none"
            onPointerDown={(e) => drag.start(e)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              onMove(e.key === "ArrowUp" ? -1 : 1);
            }}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </span>
      )}
    </Reorder.Item>
  );
}

/** The tasks of one step: tick, reword, reorder, add. */
export default function TaskList({ tasks, disabled, onChange }: { tasks: Task[]; disabled: boolean; onChange: (tasks: Task[]) => void }) {
  const { tx } = useWork();
  const [list, setList] = useState(tasks);
  const latest = useRef(list);
  const [hideDone, setHideDone] = useState(false);
  const [text, setText] = useState("");
  latest.current = list;
  useEffect(() => setList(tasks), [tasks]);

  const change = (next: Task[]) => {
    setList(next);
    onChange(next);
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    change([...list, { id: `task-${Date.now()}`, text: text.trim(), completed: false }]);
    setText("");
  };
  const move = (id: string, by: 1 | -1) => {
    const ids = shown.map((s) => s.id);
    const swap = ids[ids.indexOf(id) + by];
    if (!swap) return;
    const next = [...list];
    const a = next.findIndex((n) => n.id === id);
    const b = next.findIndex((n) => n.id === swap);
    [next[a], next[b]] = [next[b], next[a]];
    change(next);
  };
  const done = list.filter((i) => i.completed).length;
  const shown = hideDone ? list.filter((i) => !i.completed) : list;
  /** Hidden tasks keep their place while the visible ones move around them. */
  const reorder = (ids: string[]) =>
    setList((now) => {
      const moved = ids.map((id) => now.find((n) => n.id === id)!);
      let at = 0;
      return now.map((n) => (ids.includes(n.id) ? moved[at++] : n));
    });

  return (
    <div>
      {list.length > 0 && (
        <div className="mb-3">
          <Meter share={done / list.length} cells={Math.min(32, Math.max(12, list.length * 3))} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span aria-live="polite">{tx("{done} of {total} tasks done", { done, total: list.length })}</span>
            <span className="-mx-3 flex flex-wrap">
              {done > 0 && (
                <button type="button" aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)} className="work-pick">{tx("Hide done")}</button>
              )}
              {!disabled && done < list.length && (
                <button type="button" onClick={() => change(list.map((i) => ({ ...i, completed: true })))} className="work-pick">{tx("Tick all")}</button>
              )}
              {!disabled && done > 0 && (
                <button type="button" onClick={() => change(list.map((i) => ({ ...i, completed: false })))} className="work-pick">{tx("Untick all")}</button>
              )}
            </span>
          </div>
        </div>
      )}
      {list.length === 0 && <Empty text={tx("No tasks yet. Add the first one below.")} />}
      <Reorder.Group axis="y" values={shown.map((s) => s.id)} onReorder={reorder} className="work-list">
        {shown.map((task) => (
          <TaskRow
            key={task.id} task={task} disabled={disabled}
            onToggle={() => change(list.map((i) => (i.id === task.id ? { ...i, completed: !i.completed } : i)))}
            onRename={(next) => change(list.map((i) => (i.id === task.id ? { ...i, text: next } : i)))}
            onRemove={() => change(list.filter((i) => i.id !== task.id))}
            onMove={(by) => move(task.id, by)}
            onDrop={() => onChange(latest.current)}
          />
        ))}
      </Reorder.Group>
      {!disabled && (
        <form onSubmit={add} className="mt-3 flex gap-2">
          <Input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={tx("Add a task")} aria-label={tx("Add a task")} />
          <button type="submit" disabled={!text.trim()} aria-label={tx("Add")} className="work-btn work-btn-quiet px-3"><Plus className="h-4 w-4" /></button>
        </form>
      )}
    </div>
  );
}

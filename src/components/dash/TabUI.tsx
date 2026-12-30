import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, Trash2, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import "./dash.css";
import "./tab.css";

// Pieces shared by the Net, Jobs and Learn tabs. Styles: tab.css.

export interface View<T extends string> {
  id: T;
  label: string;
  count?: number;
  /** The count is waiting on the member. */
  hot?: boolean;
}

export function Views<T extends string>({ views, view, onView, label }: { views: View<T>[]; view: T; onView: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="tab-views">
      {views.map((v) => (
        <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => onView(v.id)}>
          {v.label}
          {!!v.count && <span className="tab-count" data-hot={v.hot || undefined}>{v.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="tab-search">
      <Search aria-hidden="true" strokeWidth={1.75} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} />
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="tab-chips">
      {options.map((o) => (
        <button key={o.id} type="button" className="tab-chip" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export function IconButton({ icon: Icon, label, onClick, className }: { icon: LucideIcon; label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={cn("tab-icon", className)} onClick={onClick} aria-label={label} title={label}>
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </button>
  );
}

/** Deletes on the second press: window.confirm() never shows in the app's webview. */
export function DeleteButton({ label, confirm, onDelete }: { label: string; confirm: string; onDelete: () => void }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const press = () => {
    window.clearTimeout(timer.current);
    if (armed) {
      setArmed(false);
      onDelete();
      return;
    }
    setArmed(true);
    timer.current = window.setTimeout(() => setArmed(false), 4000);
  };
  return (
    <button type="button" className={cn("tab-icon", armed && "w-auto gap-1.5 px-2.5 text-sm font-semibold")} data-danger data-armed={armed || undefined}
      onClick={press} aria-label={armed ? confirm : label} title={label}>
      <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
      {armed && confirm}
    </button>
  );
}

export function Face({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
  return (
    <Avatar className={cn("h-12 w-12 shrink-0 rounded-lg", className)}>
      <AvatarImage src={src || undefined} alt="" className="object-cover" />
      <AvatarFallback className="rounded-lg bg-primary/15 text-sm font-semibold">{letters}</AvatarFallback>
    </Avatar>
  );
}

/** Waiting cells while a grid loads. */
export function CellsWait({ n = 6, className }: { n?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("tab-cells", className)}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="tab-cell h-44">
          <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
          <div className="mt-4 h-4 w-full animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-4/5 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

/** An empty or failed view: what it is for, and the way forward. */
export function Blank({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="dash-panel py-14 md:py-20">
      <h2 className="tab-title max-w-[24ch] text-2xl">{title}</h2>
      {text && <p className="mt-3 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{text}</p>}
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

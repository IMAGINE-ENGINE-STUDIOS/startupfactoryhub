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

export function Views<T extends string>({ views, view, onView, label }: { views: View<T>[]; view: NoInfer<T>; onView: (v: NoInfer<T>) => void; label: string }) {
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

export interface Option<T extends string> { id: T; label: string }

export function Chips<T extends string>({ options, value, onChange, label }: { options: Option<T>[]; value: NoInfer<T>; onChange: (v: NoInfer<T>) => void; label: string }) {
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

const GLYPHS = "01{}[]<>/*+=#";

/** A field of code with a slow wave through it, for views with nothing to show yet. */
function GlyphField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cell = 22;
    let w = 0, h = 0, color = "";
    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let y = 0; y * cell < h; y++) {
        for (let x = 0; x * cell < w; x++) {
          const wave = Math.sin(x * 0.42 + y * 0.31 - now / 1400) * Math.sin(x * 0.17 - y * 0.55 + now / 2300);
          if (wave <= 0.04) continue;
          // Fades toward the text at the start of the panel.
          ctx.globalAlpha = Math.min(1, wave * 1.1) * Math.min(1, (x * cell) / w * 1.6);
          ctx.fillText(GLYPHS[(x * 7 + y * 13 + Math.floor(now / 1700 + x * y * 0.37)) % GLYPHS.length], x * cell + cell / 2, y * cell + cell / 2);
        }
      }
    };
    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * ratio;
      el.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = "13px ui-monospace, Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      color = getComputedStyle(el).color;
      draw(performance.now());
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    const theme = new MutationObserver(size);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    const timer = still ? 0 : window.setInterval(() => { if (!document.hidden) draw(performance.now()); }, 80);
    return () => { watch.disconnect(); theme.disconnect(); window.clearInterval(timer); };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="tab-field" />;
}

/** An empty or failed view: what it is for, and the way forward. */
export function Blank({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="dash-panel tab-blank">
      <GlyphField />
      <div className="relative max-w-[34rem]">
        <h2 className="tab-title max-w-[22ch] text-2xl leading-tight md:text-3xl">{title}</h2>
        {text && <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{text}</p>}
        {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
      </div>
    </div>
  );
}

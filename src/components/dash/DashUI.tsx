import { useEffect, useId, useState, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

// The pieces every dashboard tab is built from. Styles: dash.css.

/** Puts values into a text: fill("{n} views", { n: 3 }). */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole));

const GLYPHS = "01<>/{}[]=+*#";
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Text that resolves out of code when it appears or changes. */
export function Decode({ text }: { text: string }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (still()) {
      setShown(text);
      return;
    }
    let step = 0;
    const steps = 14;
    const run = () => {
      step++;
      const clear = Math.floor((step / steps) * text.length);
      setShown(
        step >= steps
          ? text
          : text.slice(0, clear) +
              Array.from(text.slice(clear), (c) => (c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""),
      );
      if (step >= steps) window.clearInterval(timer);
    };
    const timer = window.setInterval(run, 36);
    return () => window.clearInterval(timer);
  }, [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown}</span>
    </>
  );
}

/** A flat panel; neighbours in a .dash-grid share one hairline. */
export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cn("dash-panel", className)}>
      {title && (
        <header className="dash-panel-head">
          <h2 id={id}>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** A quiet text button for a panel's corner or an empty panel. */
export function PanelLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="dash-link">
      {children}
    </button>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="max-w-[46ch] text-sm leading-relaxed text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

export interface Loadable<T> {
  data: T | undefined;
  isError: boolean;
  refetch: () => unknown;
}

/** Shows a query's result, its wait, or its failure with a way to retry. */
export function Loaded<T>({ query, lines = 3, children }: { query: Loadable<T>; lines?: number; children: (data: T) => ReactNode }) {
  const { t } = useLanguage();
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {t("dash.loadError")}
        <button type="button" onClick={() => query.refetch()} className="dash-link inline-flex items-center gap-1.5">
          <RotateCw className="h-3.5 w-3.5" />
          {t("dash.retry")}
        </button>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="space-y-3">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-5 animate-pulse rounded bg-muted" style={{ width: `${88 - i * 14}%` }} />
      ))}
    </div>
  );
}

/** One count per day. Hover or drag across it to read a day. */
export function DayBars({ days, label }: { days: number[]; label: string }) {
  const { t, language } = useLanguage();
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(1, ...days);
  const today = new Date();
  const dateOf = (i: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (days.length - 1 - i));
    return d.toLocaleDateString(language, { month: "short", day: "numeric" });
  };
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
    setAt(Math.max(0, Math.min(days.length - 1, i)));
  };
  return (
    <div>
      <div className="relative" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        <div aria-hidden="true" dir="ltr" className={cn("flex items-end border-b border-border", days.some(Boolean) ? "h-40 sm:h-48" : "h-16")}>
          {days.map((n, i) => (
            <div key={i} className="flex h-full flex-1 items-end px-px">
              <div
                className={cn("dash-bar", !n && "dash-bar-none", at !== null && at !== i && "opacity-40")}
                style={{ height: n ? `${Math.max(5, (n / top) * 100)}%` : 3 }}
              />
            </div>
          ))}
        </div>
        {at !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
            style={{ left: `clamp(3.5rem, ${((at + 0.5) / days.length) * 100}%, calc(100% - 3.5rem))` }}
          >
            {dateOf(at)}: <strong className="tabular-nums">{days[at]}</strong>
          </div>
        )}
      </div>
      <div aria-hidden="true" dir="ltr" className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{dateOf(0)}</span>
        <span>{t("dash.today")}</span>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr><th>{t("dash.day")}</th><th>{label}</th></tr>
        </thead>
        <tbody>
          {days.map((n, i) => (
            <tr key={i}><td>{dateOf(i)}</td><td>{n}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** How much of something is there: a share from 0 to 1, drawn as code cells. */
export function Meter({ share, cells = 24 }: { share: number; cells?: number }) {
  const lit = Math.round(Math.max(0, Math.min(1, share)) * cells);
  return (
    <span aria-hidden="true" className="flex h-2 gap-[2px]">
      {Array.from({ length: cells }, (_, i) => (
        <span key={i} className={cn("h-full flex-1 rounded-[1px]", i < lit ? "bg-primary" : "bg-muted")} />
      ))}
    </span>
  );
}

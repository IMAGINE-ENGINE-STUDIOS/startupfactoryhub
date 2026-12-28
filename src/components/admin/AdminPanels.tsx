import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Building blocks of the edge-to-edge admin screens. Panels carry no radius,
// shadow or outer gap: neighbours share one hairline (see .admin-grid).

export const fmt = (n: number) => n.toLocaleString();
export const pct = (part: number, whole: number) =>
  whole > 0 && part > 0 ? `${((part / whole) * 100).toFixed(part / whole < 0.1 ? 1 : 0)}%` : '0%';

export function PanelGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('admin-grid', className)}>{children}</div>;
}

export function Panel({ title, note, action, className, children }: {
  title: string; note?: ReactNode; action?: ReactNode; className?: string; children: ReactNode;
}) {
  return (
    <section className={cn('admin-panel min-w-0 p-4 lg:p-6', className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-tight text-[color:var(--a-ink)]">{title}</h3>
          {note && <p className="mt-1 text-[13px] leading-snug text-[color:var(--a-mute)]">{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-sm text-[color:var(--a-mute)]">{children}</p>;
}

/** Change against the previous period. `better` says which direction is good. */
export function Delta({ cur, prev, better = 'up' }: { cur: number; prev: number; better?: 'up' | 'none' }) {
  if (prev === 0 && cur === 0) return <span className="text-[color:var(--a-mute)]">No change</span>;
  if (prev === 0) return <span className="text-[color:var(--a-mute)]">None in the period before</span>;
  const change = Math.round(((cur - prev) / prev) * 100);
  if (change === 0) return <span className="text-[color:var(--a-mute)]">Same as before</span>;
  const tone = better === 'none' ? '--a-mute' : change > 0 ? '--a-good' : '--a-bad';
  return (
    <span style={{ color: `var(${tone})` }} title={`${fmt(prev)} in the period before`}>
      {change > 0 ? '▲' : '▼'} {fmt(Math.abs(change))}%
    </span>
  );
}

export interface BarRow { name: string; value: number; label?: string; hint?: string }

export function BarList({ rows, max }: { rows: BarRow[]; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name} title={r.hint}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-[color:var(--a-ink)]">{r.name}</span>
            <span className="shrink-0 tabular-nums text-[color:var(--a-ink)]">{r.label ?? fmt(r.value)}</span>
          </div>
          <div className="h-1.5 bg-[color:var(--a-track)]">
            <div className="h-full rounded-r-[3px] bg-[color:var(--a-s1)]" style={{ width: `${Math.min(100, (r.value / top) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

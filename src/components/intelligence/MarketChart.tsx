import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { type Market } from "./useMarket";

const DAY = 86_400_000;
const HEIGHT = 210;
const PAD = { top: 10, right: 12, bottom: 24, left: 38 };

export const dayLabel = (day: string, language: string, withYear = false) =>
  new Date(day).toLocaleDateString(language, { month: "short", day: "numeric", timeZone: "UTC", ...(withYear && { year: "numeric" }) });

/** What a line said on a day: its last point up to then. */
const valueOn = (line: [string, number][], day: string) => {
  let v: number | null = null;
  for (const [d, p] of line) if (d <= day) v = p;
  return v;
};

/** Genius's and the members' forecast over time. A value holds until it changes. */
export default function MarketChart({ market }: { market: Market }) {
  const { t, language } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const { genius, crowd } = market.history;
  const end = Date.parse((market.outcome?.resolved_at ?? new Date().toISOString()).slice(0, 10));
  const first = Math.min(...[genius[0], crowd[0]].filter(Boolean).map(([d]) => Date.parse(d)), end);
  const start = Math.min(first, end - 13 * DAY);
  const days = Array.from({ length: Math.round((end - start) / DAY) + 1 }, (_, i) =>
    new Date(start + i * DAY).toISOString().slice(0, 10));
  const x = (i: number) => PAD.left + (i / (days.length - 1)) * (width - PAD.left - PAD.right);
  const y = (p: number) => PAD.top + (1 - p / 100) * (HEIGHT - PAD.top - PAD.bottom);

  const lines = [
    { key: "genius", name: t("market.genius"), points: genius },
    { key: "crowd", name: t("market.members"), points: crowd },
  ].filter((l) => l.points.length > 0).map((l) => {
    const values = days.map((d) => valueOn(l.points, d));
    let path = "";
    values.forEach((v, i) => {
      if (v !== null) path += path ? `H${x(i)}V${y(v)}` : `M${x(i)} ${y(v)}`;
    });
    return { ...l, values, path };
  });

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - r.left - PAD.left) / (r.width - PAD.left - PAD.right);
    setAt(Math.max(0, Math.min(days.length - 1, Math.round(share * (days.length - 1)))));
  };

  return (
    <div>
      {/* Mounted without lines too: the observer needs the box. */}
      <div ref={box} dir="ltr" className="relative touch-pan-y" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        <svg width={width} height={HEIGHT} aria-hidden="true" className="block max-w-full">
          {[0, 50, 100].map((p) => (
            <g key={p}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(p)} y2={y(p)} className="stroke-border" />
              <text x={PAD.left - 8} y={y(p) + 4} textAnchor="end" className="fill-muted-foreground text-xs">{p}%</text>
            </g>
          ))}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={y(0)} className="stroke-muted-foreground" />}
          {lines.map((l) => <path key={l.key} d={l.path} className={`mk-line mk-line-${l.key}`} />)}
          {lines.map((l) => {
            const i = at ?? days.length - 1;
            const v = l.values[i];
            return v === null ? null : <circle key={l.key} cx={x(i)} cy={y(v)} r={4.5} className={`mk-dot mk-dot-${l.key}`} />;
          })}
          <text x={PAD.left} y={HEIGHT - 5} className="fill-muted-foreground text-xs">{dayLabel(days[0], language)}</text>
          <text x={width - PAD.right} y={HEIGHT - 5} textAnchor="end" className="fill-muted-foreground text-xs">{dayLabel(days[days.length - 1], language)}</text>
        </svg>
        {at !== null && lines.length > 0 && (
          <div
            className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
            style={{ left: `clamp(4.5rem, ${x(at)}px, calc(100% - 4.5rem))` }}
          >
            <p className="mb-1 text-muted-foreground">{dayLabel(days[at], language)}</p>
            {lines.map((l) => (
              <p key={l.key} className="flex items-center gap-2">
                <span className={`mk-key mk-key-${l.key}`} />
                {l.name}
                <strong className="ms-auto ps-3 tabular-nums">{l.values[at] === null ? "–" : `${l.values[at]}%`}</strong>
              </p>
            ))}
          </div>
        )}
      </div>
      {lines.length === 0
        ? <p className="mt-3 text-sm text-muted-foreground">{t("market.chartNone")}</p>
        : (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {lines.map((l) => (
              <li key={l.key} className="flex items-center gap-2"><span className={`mk-key mk-key-${l.key}`} />{l.name}</li>
            ))}
            {genius.length === 1 && (
              <li className="text-muted-foreground">
                {t("market.chartStart").replace("{date}", dayLabel(genius[0][0], language))}
              </li>
            )}
          </ul>
        )}
      <table className="sr-only">
        <caption>{t("market.chart")}</caption>
        <thead><tr><th>{t("market.day")}</th>{lines.map((l) => <th key={l.key}>{l.name}</th>)}</tr></thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d}><td>{dayLabel(d, language)}</td>{lines.map((l) => <td key={l.key}>{l.values[i] ?? "–"}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

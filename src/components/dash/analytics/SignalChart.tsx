import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { fill } from "../DashUI";
import { DAY, dayEnd, type Period } from "./analyticsData";

const GLYPHS = "01<>/{}[]=+*#";
const COL = 13;
const ROW = 15;
const PAD = { top: 26, bottom: 4, right: 14, left: 56 };

/** A round top for the axis, so its three marks are whole numbers. */
export function axisTop(max: number): number {
  if (max <= 2) return 2;
  const unit = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 4, 6, 8, 10]) if (m * unit >= max && (m * unit) % 2 === 0) return m * unit;
  return 10 * unit;
}

interface Props {
  points: number[];
  /** The stretch before, or null when there is nothing to compare with. */
  before: number[] | null;
  /** Posts written in each point. */
  marks: number[];
  period: Period;
  label: string;
}

/**
 * One metric over time. The line and its scale are exact; what falls under it
 * is code. Hover, drag or use the arrow keys to read a point.
 */
export default function SignalChart({ points, before, marks, period, label }: Props) {
  const { t, language } = useLanguage();
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [at, setAt] = useState<number | null>(null);

  const top = axisTop(Math.max(0, ...points, ...(before ?? [])));
  const target = useMemo(
    () => ({ now: points.map((n) => n / top), before: before?.map((n) => n / top) ?? null, marks }),
    [points, before, marks, top],
  );
  const drawn = useRef<number[]>([]);
  const restart = useRef<() => void>(() => {});
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const box = boxRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let last = 0;
    let moveFrom: number[] | null = null;
    let moveStart = 0;
    let ink = { line: "", quiet: "", text: "", ground: "", before: "" };
    let rain: { char: number; head: number; speed: number }[] = [];

    const readInk = () => {
      const css = getComputedStyle(box);
      const v = (name: string) => css.getPropertyValue(name).trim();
      ink = { line: v("--primary"), quiet: v("--border"), text: v("--muted-foreground"), ground: v("--card"), before: v("--neon-purple") };
    };
    const measure = () => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = r.width;
      height = r.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rain = Array.from({ length: Math.ceil(width / COL) }, (_, i) => ({
        char: i * 7, head: Math.random() * 1.6, speed: 0.1 + Math.random() * 0.16,
      }));
    };

    const draw = (now: number) => {
      const { now: goal, before: old, marks: posts } = targetRef.current;
      if (moveFrom && moveFrom.length === goal.length && !still) {
        const k = Math.min(1, (now - moveStart) / 480);
        const ease = 1 - (1 - k) ** 3;
        drawn.current = goal.map((g, i) => moveFrom![i] + (g - moveFrom![i]) * ease);
        if (k === 1) moveFrom = null;
      } else {
        drawn.current = goal;
        moveFrom = null;
      }
      const list = drawn.current;
      const inner = { w: width - PAD.left - PAD.right, h: height - PAD.top - PAD.bottom };
      const x = (i: number) => PAD.left + (list.length < 2 ? 0 : (i / (list.length - 1)) * inner.w);
      const y = (v: number) => PAD.top + (1 - v) * inner.h;
      const base = y(0);
      ctx.clearRect(0, 0, width, height);

      ctx.lineWidth = 1;
      ctx.strokeStyle = `hsl(${ink.quiet})`;
      [0, 0.5, 1].forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(0, Math.round(y(v)) + 0.5);
        ctx.lineTo(width, Math.round(y(v)) + 0.5);
        ctx.stroke();
      });

      // The code under the line: brightest where it meets it.
      ctx.font = '11px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = `hsl(${ink.line})`;
      const step = inner.w / Math.max(1, list.length - 1);
      rain.forEach((col, c) => {
        const cx = c * COL + COL / 2;
        const f = Math.max(0, Math.min(list.length - 1, (cx - PAD.left) / step));
        const i = Math.floor(f);
        const v = list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (f - i);
        const roof = y(v);
        for (let r = 0, cy = base - 5; cy > roof + 9; r++, cy -= ROW) {
          const depth = (cy - roof) / Math.max(1, base - roof);
          const drop = still ? 1 : Math.abs(((cy - PAD.top) / inner.h) - (col.head % 1.6));
          ctx.globalAlpha = 0.34 * (1 - depth) ** 1.4 + 0.07 + (drop < 0.05 ? 0.45 : drop < 0.12 ? 0.16 : 0);
          ctx.fillText(GLYPHS[(col.char + r * 5) % GLYPHS.length], cx, cy);
        }
      });
      ctx.globalAlpha = 1;

      const path = (values: number[]) => {
        ctx.beginPath();
        values.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
        ctx.stroke();
      };
      ctx.lineJoin = ctx.lineCap = "round";
      if (old) {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = `hsl(${ink.before})`;
        ctx.globalAlpha = 0.8;
        path(old);
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = `hsl(${ink.line})`;
      path(list);

      // Posts: a small diamond above the plot.
      ctx.fillStyle = `hsl(${ink.text})`;
      posts.forEach((n, i) => {
        if (!n) return;
        ctx.save();
        ctx.translate(Math.max(6, Math.min(width - 6, x(i))), 9);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.restore();
      });
    };

    const loop = (now: number) => {
      frame = 0;
      // The line moves at full rate; the code only needs some 14 frames a second.
      if (moveFrom || now - last > 70) {
        const dt = Math.min(0.2, (now - last) / 1000);
        last = now;
        rain.forEach((c) => {
          c.head += c.speed * dt;
          if (Math.random() < 0.012) c.char++;
        });
        draw(now);
      }
      if (visible && !document.hidden && (!still || moveFrom)) frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    restart.current = () => {
      moveFrom = [...drawn.current];
      moveStart = performance.now();
      if (still) draw(moveStart);
      else wake();
    };

    readInk();
    measure();
    draw(performance.now());
    const sizes = new ResizeObserver(() => { measure(); draw(performance.now()); });
    sizes.observe(box);
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !still) wake(); });
    seen.observe(box);
    const theme = new MutationObserver(() => { readInk(); draw(performance.now()); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const back = () => { if (!document.hidden && !still) wake(); };
    document.addEventListener("visibilitychange", back);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  useEffect(() => restart.current(), [target]);
  useEffect(() => setAt(null), [period]);

  const n = points.length;
  /** The days a point covers, `back` periods ago. */
  const dates = (i: number, back = 0) => {
    const end = dayEnd(Date.now());
    const show = (ago: number) =>
      new Date(end - (ago + 0.5) * DAY).toLocaleDateString(language, { month: "short", day: "numeric" });
    const newest = (n - 1 - i) * period.step + back * period.days;
    return period.step === 1 ? show(newest) : fill(t("an.range"), { from: show(newest + period.step - 1), to: show(newest) });
  };
  const share = (i: number) => (n < 2 ? 0 : i / (n - 1));
  const leftOf = (i: number) => `calc(${PAD.left}px + (100% - ${PAD.left + PAD.right}px) * ${share(i)})`;
  const read = (i: number) =>
    [`${dates(i)}: ${points[i].toLocaleString(language)}`, before && `${dates(i, 1)}: ${before[i].toLocaleString(language)}`]
      .filter(Boolean).join(". ");

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left - PAD.left) / (r.width - PAD.left - PAD.right);
    setAt(Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))));
  };
  const key = (e: React.KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? n - 2) + 1, Home: 0, End: n - 1 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(n - 1, moves[e.key])));
  };
  const yOf = (v: number) => `calc(${PAD.top}px + (100% - ${PAD.top + PAD.bottom}px) * ${1 - v / top})`;

  return (
    <div dir="ltr">
      <div
        ref={boxRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(at ?? n - 1) + 1}
        aria-valuetext={read(at ?? n - 1)}
        className="dash-chart"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        {[top, top / 2].map((v) => (
          <span key={v} aria-hidden="true" className="dash-chart-tick" style={{ top: yOf(v) }}>{v.toLocaleString(language)}</span>
        ))}
        {at !== null && (
          <>
            <span aria-hidden="true" className="absolute bottom-0 w-px bg-foreground/40" style={{ left: leftOf(at), top: PAD.top }} />
            <span aria-hidden="true" className="dash-chart-dot" style={{ left: leftOf(at), top: yOf(points[at]) }} />
            <div aria-hidden="true" className="dash-chart-tip" style={{ left: `clamp(6.5rem, ${leftOf(at)}, calc(100% - 6.5rem))` }}>
              <p className="flex items-baseline justify-between gap-5">
                <span className="text-muted-foreground">{dates(at)}</span>
                <strong className="text-base tabular-nums">{points[at].toLocaleString(language)}</strong>
              </p>
              {before && (
                <p className="flex items-baseline justify-between gap-5 text-muted-foreground">
                  <span>{dates(at, 1)}</span>
                  <span className="tabular-nums">{before[at].toLocaleString(language)}</span>
                </p>
              )}
              {marks[at] > 0 && (
                <p className="mt-1 text-muted-foreground">{marks[at] === 1 ? t("an.markOne") : fill(t("an.markMany"), { n: marks[at] })}</p>
              )}
            </div>
          </>
        )}
      </div>
      <div aria-hidden="true" className="flex justify-between px-4 pt-2 text-xs text-muted-foreground md:px-6">
        <span>{dates(0)}</span>
        {n > 8 && <span className="hidden sm:inline">{dates(Math.floor((n - 1) / 2))}</span>}
        <span>{period.step === 1 ? t("dash.today") : dates(n - 1)}</span>
      </div>
      <div className="sr-only"><table>
        <caption>{label}</caption>
        <thead><tr><th>{t("dash.day")}</th><th>{t("an.now")}</th>{before && <th>{t("an.before")}</th>}<th>{t("an.posts")}</th></tr></thead>
        <tbody>
          {points.map((v, i) => (
            <tr key={i}><td>{dates(i)}</td><td>{v}</td>{before && <td>{before[i]}</td>}<td>{marks[i]}</td></tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

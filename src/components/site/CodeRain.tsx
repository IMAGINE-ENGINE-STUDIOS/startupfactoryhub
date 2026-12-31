import { useEffect, useRef } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*#%&$ﾊﾐﾋｱｳｼﾅﾓﾆｻ";
/** Rows of the stamp sheet: emerald, purple, and the lit head of each. */
const INKS = ["#14b981", "#b45cff", "#d9fff2", "#f2e0ff"];
const COL = 19;
const ROW = 17;
const FRAME_MS = 50;

/** Matrix code falling over the whole of its (positioned) parent. Emerald, one column in three purple. */
export default function CodeRain({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const cell = Math.ceil(ROW * ratio);
    const sheet = document.createElement("canvas");
    sheet.width = cell * GLYPHS.length;
    sheet.height = cell * INKS.length;
    const pen = sheet.getContext("2d");
    if (!pen) return;
    pen.font = `600 ${Math.round(13 * ratio)}px 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    INKS.forEach((ink, r) => {
      pen.fillStyle = ink;
      [...GLYPHS].forEach((g, i) => pen.fillText(g, (i + 0.5) * cell, (r + 0.5) * cell));
    });

    type Drop = { x: number; head: number; pace: number; length: number; light: number; ink: number; seed: number };
    let drops: Drop[] = [];
    let rows = 0;
    const layout = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      rows = Math.ceil(h / ROW);
      drops = Array.from({ length: Math.ceil(w / COL) }, (_, i) => {
        const depth = Math.random();
        return {
          x: i * COL, seed: Math.floor(Math.random() * 997), ink: Math.random() < 0.34 ? 1 : 0,
          pace: 3 + depth * 8, length: 9 + Math.floor(Math.random() * 18), light: 0.3 + depth * 0.7,
          head: Math.random() * (rows + 20),
        };
      });
      draw(0);
    };
    const draw = (seconds: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of drops) {
        d.head += d.pace * seconds;
        if (d.head - d.length > rows) d.head = -Math.random() * 14;
        const top = Math.floor(d.head);
        for (let n = 0; n < d.length; n++) {
          const row = top - n;
          if (row < 0 || row > rows) continue;
          // A character stays where it fell; now and then one changes.
          const glyph = (row * 31 + d.seed + (n % 7 === 3 ? top : 0)) % GLYPHS.length;
          ctx.globalAlpha = d.light * (n ? 0.8 * (1 - n / d.length) ** 1.5 : 1);
          ctx.drawImage(sheet, glyph * cell, (n ? d.ink : d.ink + 2) * cell, cell, cell, Math.round(d.x * ratio), Math.round(row * ROW * ratio), cell, cell);
        }
      }
      ctx.globalAlpha = 1;
    };

    let frame = 0;
    let last = 0;
    let visible = true;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      draw(Math.min(0.1, (now - last) / 1000));
      last = now;
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (visible && !still && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    const resize = new ResizeObserver(layout);
    resize.observe(canvas);
    watch.observe(canvas);
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}

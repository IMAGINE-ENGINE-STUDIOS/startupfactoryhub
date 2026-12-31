import { useEffect, useRef } from "react";

/** The color of a column's trail and of its lit head. */
type Ink = readonly [trail: string, head: string];
const EMERALD: Ink = ["#14b981", "#d9fff2"];
const PURPLE: Ink = ["#b45cff", "#f2e0ff"];
const GOLD: Ink = ["#ffb454", "#fff0d6"];
/**
 * What falls and how big. Emerald leads; one column in three takes one of the other inks.
 * `rowsPerDrop` adds drops to a column as it gets taller, so a long section stays full.
 * Money repeats the dollar and the euro so they are seen the most.
 */
const RAINS = {
  code: {
    glyphs: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*#%&$ﾊﾐﾋｱｳｼﾅﾓﾆｻ"],
    inks: [EMERALD, PURPLE],
    font: 13, col: 19, row: 17, dimmest: 0.3, rowsPerDrop: Infinity,
  },
  money: {
    glyphs: [..."$€£$¥€₿$₹€₩$₺€₱£₫$₦€¥₪$₴₡€₲¢"],
    inks: [EMERALD, PURPLE, GOLD],
    font: 19, col: 25, row: 24, dimmest: 0.5, rowsPerDrop: 20,
  },
};
const FRAME_MS = 50;

/** Matrix code, or currency symbols, falling over the whole of its (positioned) parent. */
export default function CodeRain({
  className = "",
  rain = "code",
}: {
  className?: string;
  rain?: keyof typeof RAINS;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { glyphs, inks, font, col, row: rowHeight, dimmest, rowsPerDrop } = RAINS[rain];
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const cell = Math.ceil(rowHeight * ratio);
    const sheet = document.createElement("canvas");
    sheet.width = cell * glyphs.length;
    sheet.height = cell * inks.length * 2;
    const pen = sheet.getContext("2d");
    if (!pen) return;
    pen.font = `600 ${Math.round(font * ratio)}px 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    // Two rows of the stamp sheet for each ink: its trail, then its head.
    inks.flat().forEach((ink, r) => {
      pen.fillStyle = ink;
      glyphs.forEach((g, i) => pen.fillText(g, (i + 0.5) * cell, (r + 0.5) * cell));
    });

    type Drop = { x: number; head: number; pace: number; length: number; light: number; ink: number; seed: number };
    let drops: Drop[] = [];
    let rows = 0;
    const layout = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      rows = Math.ceil(h / rowHeight);
      const columns = Math.ceil(w / col);
      const perColumn = Math.max(1, Math.ceil(rows / rowsPerDrop));
      drops = Array.from({ length: columns * perColumn }, (_, i) => {
        const depth = Math.random();
        return {
          x: (i % columns) * col, seed: Math.floor(Math.random() * 997), ink: Math.random() < 0.34 ? 1 + Math.floor(Math.random() * (inks.length - 1)) : 0,
          pace: 3 + depth * 8, length: 9 + Math.floor(Math.random() * 18), light: dimmest + depth * (1 - dimmest),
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
          const glyph = (row * 31 + d.seed + (n % 7 === 3 ? top : 0)) % glyphs.length;
          ctx.globalAlpha = d.light * (n ? 0.8 * (1 - n / d.length) ** 1.5 : 1);
          ctx.drawImage(sheet, glyph * cell, (d.ink * 2 + (n ? 0 : 1)) * cell, cell, cell, Math.round(d.x * ratio), Math.round(row * rowHeight * ratio), cell, cell);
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
  }, [rain]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}

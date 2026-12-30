import { useEffect, useId, useRef, useState } from "react";
import { fill, useProgramTexts, type ProgramTexts } from "@/translations/programs";

const GLYPHS = "ABCDEFGHKLMNPRSTUVXYZ0123456789<>/{}[]=+*#%&$;:";
const CELL = 13;
const COMPILE_MS = 1500;
const INK = "#d9fff0";
const EMERALD = "#12c48b";
const GOLD = "#ffb454";
const BAR = "rgba(150,255,215,0.2)";
const PANEL = "#0c2a20";
const GROUND = "#06170f";

type Ctx = CanvasRenderingContext2D;
type Labels = ProgramTexts["mvp"]["ui"];

const box = (c: Ctx, x: number, y: number, w: number, h: number, color: string, r = 6) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), r);
  c.fill();
};
const write = (c: Ctx, text: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = "left", max?: number) => {
  c.font = `600 ${size}px Sora, Manrope, sans-serif`;
  c.textBaseline = "middle";
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(text, x, y, max);
};

/** The sketch of the product, in four kinds. Only shapes and the startup's own name: no invented figures. */
const sketch = (c: Ctx, w: number, h: number, kind: number, name: string, ui: Labels) => {
  c.fillStyle = GROUND;
  c.fillRect(0, 0, w, h);
  const pad = Math.round(w * 0.04);
  const small = w < 460;
  const size = small ? 13 : 15;
  if (kind === 3) {
    // Two phones: a list and a detail.
    const ph = h - pad * 1.6;
    const pw = Math.min(ph * 0.5, w * 0.42);
    const left = w / 2 - pw - pad * 0.6;
    [left, w / 2 + pad * 0.6].forEach((x, n) => {
      const y = pad * 0.8 + (n ? pad : 0);
      const ih = ph - pad;
      box(c, x, y, pw, ih, "#1c5c47", 26);
      box(c, x + 3, y + 3, pw - 6, ih - 6, PANEL, 23);
      const ix = x + 18;
      const iw = pw - 36;
      if (!n) {
        write(c, name, ix, y + 38, size + 2, INK, "left", iw);
        write(c, ui.today, ix, y + 66, size - 2, EMERALD);
        for (let i = 0; i < 5; i++) {
          const top = y + 86 + i * ((ih - 110) / 5);
          const row = (ih - 110) / 5 - 9;
          box(c, ix, top, iw, row, i === 1 ? "#14513c" : "#0f3a2b", 10);
          box(c, ix + 10, top + row / 2 - 11, 22, 22, i === 1 ? GOLD : EMERALD, 11);
          box(c, ix + 42, top + row / 2 - 9, iw * 0.5, 6, "rgba(217,255,240,0.7)", 3);
          box(c, ix + 42, top + row / 2 + 4, iw * 0.32, 5, BAR, 3);
        }
      } else {
        const g = c.createLinearGradient(ix, y, ix + iw, y + ih * 0.4);
        g.addColorStop(0, "#0f7f5d");
        g.addColorStop(1, GOLD);
        c.fillStyle = g;
        c.beginPath();
        c.roundRect(ix, y + 26, iw, ih * 0.36, 14);
        c.fill();
        const t = y + 26 + ih * 0.36 + 24;
        [0.8, 1, 0.92, 0.6].forEach((k, i) => box(c, ix, t + i * 17, iw * k, i ? 6 : 9, i ? BAR : "rgba(217,255,240,0.8)", 3));
        for (let i = 0; i < 4; i++) box(c, ix + i * (iw / 4), t + 84, iw / 4 - 7, 32, i === 2 ? GOLD : "#14513c", 8);
        box(c, ix, y + ih - 62, iw, 40, EMERALD, 20);
        write(c, ui.book, ix + iw / 2, y + ih - 41, size, GROUND, "center");
      }
    });
    return;
  }
  // A window with the startup's name on top.
  box(c, 0, 0, w, 50, PANEL, 0);
  box(c, pad, 16, 18, 18, GOLD, 5);
  write(c, name, pad + 28, 26, size + 2, INK, "left", w * 0.42);
  box(c, w - pad - 26, 12, 26, 26, "#1f6a51", 13);
  for (let i = 0; i < 3; i++) if (!small) box(c, w * 0.58 + i * 58, 22, 40, 7, BAR, 3);
  const top = 50 + pad;
  const body = h - top - pad;
  if (kind === 0) {
    box(c, pad, top, w - pad * 2, 38, PANEL, 19);
    write(c, ui.search, pad + 20, top + 20, size - 1, "rgba(217,255,240,0.6)");
    box(c, w - pad - 76, top + 5, 70, 28, EMERALD, 14);
    const cols = small ? 2 : 3;
    const gap = pad * 0.7;
    const cw = (w - pad * 2 - gap * (cols - 1)) / cols;
    const ch = (body - 38 - gap * 2) / 2;
    for (let i = 0; i < cols * 2; i++) {
      const x = pad + (i % cols) * (cw + gap);
      const y = top + 38 + gap + Math.floor(i / cols) * (ch + gap);
      box(c, x, y, cw, ch, PANEL, 10);
      const g = c.createLinearGradient(x, y, x + cw, y + ch * 0.55);
      g.addColorStop(0, ["#0e6b50", "#1a4f7a", "#7a5a1a"][i % 3]);
      g.addColorStop(1, ["#37e0ab", "#46c7c0", "#ffb454"][i % 3]);
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(x + 7, y + 7, cw - 14, ch * 0.52, 7);
      c.fill();
      const b = y + ch * 0.52 + 20;
      box(c, x + 10, b, cw * 0.56, 7, "rgba(217,255,240,0.75)", 3);
      box(c, x + 10, b + 14, cw * 0.36, 6, BAR, 3);
      box(c, x + cw - 72, y + ch - 32, 62, 23, i === 1 ? GOLD : "#1b6b51", 11);
      write(c, ui.buy, x + cw - 41, y + ch - 20, 11, i === 1 ? GROUND : INK, "center", 52);
    }
  } else if (kind === 1) {
    const side = small ? 0 : w * 0.25;
    if (side) {
      box(c, pad, top, side, body, PANEL, 10);
      for (let i = 0; i < 6; i++) box(c, pad + 14, top + 20 + i * 34, side - 28 - (i % 3) * 18, 8, i === 0 ? EMERALD : BAR, 4);
    }
    const x = side ? pad * 2 + side : pad;
    const cw = w - x - pad;
    box(c, x, top + 6, 30, 30, EMERALD, 15);
    box(c, x + 42, top, cw * 0.62, 42, PANEL, 12);
    write(c, ui.hello, x + 58, top + 22, size, INK, "left", cw * 0.62 - 28);
    box(c, x + cw * 0.42, top + 60, cw * 0.58, 46, "#14694f", 12);
    box(c, x + cw * 0.42 + 16, top + 74, cw * 0.44, 6, "rgba(217,255,240,0.75)", 3);
    box(c, x + cw * 0.42 + 16, top + 87, cw * 0.28, 6, "rgba(217,255,240,0.75)", 3);
    box(c, x, top + 128, 30, 30, EMERALD, 15);
    const ah = Math.max(60, body - 128 - 66);
    box(c, x + 42, top + 122, cw * 0.78, ah, PANEL, 12);
    for (let i = 0; i * 18 < ah - 70; i++) box(c, x + 58, top + 142 + i * 18, cw * [0.62, 0.68, 0.5, 0.66, 0.36][i % 5], 6, "rgba(217,255,240,0.45)", 3);
    [0, 1, 2].forEach((i) => box(c, x + 58 + i * (cw * 0.2), top + 122 + ah - 40, cw * 0.18, 26, i ? "#14513c" : GOLD, 13));
    box(c, x, top + body - 44, cw, 44, PANEL, 22);
    write(c, ui.ask, x + 20, top + body - 21, size - 1, "rgba(217,255,240,0.6)", "left", cw - 80);
    box(c, x + cw - 38, top + body - 38, 32, 32, EMERALD, 16);
  } else {
    const gap = pad * 0.7;
    const cw = (w - pad * 2 - gap * 2) / 3;
    for (let i = 0; i < 3; i++) {
      const x = pad + i * (cw + gap);
      box(c, x, top, cw, 74, PANEL, 10);
      box(c, x + 14, top + 16, cw * 0.4, 6, BAR, 3);
      box(c, x + 14, top + 34, cw * [0.62, 0.48, 0.7][i], 15, i === 1 ? GOLD : EMERALD, 4);
    }
    const y = top + 74 + gap;
    const lh = body - 74 - gap;
    const lw = small ? w - pad * 2 : (w - pad * 2) * 0.66;
    box(c, pad, y, lw, lh, PANEL, 10);
    write(c, ui.week, pad + 16, y + 22, size - 1);
    const at = (i: number): [number, number] => [pad + 18 + (i / 11) * (lw - 36), y + lh - 24 - (0.16 + 0.055 * i + 0.09 * Math.sin(i * 1.7)) * (lh - 80) * 1.15];
    c.beginPath();
    c.moveTo(at(0)[0], y + lh - 16);
    for (let i = 0; i < 12; i++) c.lineTo(...at(i));
    c.lineTo(at(11)[0], y + lh - 16);
    c.fillStyle = "rgba(18,196,139,0.22)";
    c.fill();
    c.beginPath();
    for (let i = 0; i < 12; i++) c.lineTo(...at(i));
    c.lineWidth = 3;
    c.strokeStyle = EMERALD;
    c.stroke();
    box(c, at(11)[0] - 6, at(11)[1] - 6, 12, 12, GOLD, 6);
    if (!small) {
      const x = pad + lw + gap;
      const rw = w - pad - x;
      box(c, x, y, rw, lh, PANEL, 10);
      for (let i = 0; i < 6; i++) {
        const t = y + 20 + i * ((lh - 24) / 6);
        box(c, x + 14, t, (rw - 28) * [0.95, 0.78, 0.62, 0.55, 0.4, 0.28][i], 13, i ? "#1c7e5e" : GOLD, 4);
      }
    }
  }
};

/** Name an idea, get a sketch: a screen of code that settles into the product. The page places the form and the screen. */
export function useIdeaBuilder() {
  const { mvp } = useProgramTexts();
  const [name, setName] = useState("");
  const [kind, setKind] = useState(0);
  const touched = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const started = useRef(0);
  const redraw = useRef<() => void>(() => undefined);
  const shownName = name.trim() || mvp.namePlaceholder;
  const current = useRef({ kind, name: shownName, ui: mvp.ui });
  current.current = { kind, name: shownName, ui: mvp.ui };
  const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const canvas = canvasRef.current;
    const holder = boxRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !holder || !ctx) return;
    const picture = document.createElement("canvas");
    const pen = picture.getContext("2d");
    if (!pen) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let frame = 0;
    let w = 0;
    let h = 0;
    const draw = (now: number) => {
      frame = 0;
      if (!w) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(picture, 0, 0);
      const age = still() ? COMPILE_MS : now - started.current;
      if (age >= COMPILE_MS) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `700 ${CELL - 2}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cols = Math.ceil(w / CELL);
      const rows = Math.ceil(h / CELL);
      const beat = Math.floor(now / 70);
      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols;
        const y = Math.floor(i / cols);
        const chance = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const settles = ((y / rows) * 0.62 + chance * 0.38) * COMPILE_MS;
        if (age > settles) continue;
        ctx.fillStyle = GROUND;
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        const near = settles - age < 130;
        ctx.fillStyle = near ? "#d9fff0" : chance > 0.93 ? GOLD : EMERALD;
        ctx.globalAlpha = near ? 1 : 0.18 + 0.55 * (((i * 31 + beat * 17) % 97) / 97);
        ctx.fillText(GLYPHS[(i * 13 + beat * (1 + (i % 3))) % GLYPHS.length], (x + 0.5) * CELL, (y + 0.5) * CELL);
        ctx.globalAlpha = 1;
      }
      frame = requestAnimationFrame(draw);
    };
    const paint = () => {
      if (!w) return;
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { kind: k, name: n, ui } = current.current;
      sketch(pen, w, h, k, n, ui);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redraw.current = paint;
    started.current = performance.now();
    const seen = new ResizeObserver(() => {
      w = holder.clientWidth;
      h = holder.clientHeight;
      canvas.width = picture.width = Math.round(w * dpr);
      canvas.height = picture.height = Math.round(h * dpr);
      paint();
    });
    seen.observe(holder);
    let alive = true;
    document.fonts?.load("600 15px Sora").then(() => alive && paint()).catch(() => undefined);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, []);

  useEffect(() => redraw.current(), [shownName, mvp]);
  useEffect(() => {
    started.current = performance.now();
    redraw.current();
  }, [kind]);

  // Until the visitor takes over, it shows each kind once.
  useEffect(() => {
    if (still()) return;
    let shown = 0;
    const timer = window.setInterval(() => {
      if (touched.current || ++shown > 4) return window.clearInterval(timer);
      if (!document.hidden) setKind(shown % 4);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  const id = useId();
  return {
    form: (
      <div className="mt-8 max-w-xl">
        <label htmlFor={id} className="mb-2 block font-semibold">{mvp.name}</label>
        <input
          id={id}
          className="mvp-input"
          value={name}
          maxLength={24}
          autoComplete="organization"
          placeholder={mvp.namePlaceholder}
          onFocus={() => (touched.current = true)}
          onChange={(e) => setName(e.target.value)}
        />
        <p id={`${id}k`} className="mb-2 mt-5 font-semibold">{mvp.kind}</p>
        <div role="group" aria-labelledby={`${id}k`} className="flex flex-wrap gap-2">
          {mvp.kinds.map((label, i) => (
            <button
              key={label}
              type="button"
              className="mvp-kind"
              aria-pressed={kind === i}
              onClick={() => {
                touched.current = true;
                setKind(i);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    ),
    screen: (
      <figure>
        <div className="mvp-part p-2 sm:p-3">
          <div ref={boxRef} className="relative aspect-[5/6] w-full sm:aspect-[5/4]">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={fill(mvp.preview, { kind: mvp.kinds[kind], name: shownName })}
              className="absolute inset-0 h-full w-full"
            />
          </div>
        </div>
        <figcaption className="mt-6 text-sm text-muted-foreground">{mvp.previewNote}</figcaption>
      </figure>
    ),
  };
}

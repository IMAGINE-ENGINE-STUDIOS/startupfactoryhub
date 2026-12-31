import { useEffect, useRef } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*#%&$";
const TONES = ["#0b5f45", "#0f8a63", "#10b981", "#5eead4", "#d5fff2"];
/** The name starts in neon purple and turns emerald. */
const VIOLET = ["#4b1f73", "#7a35b8", "#a84df0", "#c98bff", "#f0e0ff"];
const GOLD = "#ffae4d";
const FRAME_MS = 66;

/**
 * The company's name written in falling code, edge to edge. A plain 2D canvas,
 * so it also shows in browsers where 3D fails. It draws only while on screen,
 * and stands still for people who ask for less motion.
 */
export default function CodeWordmark({ lines, narrowLines, className = "" }: { lines: string[]; narrowLines: string[]; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!box || !canvas || !ctx) return;

    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let cells: { x: number; y: number; col: number; glyph: number; seed: number }[] = [];
    let atlas: HTMLCanvasElement | null = null;
    let cell = 6;
    let ratio = 1;
    let visible = false;
    let frame = 0;
    let last = 0;
    let width = 0;
    let gone = false;
    const pointer = { x: -999, y: -999 };

    const layout = () => {
      width = box.clientWidth;
      if (!width) return;
      const text = width < 700 ? narrowLines : lines;
      cell = width < 700 ? 4 : Math.max(5, Math.round(width / 300));
      ratio = Math.min(2, window.devicePixelRatio || 1);

      // Write the name small, one pixel for each character of code.
      const cols = Math.floor(width / cell);
      const sheet = document.createElement("canvas");
      const pen = sheet.getContext("2d", { willReadFrequently: true });
      if (!pen) return;
      const font = (size: number) => `800 ${size}px Sora, Manrope, sans-serif`;
      pen.font = font(100);
      const widest = Math.max(...text.map((line) => pen.measureText(line).width));
      const size = (cols * 0.97 * 100) / widest;
      const lineHeight = Math.ceil(size * 0.86);
      const rows = lineHeight * text.length + 2;
      sheet.width = cols;
      sheet.height = rows;
      pen.font = font(size);
      pen.textBaseline = "alphabetic";
      text.forEach((line, i) => pen.fillText(line, cols * 0.004, i * lineHeight + size * 0.76));
      const ink = pen.getImageData(0, 0, cols, rows).data;
      cells = [];
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          if (ink[(y * cols + x) * 4 + 3] > 110)
            cells.push({ x: x * cell, y: y * cell, col: x, glyph: Math.floor(Math.random() * GLYPHS.length), seed: Math.random() });

      const height = rows * cell;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.height = `${height}px`;

      // Each character in each color, drawn once and then stamped.
      const px = Math.ceil(cell * 1.35 * ratio);
      atlas = document.createElement("canvas");
      atlas.width = px * GLYPHS.length;
      atlas.height = px * (TONES.length * 2 + 1);
      const stamp = atlas.getContext("2d");
      if (!stamp) return;
      stamp.font = `700 ${px * 0.95}px ui-monospace, Menlo, Consolas, monospace`;
      stamp.textAlign = "center";
      stamp.textBaseline = "middle";
      [...TONES, ...VIOLET, GOLD].forEach((color, row) => {
        stamp.fillStyle = color;
        [...GLYPHS].forEach((glyph, i) => stamp.fillText(glyph, (i + 0.5) * px, (row + 0.55) * px));
      });
      draw(still ? 0 : performance.now());
    };

    const draw = (now: number) => {
      if (!atlas) return;
      const px = atlas.width / GLYPHS.length;
      const t = now / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // A faint solid letter under the characters keeps the name readable.
      ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
      for (const c of cells) ctx.fillRect(c.x * ratio, c.y * ratio, cell * ratio, cell * ratio);
      for (const c of cells) {
        if (!still && Math.random() < 0.02) c.glyph = Math.floor(Math.random() * GLYPHS.length);
        // Every column has its own drop of light running down it.
        const pace = 0.12 + ((c.col * 7919) % 97) / 97 / 5;
        const fall = (t * pace + ((c.col * 104729) % 131) / 131 - c.y / 900) % 1;
        const behind = fall < 0 ? fall + 1 : fall;
        const light = still ? 0.5 + c.seed * 0.3 : Math.max(0.36 + c.seed * 0.32, 1 - behind * 5);
        const near = Math.hypot(c.x - pointer.x, c.y - pointer.y) < 46 + c.seed * 26;
        const step = Math.min(TONES.length - 1, Math.floor(light * TONES.length));
        const violet = c.seed > (c.x / width) * 1.9 - 0.25;
        const tone = near ? TONES.length * 2 : violet ? step + TONES.length : step;
        ctx.drawImage(atlas, c.glyph * px, tone * px, px, px, c.x * ratio, c.y * ratio, px, px);
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      draw(now);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (visible && !still && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    const resize = new ResizeObserver(() => box.clientWidth !== width && layout());
    const onMove = (event: PointerEvent) => {
      const at = canvas.getBoundingClientRect();
      pointer.x = event.clientX - at.left;
      pointer.y = event.clientY - at.top;
    };
    const onLeave = () => (pointer.x = pointer.y = -999);

    layout();
    document.fonts?.load("800 40px Sora").then(() => !gone && layout(), () => undefined);
    watch.observe(canvas);
    resize.observe(box);
    document.addEventListener("visibilitychange", run);
    if (!still) {
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerleave", onLeave);
    }
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", run);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [lines, narrowLines]);

  return (
    <div ref={boxRef} aria-hidden="true" dir="ltr" className={className}>
      <canvas ref={canvasRef} className="block w-full" />
    </div>
  );
}

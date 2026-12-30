import { useEffect, useMemo, useRef, useState } from "react";
import { isLand } from "@/components/about/codeShapes";
import { cn } from "@/lib/utils";

export interface PlaceOnMap {
  place: string;
  label: string;
  n: number;
  /** Where the country's resources are, as [latitude, longitude]. */
  at: [number, number][];
}

interface View { lon: number; lat: number; span: number }
const WORLD: View = { lon: 8, lat: 16, span: 340 };
const GREEN = "16, 185, 129";
const LIGHT = "167, 243, 208";

const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The world as a wall of code cells, drawn on a plain 2D canvas so it works in
 * browsers without WebGL. Lit cells are where resources are; each country's
 * column is its count. Choosing a country moves the view to it.
 */
export default function WorldMatrix({
  places, selected, onSelect, label, describe, className,
}: {
  places: PlaceOnMap[];
  selected: string | null;
  onSelect: (place: string | null) => void;
  label: string;
  describe: (p: PlaceOnMap) => string;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ place: string; x: number; y: number } | null>(null);
  const data = useMemo(() => {
    const top = Math.max(1, ...places.map((p) => p.n));
    return places.map((p) => ({
      ...p,
      lat: middle(p.at.map((a) => a[0])),
      lon: middle(p.at.map((a) => a[1])),
      height: 0.05 + 0.26 * Math.sqrt(p.n / top),
    }));
  }, [places]);

  // The drawing loop reads the newest props from here.
  const live = useRef({ data, selected, hover: null as string | null });
  live.current = { data, selected, hover: hover?.place ?? null };
  const view = useRef<View>({ ...WORLD });
  const grow = useRef(new Map<string, number>());
  const wake = useRef<() => void>(() => {});
  const spots = useRef<{ place: string; x: number; y: number; h: number }[]>([]);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let visible = true;
    let last = 0;
    let w = 0;
    let h = 0;

    const target = (): View => {
      const p = live.current.data.find((d) => d.place === live.current.selected);
      if (!p) return WORLD;
      const lats = p.at.map((a) => a[0]);
      const lons = p.at.map((a) => a[1]);
      const [s, n, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
      const span = Math.max(70, (east - west) * 1.4, ((n - s) * 1.6 * w) / Math.max(1, h));
      return span > 220 ? { ...WORLD, lon: p.lon } : { lon: (west + east) / 2, lat: (s + n) / 2, span };
    };

    const draw = (now: number) => {
      frame = 0;
      if (!w || !h) return;
      const quiet = still();
      const dt = last ? Math.min(100, now - last) : 16;
      last = now;
      const ease = quiet ? 1 : 1 - Math.exp(-dt / 140);
      const to = target();
      const v = view.current;
      v.lon += (to.lon - v.lon) * ease;
      v.lat += (to.lat - v.lat) * ease;
      v.span += (to.span - v.span) * ease;
      let moving = Math.abs(to.span - v.span) > 0.2 || Math.abs(to.lon - v.lon) > 0.1 || Math.abs(to.lat - v.lat) > 0.1;

      const scale = Math.max(w / v.span, v.span >= WORLD.span - 1 ? 0 : h / 134);
      const X = (lon: number) => w / 2 + (lon - v.lon) * scale;
      const Y = (lat: number) => h / 2 - (lat - v.lat) * scale;
      const cell = 2 * scale;
      const parts = Math.max(1, Math.round(cell / 7));
      const step = 2 / parts;
      const size = Math.max(1, step * scale * 0.62);
      ctx.clearRect(0, 0, w, h);

      // A scan line crosses the map and lights the cells it passes.
      const scan = quiet ? -999 : ((now / 45) % (v.span + 60)) + v.lon - v.span / 2 - 30;
      const lonFrom = Math.floor((v.lon - w / 2 / scale) / step) * step;
      const latFrom = Math.min(82, Math.ceil((v.lat + h / 2 / scale) / step) * step);
      const latTo = Math.max(-56, v.lat - h / 2 / scale);
      for (let lon = lonFrom; X(lon) < w + cell; lon += step) {
        const c = lon + step / 2;
        if (c < -180 || c > 180) continue;
        const near = scan - c;
        const lit = near > 0 && near < 26 ? 0.34 * (1 - near / 26) : 0;
        ctx.fillStyle = `rgba(${GREEN}, ${0.2 + lit})`;
        for (let lat = latFrom; lat > latTo; lat -= step) {
          if (isLand(lat - step / 2, c)) ctx.fillRect(X(c) - size / 2, Y(lat - step / 2) - size / 2, size, size);
        }
      }

      const { data: all, selected: chosen, hover: over } = live.current;
      const dot = Math.max(2, Math.min(5, size * 0.95));
      for (const p of all) {
        const on = !over && !chosen ? true : p.place === over || p.place === chosen;
        ctx.fillStyle = on ? `rgba(${LIGHT}, .95)` : `rgba(${GREEN}, .6)`;
        for (const [lat, lon] of p.at) ctx.fillRect(X(lon) - dot / 2, Y(lat) - dot / 2, dot, dot);
      }

      // Columns of code cells, tallest first so small neighbours stay in front.
      const seg = Math.max(3, Math.min(6, w / 180));
      const wide = Math.max(4, Math.min(8, w / 130));
      const hits: typeof spots.current = [];
      for (const p of [...all].sort((a, b) => b.height - a.height)) {
        const was = grow.current.get(p.place) ?? 0;
        const now2 = was + (p.height - was) * ease;
        grow.current.set(p.place, now2);
        if (Math.abs(p.height - now2) > 0.002) moving = true;
        const x = X(p.lon);
        const y = Y(p.lat);
        const tall = now2 * h;
        const strong = p.place === over || p.place === chosen;
        const dim = (over || chosen) && !strong;
        const n = Math.max(1, Math.round(tall / seg));
        for (let i = 0; i < n; i++) {
          const a = (dim ? 0.25 : 1) * (0.35 + 0.65 * (i / n));
          ctx.fillStyle = i === n - 1 ? `rgba(${LIGHT}, ${dim ? 0.35 : 1})` : `rgba(${GREEN}, ${a})`;
          ctx.fillRect(x - wide / 2, y - (i + 1) * seg, wide, seg - 1);
        }
        hits.push({ place: p.place, x, y, h: tall });
      }
      for (const key of grow.current.keys()) if (!all.some((p) => p.place === key)) grow.current.delete(key);
      spots.current = hits.reverse();
      if (visible && (moving || !quiet)) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const fit = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.width;
      h = box.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake.current();
    });
    fit.observe(el);
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = 0;
      wake.current();
    });
    seen.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      seen.disconnect();
      wake.current = () => {};
    };
  }, []);

  useEffect(() => wake.current(), [data, selected, hover]);

  const find = (e: React.PointerEvent | React.MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    let best: { place: string; x: number; y: number } | null = null;
    let least = 18;
    for (const s of spots.current) {
      const dy = y > s.y ? y - s.y : y < s.y - s.h ? s.y - s.h - y : 0;
      const d = Math.hypot(x - s.x, dy);
      if (d < least) {
        least = d;
        best = { place: s.place, x: s.x, y: Math.max(0, s.y - s.h) };
      }
    }
    return best;
  };
  const shown = hover && data.find((d) => d.place === hover.place);

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className={cn("block h-full w-full", hover && "cursor-pointer")}
        onPointerMove={(e) => {
          const next = find(e);
          setHover((now) => (now?.place === next?.place ? now : next));
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const hit = find(e);
          if (hit) onSelect(hit.place === selected ? null : hit.place);
        }}
      />
      {hover && shown && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
          style={{ left: `clamp(5rem, ${hover.x}px, calc(100% - 5rem))`, top: Math.max(0, hover.y - 38) }}
        >
          {describe(shown)}
        </div>
      )}
    </div>
  );
}

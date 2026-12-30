import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { isLand } from "@/components/about/codeShapes";
import { cn } from "@/lib/utils";
import { isLandFine } from "./landFine";

export interface PointOnMap { id: string; title: string; lat: number; lon: number }
export interface PlaceOnMap {
  place: string;
  label: string;
  n: number;
  points: PointOnMap[];
}
export interface MapWords {
  label: string;
  /** "Spain: 32 resources" */
  inPlace: (label: string, n: number) => string;
  /** "84 resources in 6 countries" */
  mixed: (n: number, countries: number) => string;
  zoomIn: string;
  zoomOut: string;
  reset: string;
  close: string;
}

interface View { lon: number; lat: number; span: number }
interface Dot extends PointOnMap { place: string; label: string }
interface Group {
  lat: number; lon: number; n: number; dots: Dot[]; places: Set<string>;
  south: number; north: number; west: number; east: number;
}
interface Spot { group: Group; x: number; y: number; r: number }

const HOME = { lon: 14, lat: 12 };
const WORLD_SPAN = 312;
const MIN_SPAN = 9;
const BUCKET = 58; // pixels a group of resources covers
const GREEN = "16, 185, 129";
const LIGHT = "167, 243, 208";
const INK = "#03130d";

const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function radius(n: number) { return n === 1 ? 4 : Math.min(30, 6 + 3.1 * Math.log2(n)); }

function gather(dots: Dot[], size: number): Group[] {
  const cells = new Map<string, Group>();
  for (const d of dots) {
    const key = `${Math.floor(d.lon / size)} ${Math.floor(d.lat / size)}`;
    const g = cells.get(key);
    if (!g) {
      cells.set(key, { lat: d.lat, lon: d.lon, n: 1, dots: [d], places: new Set([d.place]), south: d.lat, north: d.lat, west: d.lon, east: d.lon });
      continue;
    }
    g.lat = (g.lat * g.n + d.lat) / (g.n + 1);
    g.lon = (g.lon * g.n + d.lon) / (g.n + 1);
    g.n++;
    g.dots.push(d);
    g.places.add(d.place);
    g.south = Math.min(g.south, d.lat);
    g.north = Math.max(g.north, d.lat);
    g.west = Math.min(g.west, d.lon);
    g.east = Math.max(g.east, d.lon);
  }
  // Two circles that would overlap become one, largest first.
  const list = [...cells.values()].sort((a, b) => b.n - a.n);
  const kept: Group[] = [];
  for (const g of list) {
    const into = kept.find((k) => Math.hypot(k.lon - g.lon, k.lat - g.lat) < ((radius(k.n) + radius(g.n)) * 0.92 * size) / BUCKET);
    if (!into) {
      kept.push(g);
      continue;
    }
    into.lat = (into.lat * into.n + g.lat * g.n) / (into.n + g.n);
    into.lon = (into.lon * into.n + g.lon * g.n) / (into.n + g.n);
    into.n += g.n;
    into.dots.push(...g.dots);
    g.places.forEach((p) => into.places.add(p));
    into.south = Math.min(into.south, g.south);
    into.north = Math.max(into.north, g.north);
    into.west = Math.min(into.west, g.west);
    into.east = Math.max(into.east, g.east);
  }
  return kept.sort((a, b) => b.n - a.n);
}

/**
 * The world as a wall of code cells, drawn on a plain 2D canvas so it works in
 * browsers without WebGL. Resources that are close together are one circle with
 * their count; moving closer splits it, down to single resources that open.
 */
export default function WorldMatrix({
  places, selected, onSelect, onOpen, words, clearLeft = 0, className,
}: {
  places: PlaceOnMap[];
  selected: string | null;
  onSelect: (place: string | null) => void;
  onOpen: (id: string) => void;
  words: MapWords;
  /** Pixels on the left that something else covers. */
  clearLeft?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ key: Group; x: number; y: number; text: string } | null>(null);
  const [pin, setPin] = useState<{ x: number; y: number; group: Group } | null>(null);
  const [moved, setMoved] = useState(false);
  const dots = useMemo(
    () => places.flatMap((p) => p.points.map((x) => ({ ...x, place: p.place, label: p.label }))),
    [places],
  );

  // The drawing loop reads the newest props from here.
  const live = useRef({ dots, selected, hover: null as Group | null, clearLeft });
  live.current = { dots, selected, hover: hover?.key ?? pin?.group ?? null, clearLeft };
  const view = useRef<View | null>(null);
  const user = useRef<View | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const wake = useRef<() => void>(() => {});
  const spots = useRef<Spot[]>([]);
  const groups = useRef<{ dots: Dot[]; step: number; list: Group[] }>({ dots: [], step: 0, list: [] });

  const room = () => Math.max(120, size.current.w - live.current.clearLeft);
  const home = (): View => ({ ...HOME, span: Math.max(WORLD_SPAN, (146 * room()) / Math.max(1, size.current.h)) });
  const fit = (south: number, north: number, west: number, east: number, least: number): View => {
    const span = Math.max(least, (east - west) * 1.5, ((north - south) * 1.7 * room()) / Math.max(1, size.current.h));
    const all = home();
    return span > 220 ? { ...all, lon: all.lon } : { lon: (west + east) / 2, lat: (south + north) / 2, span };
  };
  const target = (): View => {
    if (user.current) return user.current;
    const mine = live.current.dots.filter((d) => d.place === live.current.selected);
    if (!mine.length) return home();
    const lats = mine.map((d) => d.lat).sort((a, b) => a - b);
    const lons = mine.map((d) => d.lon).sort((a, b) => a - b);
    // Without the farthest few, so one island does not shrink the country.
    const cut = Math.floor(mine.length * 0.04);
    return fit(lats[cut], lats[lats.length - 1 - cut], lons[cut], lons[lons.length - 1 - cut], 13);
  };
  const go = (to: View | null) => {
    const all = home();
    user.current = to && {
      span: Math.min(all.span, Math.max(MIN_SPAN, to.span)),
      lat: Math.max(-55, Math.min(78, to.lat)),
      lon: Math.max(-175, Math.min(185, to.lon)),
    };
    if (user.current && user.current.span >= all.span - 0.5) user.current = null;
    setMoved(!!user.current);
    setPin(null);
    setHover(null);
    wake.current();
  };
  const zoom = (by: number, at?: { x: number; y: number }) => {
    const v = view.current ?? home();
    const from = user.current ?? target();
    const span = Math.min(home().span, Math.max(MIN_SPAN, from.span * by));
    if (!at) return go({ ...from, span });
    // Keep the place under the pointer where it is.
    const { w, h } = size.current;
    const cx = live.current.clearLeft + room() / 2;
    const lon = v.lon + ((at.x - cx) * v.span) / room();
    const lat = v.lat - ((at.y - h / 2) * v.span) / room();
    go({ span, lon: lon - ((at.x - cx) * span) / room(), lat: lat + ((at.y - h / 2) * span) / room() });
    void w;
  };

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let visible = true;
    let last = 0;
    const font = getComputedStyle(el).fontFamily;

    const draw = (now: number) => {
      frame = 0;
      const { w, h } = size.current;
      if (!w || !h) return;
      const quiet = still();
      const dt = last ? Math.min(100, now - last) : 16;
      last = now;
      const ease = quiet ? 1 : 1 - Math.exp(-dt / 150);
      const to = target();
      const v = (view.current ??= { ...to });
      v.lon += (to.lon - v.lon) * ease;
      v.lat += (to.lat - v.lat) * ease;
      v.span += (to.span - v.span) * ease;
      const moving = Math.abs(to.span - v.span) > 0.02 * to.span || Math.abs(to.lon - v.lon) > 0.002 * to.span || Math.abs(to.lat - v.lat) > 0.002 * to.span;

      const clear = live.current.clearLeft;
      const wide = Math.max(120, w - clear);
      const scale = wide / v.span;
      const cx = clear + wide / 2;
      const X = (lon: number) => cx + (lon - v.lon) * scale;
      const Y = (lat: number) => h / 2 - (lat - v.lat) * scale;
      const cell = 2 * scale;
      // Cells never get finer than the land data, which is to half a degree.
      const step = cell < 11 ? 2 : cell < 22 ? 1 : 0.5;
      const land = step < 2 ? isLandFine : isLand;
      const sub = Math.max(1, Math.round((step * scale) / 8));
      const side = Math.max(1, ((step * scale) / sub) * 0.6);
      ctx.clearRect(0, 0, w, h);

      // A scan line crosses the map and lights the cells it passes.
      const scan = quiet ? -999 : ((now / 45) % (v.span * 1.3 + 60)) + v.lon - v.span * 0.65 - 30;
      const glow = Math.max(6, v.span / 13);
      const lonFrom = Math.max(-180, Math.floor((v.lon - cx / scale) / step) * step);
      const latFrom = Math.min(82, Math.ceil((v.lat + h / 2 / scale) / step) * step);
      const latTo = Math.max(-56, v.lat - h / 2 / scale);
      for (let lon = lonFrom; lon < 180 && X(lon) < w + cell; lon += step) {
        const c = lon + step / 2;
        const near = scan - c;
        const lit = near > 0 && near < glow ? 0.3 * (1 - near / glow) : 0;
        ctx.fillStyle = `rgba(${GREEN}, ${0.17 + lit})`;
        for (let lat = latFrom; lat > latTo; lat -= step) {
          if (!land(lat - step / 2, c)) continue;
          // Close up, a cell of land is drawn as several code cells.
          const px = (step * scale) / sub;
          const x0 = X(lon) + (px - side) / 2;
          const y0 = Y(lat) + (px - side) / 2;
          for (let i = 0; i < sub; i++) for (let j = 0; j < sub; j++) ctx.fillRect(x0 + i * px, y0 + j * px, side, side);
        }
      }

      // Groups change only at steps of closeness, so they hold still while moving.
      const level = Math.round(Math.log2(360 / to.span) * 2) / 2;
      const bucket = (BUCKET * 360) / 2 ** level / wide;
      const cache = groups.current;
      if (cache.dots !== live.current.dots || cache.step !== bucket) {
        groups.current = { dots: live.current.dots, step: bucket, list: gather(live.current.dots, bucket) };
      }
      const { selected: chosen, hover: over } = live.current;
      const beat = quiet ? 0.5 : (Math.sin(now / 520) + 1) / 2;
      const hits: Spot[] = [];
      const named = new Set<string>();
      const names: [string, number, number][] = [];
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const g of groups.current.list) {
        const x = X(g.lon);
        const y = Y(g.lat);
        const r = radius(g.n);
        if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
        const strong = g === over;
        const dim = chosen ? !g.places.has(chosen) : false;
        const a = dim ? 0.35 : 1;
        ctx.beginPath();
        ctx.arc(x, y, r + 3 + beat * 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${GREEN}, ${(strong ? 0.34 : 0.16) * a})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = g.n === 1 || strong ? `rgba(${LIGHT}, ${a})` : `rgba(${GREEN}, ${0.92 * a})`;
        ctx.fill();
        if (g.n > 1) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = `rgba(${LIGHT}, ${0.9 * a})`;
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.font = `700 ${r < 12 ? 10 : 12}px ${font}`;
          ctx.fillText(String(g.n), x, y + 0.5);
          const only = g.places.size === 1 ? g.dots[0] : null;
          if (only && r >= 15 && !dim && only.place !== chosen && !named.has(only.place)) {
            named.add(only.place);
            names.push([only.label, x, y + r + 12]);
          }
        }
        hits.push({ group: g, x, y, r });
      }
      // Names go on last, over the circles.
      ctx.font = `500 11px ${font}`;
      ctx.fillStyle = `rgba(${LIGHT}, .95)`;
      for (const [text, x, y] of names) ctx.fillText(text, x, y);
      spots.current = hits.reverse();
      if (visible && (moving || !quiet)) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const fitTo = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w: box.width, h: box.height };
      el.width = Math.round(box.width * dpr);
      el.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake.current();
    });
    fitTo.observe(el);
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = 0;
      wake.current();
    });
    seen.observe(el);
    // Pinch on a trackpad, or the wheel with Ctrl. A plain wheel scrolls the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const box = el.getBoundingClientRect();
      zoom(Math.exp(e.deltaY / 240), { x: e.clientX - box.left, y: e.clientY - box.top });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      fitTo.disconnect();
      seen.disconnect();
      el.removeEventListener("wheel", wheel);
      wake.current = () => {};
    };
    // The loop reads everything else through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new country, or a new set of resources, takes the view back.
  useEffect(() => {
    user.current = null;
    setMoved(false);
    setPin(null);
  }, [selected]);
  useEffect(() => wake.current(), [dots, selected, hover, pin, clearLeft]);

  const find = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    let best: Spot | null = null;
    let least = Infinity;
    for (const s of spots.current) {
      const d = Math.hypot(x - s.x, y - s.y) - Math.max(s.r, 12);
      if (d < 6 && d < least) {
        least = d;
        best = s;
      }
    }
    return best;
  };
  const say = (g: Group) =>
    g.n === 1 ? g.dots[0].title : g.places.size === 1 ? words.inPlace(g.dots[0].label, g.n) : words.mixed(g.n, g.places.size);

  const drag = useRef<{ x: number; y: number; from: View; far: boolean } | null>(null);
  const pick = (s: Spot) => {
    const g = s.group;
    setHover(null);
    if (g.n === 1) return onOpen(g.dots[0].id);
    const only = g.places.size === 1 ? g.dots[0].place : null;
    if (only && only !== selected && !user.current) return onSelect(only);
    const now = view.current ?? home();
    const apart = Math.max(g.east - g.west, g.north - g.south);
    // Too close together to pull apart, or few enough to read: list them.
    if (g.n <= 6 || apart < now.span / 60 || now.span <= MIN_SPAN * 1.05) return setPin({ x: s.x, y: s.y, group: g });
    go(fit(g.south, g.north, g.west, g.east, Math.min(now.span / 2.2, Math.max(MIN_SPAN, apart * 3))));
  };

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={words.label}
        className={cn("block h-full w-full touch-pan-y select-none", hover ? "cursor-pointer" : "cursor-grab active:cursor-grabbing")}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY, from: { ...(view.current ?? home()) }, far: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) {
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!d.far && Math.hypot(dx, dy) < 5) return;
            d.far = true;
            const per = d.from.span / room();
            go({ span: d.from.span, lon: d.from.lon - dx * per, lat: d.from.lat + dy * per });
            if (user.current) view.current = { ...user.current };
            return;
          }
          const s = find(e);
          setHover((was) => (was?.key === s?.group ? was : s && { key: s.group, x: s.x, y: s.y - s.r, text: say(s.group) }));
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d?.far) return;
          const s = find(e);
          if (s) pick(s);
          else setPin(null);
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={() => setHover(null)}
        onDoubleClick={(e) => {
          if (find(e)) return;
          const box = e.currentTarget.getBoundingClientRect();
          zoom(0.5, { x: e.clientX - box.left, y: e.clientY - box.top });
        }}
      />
      {hover && !pin && (
        <div
          className="pointer-events-none absolute z-10 max-w-[16rem] -translate-x-1/2 -translate-y-full truncate rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
          style={{ left: `clamp(5rem, ${hover.x}px, calc(100% - 5rem))`, top: Math.max(34, hover.y - 10) }}
        >
          {hover.text}
        </div>
      )}
      {pin && (
        <div
          className="absolute z-20 w-64 -translate-x-1/2 rounded-lg border border-border bg-popover text-sm text-popover-foreground"
          style={{ left: `clamp(8.5rem, ${pin.x}px, calc(100% - 8.5rem))`, top: Math.min(pin.y + 14, Math.max(8, size.current.h - 230)) }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 text-xs text-muted-foreground">
            <span className="truncate">{say(pin.group)}</span>
            <button type="button" onClick={() => setPin(null)} aria-label={words.close} className="-me-1 rounded px-1.5 py-0.5 text-base leading-none hover:text-foreground">×</button>
          </div>
          <ul className="max-h-44 overflow-y-auto py-1">
            {pin.group.dots.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => onOpen(d.id)} className="block w-full truncate px-3 py-1.5 text-start hover:bg-primary/15">
                  {d.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="absolute bottom-3 end-3 z-10 flex flex-col overflow-hidden rounded-lg border border-border bg-background/90">
        <button type="button" onClick={() => zoom(0.5)} aria-label={words.zoomIn} title={words.zoomIn} className="grid h-9 w-9 place-items-center hover:bg-primary/15"><Plus className="h-4 w-4" /></button>
        <button type="button" onClick={() => zoom(2)} aria-label={words.zoomOut} title={words.zoomOut} className="grid h-9 w-9 place-items-center border-t border-border hover:bg-primary/15"><Minus className="h-4 w-4" /></button>
        {(moved || selected) && (
          <button type="button" onClick={() => (selected ? onSelect(null) : go(null))} aria-label={words.reset} title={words.reset} className="grid h-9 w-9 place-items-center border-t border-border hover:bg-primary/15"><RotateCcw className="h-4 w-4" /></button>
        )}
      </div>
    </div>
  );
}

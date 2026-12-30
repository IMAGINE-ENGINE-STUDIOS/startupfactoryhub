import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Kind, Link, NetPerson } from "./useNet";

const GLYPHS = "01<>/{}[]=+*#";
const KINDS: Kind[] = ["startup", "mentor", "member", "investor", "accelerator"];

/** A steady number from 0 to 1 for a member, so the map looks the same on every visit. */
function seed(id: string, salt: number) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  return ((Math.imul(h, 2246822507) ^ (h >>> 13)) >>> 0) / 4294967296;
}

interface Node { person: NetPerson; link?: Link; x: number; y: number; tier: 0 | 1 | 2; glyph: number }

/**
 * The community around the member: each kind of member has its own sector, and
 * the closer a point is, the closer the tie. It repeats the list below it, so
 * it is hidden from screen readers, except for the sector buttons.
 */
export default function NetMap({ people, link, kind, onKind, kindLabel, selected, onSelect, youLabel, nameOf }: {
  people: NetPerson[];
  link: Map<string, Link>;
  kind: Kind | "all";
  onKind: (k: Kind | "all") => void;
  kindLabel: (k: Kind) => string;
  selected: string | null;
  onSelect: (id: string | null) => void;
  youLabel: string;
  nameOf: (p: NetPerson) => string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState<Node | null>(null);

  const { nodes, sectors } = useMemo(() => {
    const count = new Map<Kind, number>();
    for (const p of people) count.set(p.kind, (count.get(p.kind) ?? 0) + 1);
    const shown = KINDS.filter((k) => count.get(k));
    // Room by the square root: 272 startups must not leave a sliver for 17 accelerators.
    const total = shown.reduce((s, k) => s + Math.sqrt(count.get(k)!), 0) || 1;
    const sectors = new Map<Kind, { from: number; to: number }>();
    let at = -Math.PI * 0.82;
    for (const k of shown) {
      const size = (Math.sqrt(count.get(k)!) / total) * Math.PI * 2;
      sectors.set(k, { from: at, to: at + size });
      at += size;
    }
    const nodes: Node[] = people.map((person) => {
      const { from, to } = sectors.get(person.kind)!;
      const l = link.get(person.user_id);
      const tier = l === "connected" ? 0 : person.reasons.length || l ? 1 : 2;
      const pad = (to - from) * 0.07;
      const angle = from + pad + seed(person.user_id, 1) * (to - from - pad * 2);
      const r = tier === 0 ? 0.26 + seed(person.user_id, 2) * 0.16 : tier === 1 ? 0.48 + seed(person.user_id, 2) * 0.14 : 0.68 + seed(person.user_id, 2) * 0.32;
      return { person, link: l, x: Math.cos(angle) * r, y: Math.sin(angle) * r, tier, glyph: Math.floor(seed(person.user_id, 3) * GLYPHS.length) };
    });
    return { nodes, sectors };
  }, [people, link]);

  const live = useRef({ nodes, kind, selected, over });
  live.current = { nodes, kind, selected, over };
  const redraw = useRef<() => void>(() => {});
  useEffect(() => { redraw.current(); }, [nodes, kind, selected, over]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, frame = 0, visible = true, last = 0;
    const color = (name: string, a = 1) => `hsl(${getComputedStyle(document.documentElement).getPropertyValue(name).trim()} / ${a})`;
    let ink = { bright: "", mid: "", dim: "", text: "", line: "" };
    const dye = () => {
      ink = { bright: color("--accent"), mid: color("--primary"), dim: color("--muted-foreground", 0.55), text: color("--foreground"), line: color("--border") };
    };

    const draw = (now: number) => {
      const { nodes, kind, selected, over } = live.current;
      const cx = w / 2, cy = h / 2, rx = w / 2 - 18, ry = h / 2 - 16;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = ink.line;
      ctx.lineWidth = 1;
      for (const r of [0.45, 0.65]) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * r, ry * r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const beat = Math.floor(now / 140);
      nodes.forEach((n, i) => {
        const x = cx + n.x * rx, y = cy + n.y * ry;
        const off = kind !== "all" && n.person.kind !== kind;
        ctx.globalAlpha = off ? 0.16 : 1;
        if (n.tier === 0) {
          ctx.strokeStyle = ink.mid;
          ctx.globalAlpha = off ? 0.08 : 0.45;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.globalAlpha = off ? 0.16 : 1;
          if (!still && !off) {
            const p = (now / 2600 + seed(n.person.user_id, 4)) % 1;
            ctx.fillStyle = ink.text;
            ctx.fillRect(cx + (x - cx) * p - 1, cy + (y - cy) * p - 1, 2, 2);
          }
          ctx.fillStyle = ink.bright;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const near = n.tier === 1;
          ctx.font = `${near ? 700 : 400} ${near ? 14 : 10}px ui-monospace, monospace`;
          ctx.fillStyle = near ? ink.bright : ink.dim;
          const turn = still || (beat + i * 7) % 90 > 3 ? 0 : beat;
          ctx.fillText(GLYPHS[(n.glyph + turn) % GLYPHS.length], x, y);
        }
        if (n.person.user_id === selected || n === over) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = ink.text;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - 9, y - 9, 18, 18);
          ctx.lineWidth = 1;
        }
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink.text;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
    };
    redraw.current = () => { if (w) draw(performance.now()); };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 40) return;
      last = now;
      draw(now);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const size = new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width; h = box.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw.current();
    });
    const sight = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    const theme = new MutationObserver(() => { dye(); redraw.current(); });
    dye();
    size.observe(canvas);
    sight.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect(); sight.disconnect(); theme.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, []);

  const nearest = (e: React.PointerEvent | React.MouseEvent, reach: number) => {
    const box = canvasRef.current!.getBoundingClientRect();
    const px = e.clientX - box.left - box.width / 2, py = e.clientY - box.top - box.height / 2;
    let best: Node | null = null, d = reach * reach;
    for (const n of nodes) {
      if (kind !== "all" && n.person.kind !== kind) continue;
      const dx = n.x * (box.width / 2 - 18) - px, dy = n.y * (box.height / 2 - 16) - py;
      const q = dx * dx + dy * dy;
      if (q < d) { d = q; best = n; }
    }
    return best;
  };

  return (
    <div className="net-map" dir="ltr">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ cursor: over ? "pointer" : "default" }}
        onPointerMove={(e) => { if (e.pointerType === "mouse") setOver(nearest(e, 16)); }}
        onPointerLeave={() => setOver(null)}
        onClick={(e) => onSelect(nearest(e, 24)?.person.user_id ?? null)}
      />
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 mt-3 -translate-x-1/2 text-xs font-semibold">{youLabel}</span>
      {[...sectors].map(([k, s]) => {
        const mid = (s.from + s.to) / 2;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => onKind(kind === k ? "all" : k)}
            className={cn(
              "absolute hidden -translate-x-1/2 -translate-y-1/2 rounded bg-background px-2 py-1 text-xs md:block",
              kind === k ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
            style={{ left: `clamp(3.5rem, ${50 + Math.cos(mid) * 44}%, calc(100% - 3.5rem))`, top: `clamp(1rem, ${50 + Math.sin(mid) * 46}%, calc(100% - 1rem))` }}
          >
            {kindLabel(k)}
          </button>
        );
      })}
      {over && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
          style={{
            left: `clamp(5rem, calc(50% + (50% - 18px) * ${over.x}), calc(100% - 5rem))`,
            top: `calc(50% + (50% - 16px) * ${over.y} + ${over.y > 0 ? -44 : 14}px)`,
          }}
        >
          {nameOf(over.person)}
        </div>
      )}
    </div>
  );
}

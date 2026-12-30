import { useEffect, useState } from "react";
import { ArrowRight, GripVertical, RotateCcw } from "lucide-react";
import CodeModel from "@/components/about/CodeModel";
import type { ShapeName } from "@/components/about/codeShapes";
import { Decode } from "@/components/dash/DashUI";
import MVPReferralCard from "@/components/referral/MVPReferralCard";
import PerksDirectory from "@/components/build/PerksDirectory";
import { TOOLS, type ToolId } from "@/components/build/tools";
import { DASH_TABS } from "@/components/dash/dashNav";
import { useLanguage } from "@/contexts/LanguageContext";
import { tt } from "@/lib/tt";
import { cn } from "@/lib/utils";
import "@/components/build/build.css";

const SHAPES: ShapeName[] = TOOLS.map((tool) => tool.shape);
const DEFAULT_ORDER = TOOLS.map((tool) => tool.id);
const ORDER = "aiHub.toolsOrder.v1";

/** The member's own order of the tools, kept in this browser. */
function useToolOrder() {
  const [order, setOrder] = useState<ToolId[]>(() => {
    try {
      const saved = (JSON.parse(localStorage.getItem(ORDER) ?? "[]") as ToolId[]).filter((id) => DEFAULT_ORDER.includes(id));
      return [...saved, ...DEFAULT_ORDER.filter((id) => !saved.includes(id))];
    } catch {
      return DEFAULT_ORDER;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(ORDER, JSON.stringify(order)); } catch { /* storage unavailable */ }
  }, [order]);
  return {
    order,
    changed: order.some((id, i) => id !== DEFAULT_ORDER[i]),
    reset: () => setOrder(DEFAULT_ORDER),
    move: (id: ToolId, to: number) =>
      setOrder((cur) => {
        if (to < 0 || to >= cur.length) return cur;
        const next = cur.filter((other) => other !== id);
        next.splice(to, 0, id);
        return next;
      }),
  };
}

/** The start page of the Tools section: every tool, then the perks. */
export default function AIFeaturesHub({ onOpen }: { onOpen: (tab: ToolId) => void }) {
  useLanguage();
  const { order, changed, reset, move } = useToolOrder();
  const [lit, setLit] = useState<ToolId>(order[0]);
  const [dragged, setDragged] = useState<ToolId | null>(null);

  const tools = order.map((id) => TOOLS.find((tool) => tool.id === id)!);
  const stage = TOOLS.find((tool) => tool.id === lit)!;

  return (
    <div className="bld-bleed">
      <div className="tl-desk">
        {/* Stage: the tool under the pointer, drawn in code */}
        <div className="tl-stage">
          <CodeModel shapes={SHAPES} active={stage.shape} className="h-60 lg:absolute lg:inset-y-0 lg:end-0 lg:h-full lg:w-[62%]" />
          <div className="relative z-10 flex flex-col items-start px-4 pb-6 lg:min-h-[30rem] lg:justify-end lg:px-8 lg:pb-8">
            <h2 className="bld-h text-3xl leading-tight lg:text-5xl"><Decode text={tt(stage.title)} /></h2>
            <p className="mt-2 max-w-[36ch] text-base text-muted-foreground lg:text-lg">{tt(stage.tagline)}</p>
            <ul className="mt-5 hidden max-w-[42ch] space-y-1.5 text-sm lg:block">
              {stage.capabilities.map((line) => <li key={line}>{tt(line)}</li>)}
            </ul>
            <button type="button" className="bld-btn mt-5 min-h-11 px-5 text-sm" onClick={() => onOpen(stage.id)}>
              {tt("Open {0}", tt(stage.title))} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="tl-list flex flex-col">
          <ul className="flex flex-1 flex-col divide-y divide-border">
            {tools.map((tool, i) => {
              const { icon: Icon } = DASH_TABS[tool.id];
              return (
              <li
                key={tool.id}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDragged(tool.id); }}
                onDragEnd={() => setDragged(null)}
                onDragOver={(e) => { if (dragged) e.preventDefault(); }}
                onDrop={(e) => { e.preventDefault(); if (dragged) move(dragged, i); setDragged(null); }}
                className={cn("group flex flex-1", dragged === tool.id && "opacity-40")}
              >
                <button
                  type="button"
                  aria-current={lit === tool.id}
                  title={tt("Drag to reorder, or press Alt and an arrow key")}
                  onMouseEnter={() => setLit(tool.id)}
                  onFocus={() => setLit(tool.id)}
                  onClick={() => onOpen(tool.id)}
                  onKeyDown={(e) => {
                    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
                    e.preventDefault();
                    move(tool.id, i + (e.key === "ArrowUp" ? -1 : 1));
                  }}
                  className="bld-pick min-h-[4.25rem] px-4 py-3 md:px-6"
                >
                  <Icon className={cn("h-5 w-5 shrink-0", lit === tool.id ? "bld-accent" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-semibold">{tt(tool.title)}</span>
                    <span className="bld-note block">{tt(tool.tagline)}</span>
                  </span>
                  <GripVertical aria-hidden="true" className="hidden h-4 w-4 shrink-0 cursor-grab text-muted-foreground opacity-0 group-hover:opacity-100 lg:block" />
                </button>
              </li>
              );
            })}
          </ul>
          {changed && (
            <button type="button" onClick={reset} className="flex items-center gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground hover:text-foreground md:px-6">
              <RotateCcw className="h-3.5 w-3.5" /> {tt("Back to the original order")}
            </button>
          )}
        </div>
      </div>

      <MVPReferralCard />
      <PerksDirectory />
    </div>
  );
}

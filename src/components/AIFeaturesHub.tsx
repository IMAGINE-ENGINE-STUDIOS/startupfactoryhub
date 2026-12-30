import { useEffect, useState, type ComponentType } from "react";
import { ArrowRight, BookOpen, Box, Clapperboard, GripVertical, Kanban, PenTool, RotateCcw, Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CodeModel from "@/components/about/CodeModel";
import type { ShapeName } from "@/components/about/codeShapes";
import { Decode } from "@/components/dash/DashUI";
import MVPReferralCard from "@/components/referral/MVPReferralCard";
import PerksDirectory from "@/components/build/PerksDirectory";
import { useLanguage } from "@/contexts/LanguageContext";
import { tt } from "@/lib/tt";
import { cn } from "@/lib/utils";
import SFHImageCreator from "./SFHImageCreator";
import Modeler3D from "./Modeler3D";
import CRMBoard from "./CRMBoard";
import LogoMaker from "./LogoMaker";
import VideoMaker from "./VideoMaker";
import BrochureCreator from "./BrochureCreator";
import "@/components/build/build.css";

type ToolId = "image-creator" | "brochure-studio" | "logo-maker" | "video-maker" | "modeler-3d" | "crm";

interface DeskTool {
  id: ToolId;
  title: string;
  tagline: string;
  capabilities: string[];
  /** The line under the title of the tool's own window. */
  about: string;
  icon: ComponentType<{ className?: string }>;
  shape: ShapeName;
  Tool: ComponentType;
  /** The tool is taller than its window and has no scroll of its own. */
  scrolls?: boolean;
}

const TOOLS: DeskTool[] = [
  {
    id: "logo-maker",
    title: "Logo Maker",
    tagline: "A real logo for your startup in minutes.",
    capabilities: ["Four concepts from a short brief", "Styles and palettes for your brand", "Refine in plain language, then download"],
    about: "Describe your business, get four logo concepts, refine the best one and download it.",
    icon: PenTool,
    shape: "orb",
    Tool: LogoMaker,
  },
  {
    id: "video-maker",
    title: "Video Maker",
    tagline: "A promo video for your brand, nine seconds long.",
    capabilities: ["Animated brand reveal, headline and call to action", "Your logo, colors and backdrop image", "Square, landscape or vertical, rendered in your browser"],
    about: "Write a nine-second promo with a brand reveal, a headline and a call to action, and render it here.",
    icon: Clapperboard,
    shape: "rocket",
    Tool: VideoMaker,
  },
  {
    id: "crm",
    title: "CRM Board",
    tagline: "Your deals, contacts and pipeline in one place.",
    capabilities: ["Drag deals from stage to stage", "Contacts and tasks beside each deal", "The value waiting in every stage"],
    about: "Pipeline, deals and contacts.",
    icon: Kanban,
    shape: "growth",
    Tool: CRMBoard,
    scrolls: true,
  },
  {
    id: "image-creator",
    title: "Imaginaly",
    tagline: "Generate and edit images from text.",
    capabilities: ["Describe a picture and get it", "Change a part of an image you have", "Export it ready for your brand"],
    about: "Generate and edit AI images from text prompts.",
    icon: Wand2,
    shape: "quantum",
    Tool: SFHImageCreator,
  },
  {
    id: "brochure-studio",
    title: "Brochure Studio",
    tagline: "Design brochures and decks that sell.",
    capabilities: ["Start from the SFH brochure templates", "Edit text, images and layouts on the page", "Publish it and share the link anywhere"],
    about: "Design your own brochure, publish it and share the link.",
    icon: BookOpen,
    shape: "globe",
    Tool: BrochureCreator,
  },
  {
    id: "modeler-3d",
    title: "3D Modeler",
    tagline: "Turn one photo into a real 3D model.",
    capabilities: ["One photo in, a 3D file (GLB) out", "Made by the open-source TRELLIS 2 engine", "See it in 3D and in AR right here"],
    about: "One photo in, a real 3D model out, made by the open-source TRELLIS 2 engine.",
    icon: Box,
    shape: "spacecraft",
    Tool: Modeler3D,
  },
];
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

export default function AIFeaturesHub() {
  useLanguage();
  const { order, changed, reset, move } = useToolOrder();
  const [lit, setLit] = useState<ToolId>(order[0]);
  const [openId, setOpenId] = useState<ToolId | null>(null);
  const [dragged, setDragged] = useState<ToolId | null>(null);

  const tools = order.map((id) => TOOLS.find((tool) => tool.id === id)!);
  const stage = TOOLS.find((tool) => tool.id === lit)!;
  const open = TOOLS.find((tool) => tool.id === openId);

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
            <button type="button" className="bld-btn mt-5 min-h-11 px-5 text-sm" onClick={() => setOpenId(stage.id)}>
              {tt("Open {0}", tt(stage.title))} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="tl-list flex flex-col">
          <ul className="flex flex-1 flex-col divide-y divide-border">
            {tools.map((tool, i) => (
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
                  onClick={() => { setLit(tool.id); setOpenId(tool.id); }}
                  onKeyDown={(e) => {
                    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
                    e.preventDefault();
                    move(tool.id, i + (e.key === "ArrowUp" ? -1 : 1));
                  }}
                  className="bld-pick min-h-[4.25rem] px-4 py-3 md:px-6"
                >
                  <tool.icon className={cn("h-5 w-5 shrink-0", lit === tool.id ? "bld-accent" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-semibold">{tt(tool.title)}</span>
                    <span className="bld-note block">{tt(tool.tagline)}</span>
                  </span>
                  <GripVertical aria-hidden="true" className="hidden h-4 w-4 shrink-0 cursor-grab text-muted-foreground opacity-0 group-hover:opacity-100 lg:block" />
                </button>
              </li>
            ))}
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

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="tl-window flex h-[100dvh] w-full max-w-none flex-col gap-0 p-0 !transition-none sm:h-[94dvh] sm:max-w-[96vw]">
          {open && (
            <>
              <DialogHeader className="shrink-0 space-y-0.5 border-b border-border px-4 py-3 pe-14 text-start md:px-6">
                <DialogTitle className="bld-h text-lg">{tt(open.title)}</DialogTitle>
                <DialogDescription className="text-xs">{tt(open.about)}</DialogDescription>
              </DialogHeader>
              <div className={cn("min-h-0 flex-1 p-3 md:p-6", open.scrolls ? "overflow-auto" : "overflow-hidden")}>
                <open.Tool />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

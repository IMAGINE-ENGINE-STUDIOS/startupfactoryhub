import { useEffect, useRef, type ComponentType } from "react";
import type { ShapeName } from "@/components/about/codeShapes";
import { DASH_TABS, TOOL_TABS } from "@/components/dash/dashNav";
import { useLanguage } from "@/contexts/LanguageContext";
import { tt } from "@/lib/tt";
import BrochureCreator from "@/components/BrochureCreator";
import CRMBoard from "@/components/CRMBoard";
import LogoMaker from "@/components/LogoMaker";
import Modeler3D from "@/components/Modeler3D";
import SFHImageCreator from "@/components/SFHImageCreator";
import VideoMaker from "@/components/VideoMaker";
import "./build.css";

export type ToolTab = (typeof TOOL_TABS)[number];
export type ToolId = Exclude<ToolTab, "tools">;

export interface DeskTool {
  id: ToolId;
  title: string;
  tagline: string;
  capabilities: string[];
  /** One line above the tool on its own tab. */
  about?: string;
  shape: ShapeName;
  /** What the tab shows. LightPaper brings its own full-height page instead. */
  Tool?: ComponentType;
}

/** The tools in the order of the menu. Their icons and menu names: dashNav.ts. */
export const TOOLS: DeskTool[] = [
  {
    id: "lightpaper",
    title: "LightPaper",
    tagline: "Documents, sheets and presentations.",
    capabilities: ["Write with Genius beside you", "Import a PDF or Word file and edit it", "Your files, with search and favorites"],
    shape: "chip",
  },
  {
    id: "crm",
    title: "CRM Board",
    tagline: "Your deals, contacts and pipeline in one place.",
    capabilities: ["Drag deals from stage to stage", "Contacts and tasks beside each deal", "The value waiting in every stage"],
    about: "Pipeline, deals and contacts.",
    shape: "growth",
    Tool: CRMBoard,
  },
  {
    id: "brochure-studio",
    title: "Brochure Studio",
    tagline: "Design brochures and decks that sell.",
    capabilities: ["Start from the SFH brochure templates", "Edit text, images and layouts on the page", "Publish it and share the link anywhere"],
    about: "Design your own brochure, publish it and share the link.",
    shape: "globe",
    Tool: BrochureCreator,
  },
  {
    id: "logo-maker",
    title: "Logo Maker",
    tagline: "A real logo for your startup in minutes.",
    capabilities: ["Four concepts from a short brief", "Styles and palettes for your brand", "Refine in plain language, then download"],
    about: "Describe your business, get four logo concepts, refine the best one and download it.",
    shape: "orb",
    Tool: LogoMaker,
  },
  {
    id: "video-maker",
    title: "Video Maker",
    tagline: "A promo video for your brand, nine seconds long.",
    capabilities: ["Animated brand reveal, headline and call to action", "Your logo, colors and backdrop image", "Square, landscape or vertical, rendered in your browser"],
    about: "Write a nine-second promo with a brand reveal, a headline and a call to action, and render it here.",
    shape: "rocket",
    Tool: VideoMaker,
  },
  {
    id: "image-creator",
    title: "Imaginaly",
    tagline: "Generate and edit images from text.",
    capabilities: ["Describe a picture and get it", "Change a part of an image you have", "Export it ready for your brand"],
    about: "Generate and edit AI images from text prompts.",
    shape: "quantum",
    Tool: SFHImageCreator,
  },
  {
    id: "modeler-3d",
    title: "3D Modeler",
    tagline: "Turn words or a photo into a real 3D model.",
    capabilities: ["Describe an object or start from a photo", "See it in 3D here and in your room with AR", "Download it for 3D programs or 3D printing"],
    about: "Describe an object or bring a photo, and get a real 3D model you can turn, print or place in your room.",
    shape: "spacecraft",
    Tool: Modeler3D,
  },
];

/** The sub tabs of the Tools section on screens without the side menu. */
export function ToolBar({ tab, onSelect }: { tab: ToolTab; onSelect: (tab: string) => void }) {
  const { t } = useLanguage();
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: "nearest", inline: "center" }); }, []);
  return (
    <nav aria-label={t("nav.tools")} className="tl-bar">
      {TOOL_TABS.map((id) => (
        <button
          key={id}
          ref={id === tab ? here : undefined}
          type="button"
          aria-pressed={id === tab}
          onClick={() => onSelect(id)}
          className="bld-tab whitespace-nowrap"
        >
          {t(DASH_TABS[id].labelKey)}
        </button>
      ))}
    </nav>
  );
}

/** One tool on its own tab. */
export function ToolPage({ tool }: { tool: DeskTool }) {
  useLanguage();
  if (!tool.Tool) return null;
  return (
    <div className="tl-page">
      {tool.about && <p className="mb-5 max-w-[72ch] text-sm text-muted-foreground">{tt(tool.about)}</p>}
      <tool.Tool />
    </div>
  );
}

import {
  BookOpen, Bot, Box, Brain, Briefcase, Building2, Calendar, ChartNoAxesCombined, Clapperboard, FileSignature, FileText, Globe,
  GraduationCap, House, Inbox, Kanban, Layers, Map, MessageCircle, Network, PenTool, Presentation, User, Wand2, Wrench, type LucideIcon,
} from "lucide-react";
import type { ShapeName } from "@/components/about/codeShapes";

export type DashRole = "startup" | "investor" | "advisor" | "mentor" | "student" | "accelerator" | "member";

export interface DashTab {
  icon: LucideIcon;
  labelKey: string;
}

/** Every dashboard tab, once. A tab that several user types have is the same tab. */
export const DASH_TABS = {
  home: { icon: House, labelKey: "nav.home" },
  analytics: { icon: ChartNoAxesCombined, labelKey: "nav.analytics" },
  social: { icon: MessageCircle, labelKey: "nav.social" },
  network: { icon: Network, labelKey: "nav.network" },
  meetings: { icon: Presentation, labelKey: "nav.meetings" },
  calendar: { icon: Calendar, labelKey: "nav.calendar" },
  jobs: { icon: Briefcase, labelKey: "nav.jobs" },
  journey: { icon: Map, labelKey: "nav.journey" },
  startups: { icon: Building2, labelKey: "dash.tabStartups" },
  portfolio: { icon: Building2, labelKey: "dash.tabPortfolio" },
  "ignition-agreement": { icon: FileSignature, labelKey: "dash.tabIgnition" },
  cohorts: { icon: Layers, labelKey: "dash.tabCohorts" },
  applications: { icon: Inbox, labelKey: "dash.tabApplications" },
  intelligence: { icon: Brain, labelKey: "nav.intelligence" },
  resources: { icon: Globe, labelKey: "nav.resources" },
  learn: { icon: GraduationCap, labelKey: "nav.learn" },
  "call-agents": { icon: Bot, labelKey: "dash.tabAgents" },
  tools: { icon: Wrench, labelKey: "dash.tabAllTools" },
  lightpaper: { icon: FileText, labelKey: "dash.tabLightpaper" },
  crm: { icon: Kanban, labelKey: "dash.tabCrm" },
  "brochure-studio": { icon: BookOpen, labelKey: "dash.tabBrochures" },
  "logo-maker": { icon: PenTool, labelKey: "dash.tabLogos" },
  "video-maker": { icon: Clapperboard, labelKey: "dash.tabVideos" },
  "image-creator": { icon: Wand2, labelKey: "dash.tabImages" },
  "modeler-3d": { icon: Box, labelKey: "dash.tabModeler" },
  profile: { icon: User, labelKey: "nav.profile" },
} satisfies Record<string, DashTab>;

export type DashTabId = keyof typeof DASH_TABS;

/** The Tools section: its start page and one tab per tool. */
export const TOOL_TABS = [
  "tools", "lightpaper", "crm", "brochure-studio", "logo-maker", "video-maker", "image-creator", "modeler-3d",
] as const satisfies readonly DashTabId[];

/** One order for everybody; each user type shows the tabs it has. */
export const DASH_GROUPS: { labelKey?: string; tabs: DashTabId[] }[] = [
  { tabs: ["home", "analytics", "call-agents"] },
  { labelKey: "dash.groupWork", tabs: ["journey", "startups", "portfolio", "cohorts", "applications", "ignition-agreement"] },
  { labelKey: "dash.groupConnect", tabs: ["social", "network", "meetings", "calendar", "jobs"] },
  { labelKey: "dash.groupDiscover", tabs: ["intelligence", "resources", "learn"] },
  { labelKey: "nav.tools", tabs: [...TOOL_TABS] },
];

const EVERYONE: DashTabId[] = [
  "home", "analytics", "call-agents", "social", "network", "calendar", "intelligence", "resources", ...TOOL_TABS, "profile",
];

interface RoleConfig {
  labelKey: string;
  tabs: DashTabId[];
  /** The four places on the phone bar, before "More". */
  dock: DashTabId[];
  /** The 3D model on this user type's home. */
  shape: ShapeName;
}

export const DASH_ROLES: Record<DashRole, RoleConfig> = {
  startup: {
    labelKey: "dash.roleStartup",
    tabs: [...EVERYONE, "journey", "meetings", "jobs", "learn"],
    dock: ["home", "social", "journey", "calendar"],
    shape: "rocket",
  },
  investor: {
    labelKey: "dash.roleInvestor",
    tabs: [...EVERYONE, "portfolio", "ignition-agreement", "meetings"],
    dock: ["home", "social", "portfolio", "meetings"],
    shape: "growth",
  },
  advisor: {
    labelKey: "dash.roleAdvisor",
    tabs: [...EVERYONE, "meetings", "jobs"],
    dock: ["home", "social", "meetings", "calendar"],
    shape: "quantum",
  },
  mentor: {
    labelKey: "dash.roleMentor",
    tabs: [...EVERYONE, "meetings", "jobs"],
    dock: ["home", "social", "meetings", "calendar"],
    shape: "brain",
  },
  student: {
    labelKey: "dash.roleStudent",
    tabs: [...EVERYONE, "meetings", "learn", "jobs"],
    dock: ["home", "social", "learn", "jobs"],
    shape: "chip",
  },
  accelerator: {
    labelKey: "dash.roleAccelerator",
    tabs: [...EVERYONE, "cohorts", "applications", "portfolio", "meetings", "jobs"],
    dock: ["home", "social", "cohorts", "applications"],
    shape: "globe",
  },
  member: {
    labelKey: "dash.roleMember",
    tabs: [...EVERYONE, "startups", "meetings", "learn", "jobs"],
    dock: ["home", "social", "startups", "calendar"],
    shape: "city",
  },
};

/** Names that emails, older links and other pages still use for a tab. */
const ALIASES: Record<string, DashTabId> = {
  learning: "learn",
  events: "calendar",
  investors: "network",
  agents: "call-agents",
  membership: "profile",
};

/** The tab a name stands for, or null when this user type has no such tab. */
export function resolveTab(role: DashRole, name: string | null | undefined): DashTabId | null {
  if (!name) return null;
  const id = (name in DASH_TABS ? name : ALIASES[name]) as DashTabId | undefined;
  return id && DASH_ROLES[role].tabs.includes(id) ? id : null;
}

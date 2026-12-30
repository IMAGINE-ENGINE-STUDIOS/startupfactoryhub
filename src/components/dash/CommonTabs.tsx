import { useState } from "react";
import { BookOpen, Users } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import FeedTab from "@/components/feed/FeedTab";
import OfficialMentorChecklist from "@/components/OfficialMentorChecklist";
import MatchingSystem from "@/components/MatchingSystem";
import JobsSection from "@/components/JobsSection";
import AdvisorJobTaskViewer from "@/components/AdvisorJobTaskViewer";
import { IntelligenceHub } from "@/components/intelligence/IntelligenceHub";
import EducationalResources from "@/components/EducationalResources";
import StudyRooms from "@/components/StudyRooms";
import AIFeaturesHub from "@/components/AIFeaturesHub";
import { TOOLS, ToolBar, ToolPage } from "@/components/build/tools";
import SFHCallAgents from "@/components/call-agents/SFHCallAgents";
import { LightPaperWorkspace } from "@/components/lightpaper/LightPaperWorkspace";
import AnalyticsTab from "./analytics/AnalyticsTab";
import ProfileTab from "./profile/ProfileTab";
import { cn } from "@/lib/utils";
import { DASH_ROLES, type DashRole } from "./dashNav";
import ResourcesTab from "./resources/ResourcesTab";

function Learn({ withRooms }: { withRooms: boolean }) {
  const [view, setView] = useState<"courses" | "rooms">("courses");
  if (!withRooms) return <EducationalResources />;
  const options = [
    { id: "courses", label: "Courses", icon: BookOpen },
    { id: "rooms", label: "Study Rooms", icon: Users },
  ] as const;
  return (
    <>
      <div className="flex w-fit gap-1 rounded-lg border border-border bg-card p-1">
        {options.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            aria-pressed={view === id}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors",
              view === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
      {view === "courses" ? <EducationalResources /> : <StudyRooms />}
    </>
  );
}

/**
 * The tabs that are the same for every user type that has them. Change one
 * here and it changes for everybody; what a user type adds is a condition,
 * not a copy.
 */
export default function CommonTabs({ role, onSelect }: { role: DashRole; onSelect: (tab: string) => void }) {
  const has = DASH_ROLES[role].tabs;
  const guide = role === "mentor" || role === "advisor";
  return (
    <>
      <TabsContent value="analytics" className="mt-0"><AnalyticsTab role={role} onSelect={onSelect} /></TabsContent>
      <TabsContent value="profile" className="mt-0"><ProfileTab role={role} /></TabsContent>
      <TabsContent value="social" className="mt-0">
        <FeedTab lead={guide ? <OfficialMentorChecklist /> : undefined} />
      </TabsContent>
      <TabsContent value="network" className="mt-0 space-y-4"><MatchingSystem /></TabsContent>
      {has.includes("jobs") && (
        <TabsContent value="jobs" className="mt-0 space-y-4">
          <JobsSection />
          {guide && <AdvisorJobTaskViewer />}
        </TabsContent>
      )}
      {has.includes("learn") && (
        <TabsContent value="learn" className="mt-0 space-y-4"><Learn withRooms={role === "student"} /></TabsContent>
      )}
      <TabsContent value="intelligence" className="mt-0 space-y-4"><IntelligenceHub /></TabsContent>
      <TabsContent value="resources" className="mt-0"><ResourcesTab role={role} /></TabsContent>
      <TabsContent value="tools" className="mt-0">
        <ToolBar tab="tools" onSelect={onSelect} />
        <AIFeaturesHub onOpen={onSelect} />
      </TabsContent>
      {TOOLS.map((tool) => (
        <TabsContent key={tool.id} value={tool.id} className="mt-0">
          <ToolBar tab={tool.id} onSelect={onSelect} />
          {tool.Tool ? <ToolPage tool={tool} /> : <LightPaperWorkspace />}
        </TabsContent>
      ))}
      <TabsContent value="call-agents" className="mt-0 space-y-4"><SFHCallAgents /></TabsContent>
    </>
  );
}

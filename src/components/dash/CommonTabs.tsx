import { TabsContent } from "@/components/ui/tabs";
import FeedTab from "@/components/feed/FeedTab";
import OfficialMentorChecklist from "@/components/OfficialMentorChecklist";
import NetTab from "./net/NetTab";
import JobsTab from "./jobs/JobsTab";
import LearnTab from "./learn/LearnTab";
import { IntelligenceHub } from "@/components/intelligence/IntelligenceHub";
import AIFeaturesHub from "@/components/AIFeaturesHub";
import { TOOLS, ToolBar, ToolPage } from "@/components/build/tools";
import SFHCallAgents from "@/components/call-agents/SFHCallAgents";
import { LightPaperWorkspace } from "@/components/lightpaper/LightPaperWorkspace";
import AnalyticsTab from "./analytics/AnalyticsTab";
import ProfileTab from "./profile/ProfileTab";
import MeetingsTab from "./schedule/MeetingsTab";
import CalendarTab from "./schedule/CalendarTab";
import { DASH_ROLES, type DashRole } from "./dashNav";
import ResourcesTab from "./resources/ResourcesTab";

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
      {has.includes("meetings") && (
        <TabsContent value="meetings" className="mt-0"><MeetingsTab role={role} onSelect={onSelect} /></TabsContent>
      )}
      <TabsContent value="calendar" className="mt-0"><CalendarTab role={role} onSelect={onSelect} /></TabsContent>
      <TabsContent value="network" className="mt-0 space-y-4"><NetTab /></TabsContent>
      {has.includes("jobs") && (
        <TabsContent value="jobs" className="mt-0 space-y-4"><JobsTab onProfile={has.includes("profile") ? () => onSelect("profile") : undefined} /></TabsContent>
      )}
      {has.includes("learn") && (
        <TabsContent value="learn" className="mt-0 space-y-4"><LearnTab rooms={role === "student"} /></TabsContent>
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

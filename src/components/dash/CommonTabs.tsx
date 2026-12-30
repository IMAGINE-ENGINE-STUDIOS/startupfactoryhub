import { useState } from "react";
import { BookOpen, Users } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import UnifiedCommunityFeed from "@/components/UnifiedCommunityFeed";
import InvestorCommunity from "@/components/InvestorCommunity";
import OfficialMentorChecklist from "@/components/OfficialMentorChecklist";
import MatchingSystem from "@/components/MatchingSystem";
import JobsSection from "@/components/JobsSection";
import AdvisorJobTaskViewer from "@/components/AdvisorJobTaskViewer";
import { IntelligenceHub } from "@/components/intelligence/IntelligenceHub";
import { GlobalResourcesMap } from "@/components/GlobalResourcesMap";
import EducationalResources from "@/components/EducationalResources";
import StudyRooms from "@/components/StudyRooms";
import MVPReferralCard from "@/components/referral/MVPReferralCard";
import AIFeaturesHub from "@/components/AIFeaturesHub";
import SFHCallAgents from "@/components/call-agents/SFHCallAgents";
import { LightPaperWorkspace } from "@/components/lightpaper/LightPaperWorkspace";
import { cn } from "@/lib/utils";
import MeetingsTab from "./schedule/MeetingsTab";
import CalendarTab from "./schedule/CalendarTab";
import { DASH_ROLES, type DashRole } from "./dashNav";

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
      <TabsContent value="social" className="mt-0 space-y-4">
        {guide && <OfficialMentorChecklist />}
        <UnifiedCommunityFeed interstitialContent={<InvestorCommunity />} interstitialAfterIndex={3} />
      </TabsContent>
      <TabsContent value="network" className="mt-0 space-y-4"><MatchingSystem /></TabsContent>
      {has.includes("meetings") && (
        <TabsContent value="meetings" className="mt-0"><MeetingsTab role={role} onSelect={onSelect} /></TabsContent>
      )}
      <TabsContent value="calendar" className="mt-0"><CalendarTab role={role} onSelect={onSelect} /></TabsContent>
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
      <TabsContent value="resources" className="dash-fill mt-0">
        <div className="absolute inset-0"><GlobalResourcesMap /></div>
      </TabsContent>
      <TabsContent value="tools" className="mt-0 space-y-4">
        <MVPReferralCard />
        <AIFeaturesHub />
      </TabsContent>
      <TabsContent value="call-agents" className="mt-0 space-y-4"><SFHCallAgents /></TabsContent>
      <TabsContent value="lightpaper" className="mt-0 space-y-4"><LightPaperWorkspace /></TabsContent>
    </>
  );
}

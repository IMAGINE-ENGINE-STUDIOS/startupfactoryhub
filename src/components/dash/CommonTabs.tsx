import { TabsContent } from "@/components/ui/tabs";
import UnifiedCommunityFeed from "@/components/UnifiedCommunityFeed";
import InvestorCommunity from "@/components/InvestorCommunity";
import OfficialMentorChecklist from "@/components/OfficialMentorChecklist";
import NetTab from "./net/NetTab";
import JobsTab from "./jobs/JobsTab";
import LearnTab from "./learn/LearnTab";
import { IntelligenceHub } from "@/components/intelligence/IntelligenceHub";
import { GlobalResourcesMap } from "@/components/GlobalResourcesMap";
import MVPReferralCard from "@/components/referral/MVPReferralCard";
import AIFeaturesHub from "@/components/AIFeaturesHub";
import SFHCallAgents from "@/components/call-agents/SFHCallAgents";
import { LightPaperWorkspace } from "@/components/lightpaper/LightPaperWorkspace";
import { DASH_ROLES, type DashRole } from "./dashNav";

/**
 * The tabs that are the same for every user type that has them. Change one
 * here and it changes for everybody; what a user type adds is a condition,
 * not a copy.
 */
export default function CommonTabs({ role }: { role: DashRole }) {
  const has = DASH_ROLES[role].tabs;
  const guide = role === "mentor" || role === "advisor";
  return (
    <>
      <TabsContent value="social" className="mt-0 space-y-4">
        {guide && <OfficialMentorChecklist />}
        <UnifiedCommunityFeed interstitialContent={<InvestorCommunity />} interstitialAfterIndex={3} />
      </TabsContent>
      <TabsContent value="network" className="mt-0 space-y-4"><NetTab /></TabsContent>
      {has.includes("jobs") && (
        <TabsContent value="jobs" className="mt-0 space-y-4"><JobsTab onProfile={has.includes("profile") ? () => onSelect("profile") : undefined} /></TabsContent>
      )}
      {has.includes("learn") && (
        <TabsContent value="learn" className="mt-0 space-y-4"><LearnTab rooms={role === "student"} /></TabsContent>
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

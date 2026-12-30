import DashShell from './DashShell';
import { useDashTab } from './useDashTab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';
import AdvisorProfileView from '@/components/AdvisorProfileView';
import MentorSessionHistory from '@/components/MentorSessionHistory';
import { User, BarChart } from 'lucide-react';
import { DangerZoneCard } from '@/components/DangerZoneCard';

/**
 * The dashboard of the two user types that guide startups. Mentors and
 * advisors have the same tabs and the same data, so there is one page: a
 * difference between them is a condition on `role`, not a copy.
 */
export default function GuideDashboard({ role }: { role: 'mentor' | 'advisor' }) {
  const [activeTab, setActiveTab] = useDashTab(role);
  return <>
      <DashShell role={role} tab={activeTab} onSelect={setActiveTab}>

          <TabsContent value="profile" className="space-y-6">
            <Tabs defaultValue="profile" className="space-y-4">
              <TabsList className="bg-transparent p-0 h-auto gap-2 flex">
                <TabsTrigger value="profile" className="shrink-0 h-10 px-4 rounded-2xl gap-2 border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-all data-[state=active]:bg-white/[0.12] data-[state=active]:text-foreground data-[state=active]:shadow-[0_0_20px_hsl(var(--primary)/0.15)] data-[state=active]:border-white/[0.12]">
                  <User className="h-4 w-4" />
                  <span className="text-xs font-semibold tracking-wide">Profile</span>
                </TabsTrigger>
                <TabsTrigger value="analytics" className="shrink-0 h-10 px-4 rounded-2xl gap-2 border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-all data-[state=active]:bg-white/[0.12] data-[state=active]:text-foreground data-[state=active]:shadow-[0_0_20px_hsl(var(--primary)/0.15)] data-[state=active]:border-white/[0.12]">
                  <BarChart className="h-4 w-4" />
                  <span className="text-xs font-semibold tracking-wide">Analytics</span>
                </TabsTrigger>
              </TabsList>
              <TabsContent value="profile" className="space-y-4">
            <AdvisorProfileView />
            <DangerZoneCard />
              </TabsContent>
              <TabsContent value="analytics" className="space-y-4">
            {/* Rating and session figures */}
            <MentorSessionHistory showStats={true} />
            
            <AnalyticsDashboard />
              </TabsContent>
            </Tabs>
          </TabsContent>
      </DashShell>

    </>;
}

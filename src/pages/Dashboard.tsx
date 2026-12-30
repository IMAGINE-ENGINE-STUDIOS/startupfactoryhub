import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useRefreshSchedule } from '@/components/dash/schedule/useSchedule';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { TabsContent } from '@/components/ui/tabs';
import StartupRoadmap from '@/components/StartupRoadmap';
import CompanyProfileManager from '@/components/CompanyProfileManager';
import { useAuth } from '@/contexts/AuthContext';
import GuestPrompt from '@/components/GuestPrompt';
import { useEventPaymentVerification } from '@/hooks/useEventPaymentVerification';

const Dashboard = () => {
  const {
    user,
    loading
  } = useAuth();
  const [activeTab, setActiveTab] = useDashTab('startup');

  useEventPaymentVerification(useRefreshSchedule());
  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>;
  }

  // Guest mode
  if (!user) {
    return <div className="min-h-screen bg-background">
        <div className="w-full max-w-none px-4 sm:px-6 xl:px-8 py-6 sm:py-8">
          <GuestPrompt feature="Full Dashboard" description="Create an account to access your personalized dashboard, track progress, connect with mentors, and more." />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Connect with Mentors</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Find Investors</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Join Community</CardTitle>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>;
  }
  return <>
      <DashShell role="startup" tab={activeTab} onSelect={setActiveTab}>

          {/* Journey Tab */}
          {activeTab === "journey" &&
        <TabsContent value="journey" className="space-y-4">
              <StartupRoadmap />
            </TabsContent>
        }

          {/* Profile Tab */}
          {activeTab === "profile" &&
        <TabsContent value="profile" className="space-y-4">
              <CompanyProfileManager />
            </TabsContent>
        }

      </DashShell>
    </>;
};
export default Dashboard;
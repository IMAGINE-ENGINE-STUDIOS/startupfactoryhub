import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { TabsContent } from '@/components/ui/tabs';
import MemberStartupsTab from '@/components/member/MemberStartupsTab';

const MemberDashboard = () => {
  const [activeTab, setActiveTab] = useDashTab('member');

  return (
    <DashShell role="member" tab={activeTab} onSelect={setActiveTab}>
      <TabsContent value="startups" className="mt-0 space-y-4">
        <MemberStartupsTab />
      </TabsContent>
    </DashShell>
  );
};

export default MemberDashboard;

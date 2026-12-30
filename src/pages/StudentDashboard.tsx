import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { TabsContent } from '@/components/ui/tabs';
import StudentProfileView from '@/components/StudentProfileView';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useDashTab('student');
  return (
    <DashShell role="student" tab={activeTab} onSelect={setActiveTab}>
      <TabsContent value="profile" className="space-y-4">
        <StudentProfileView />
      </TabsContent>
    </DashShell>
  );
}

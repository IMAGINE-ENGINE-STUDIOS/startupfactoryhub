import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { TabsContent } from '@/components/ui/tabs';
import BookingsList from '@/components/BookingsList';
import MeetingsHubHeader from '@/components/MeetingsHubHeader';
import LiveRooms from '@/components/LiveRooms';
import UnifiedCalendar from '@/components/UnifiedCalendar';
import MemberStartupsTab from '@/components/member/MemberStartupsTab';

const MemberDashboard = () => {
  const [activeTab, setActiveTab] = useDashTab('member');

  return (
    <DashShell role="member" tab={activeTab} onSelect={setActiveTab}>
      <TabsContent value="startups" className="mt-0 space-y-4">
        <MemberStartupsTab />
      </TabsContent>

      <TabsContent value="calendar" className="mt-0 space-y-4">
        <MeetingsHubHeader subtitle="Join live rooms and upcoming sessions." />
        <LiveRooms />
        <BookingsList variant="requests" />
        <BookingsList variant="scheduled" emptyLabel="No confirmed meetings yet." />
        <UnifiedCalendar userRole="member" />
      </TabsContent>
    </DashShell>
  );
};

export default MemberDashboard;

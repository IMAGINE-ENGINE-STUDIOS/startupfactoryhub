import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { TabsContent } from '@/components/ui/tabs';
import IgnitionTab from '@/components/dash/work/IgnitionTab';
import PortfolioTab from '@/components/dash/work/PortfolioTab';

export default function InvestorDashboard() {
  const [activeTab, setActiveTab] = useDashTab('investor');

  return (
    <DashShell role="investor" tab={activeTab} onSelect={setActiveTab}>
      <TabsContent value="portfolio" className="mt-0">
        <PortfolioTab />
      </TabsContent>

      <TabsContent value="ignition-agreement" className="mt-0">
        <IgnitionTab />
      </TabsContent>
    </DashShell>
  );
}

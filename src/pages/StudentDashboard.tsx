import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useDashTab('student');
  return <DashShell role="student" tab={activeTab} onSelect={setActiveTab} />;
}

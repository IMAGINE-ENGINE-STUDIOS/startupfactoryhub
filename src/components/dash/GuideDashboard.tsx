import DashShell from './DashShell';
import { useDashTab } from './useDashTab';

/**
 * The dashboard of the two user types that guide startups. Mentors and
 * advisors have the same tabs and the same data, so there is one page: a
 * difference between them is a condition on `role`, not a copy.
 */
export default function GuideDashboard({ role }: { role: 'mentor' | 'advisor' }) {
  const [activeTab, setActiveTab] = useDashTab(role);
  return <DashShell role={role} tab={activeTab} onSelect={setActiveTab} />;
}

import { useRememberedTab } from '@/lib/tabMemory';
import { useState, useEffect, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Navigate, useSearchParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AdminShell } from '@/components/admin/AdminShell';
import { ADMIN_TABS } from '@/components/admin/adminNav';
import { useUserRole } from '@/hooks/useUserRole';
import { useAuth } from '@/contexts/AuthContext';
import { AlertTriangle } from 'lucide-react';
import ProfileSalesManagement from '@/components/admin/ProfileSalesManagement';
import SuperAdminCommand from '@/components/admin/SuperAdminCommand';
import MatchingSystem from '@/components/MatchingSystem';

import AutoPostingHub from '@/components/marketing/AutoPostingHub';
import SFHCallAgents from '@/components/call-agents/SFHCallAgents';
import IntegrationsSection from '@/features/integrations/IntegrationsSection';

// Admin components
import AdminOverview from '@/components/admin/AdminOverview';
import UsersManagement from '@/components/admin/UsersManagement';
import StartupsManagement from '@/components/admin/StartupsManagement';
import AcceleratorsManagement from '@/components/admin/AcceleratorsManagement';
import ResourcesManagement from '@/components/admin/ResourcesManagement';
import EventsManagement from '@/components/admin/EventsManagement';
import JobsManagement from '@/components/admin/JobsManagement';
import FeedModeration from '@/components/admin/FeedModeration';
import AdminAnalytics from '@/components/admin/AdminAnalytics';
import ApiUsageTracker from '@/components/admin/ApiUsageTracker';
import AdminSettings from '@/components/admin/AdminSettings';
import { InvestorsManagement } from '@/components/admin/InvestorsManagement';
import CorporatePartnersManagement from '@/components/admin/CorporatePartnersManagement';
import HubApplicationsManagement from '@/components/admin/HubApplicationsManagement';
import SFHAcceleratorManager from '@/components/admin/SFHAcceleratorManager';
import EmailMonitor from '@/components/admin/EmailMonitor';
import DistrictsManagement from '@/components/admin/DistrictsManagement';
import SubscriptionsManagement from '@/components/admin/SubscriptionsManagement';
import ReferralPartnersManagement from '@/components/admin/ReferralPartnersManagement';
import WorkspaceBookingsManagement from '@/components/admin/WorkspaceBookingsManagement';
import FlightsManagement from '@/components/admin/FlightsManagement';
import SoftLandingManagement from '@/components/admin/SoftLandingManagement';
import OfficialProgramManagement from '@/components/admin/OfficialProgramManagement';
import VCIntroductionsManagement from '@/components/admin/VCIntroductionsManagement';
import VCNetworksManagement from '@/components/admin/VCNetworksManagement';
import HotDealsFeedbackManagement from '@/components/admin/HotDealsFeedbackManagement';
import LegacyUsersImport from '@/components/admin/LegacyUsersImport';
import LegacyStartupsImport from '@/components/admin/LegacyStartupsImport';
import InternsManagement from '@/components/admin/InternsManagement';
import InvoiceBilling from '@/components/admin/InvoiceBilling';
import EquityContractsManager from '@/components/admin/EquityContractsManager';
import IgnitionAgreementsManagement from '@/components/admin/IgnitionAgreementsManagement';
import MembershipGrants from '@/components/admin/MembershipGrants';
import CrmManagement from '@/components/admin/CrmManagement';
import LiveGuestsManagement from '@/components/admin/LiveGuestsManagement';
import LiveSessionLogs from '@/components/admin/LiveSessionLogs';
import Invoice from '@/pages/Invoice';


const SCREENS: Record<string, () => ReactNode> = {
  command: () => <SuperAdminCommand />,
  overview: () => <AdminOverview />,
  // The admin's own agents (with their memory) and the apps those agents work in.
  agents: () => <div className="p-4 lg:p-6"><SFHCallAgents /></div>,
  apps: () => <div className="p-4 lg:p-6"><IntegrationsSection heading={false} /></div>,
  users: () => <UsersManagement />,
  // The member network lives in the member dashboards; admins need it here to follow people.
  network: () => <MatchingSystem />,
  crm: () => <CrmManagement />,
  investors: () => <InvestorsManagement />,
  'vc-networks': () => <VCNetworksManagement />,
  startups: () => <StartupsManagement />,
  accelerators: () => <AcceleratorsManagement />,
  partners: () => <CorporatePartnersManagement />,
  'hub-leads': () => <HubApplicationsManagement />,
  resources: () => <ResourcesManagement />,
  events: () => <EventsManagement />,
  jobs: () => <JobsManagement />,
  moderation: () => <FeedModeration />,
  analytics: () => <AdminAnalytics />,
  'api-usage': () => <ApiUsageTracker />,
  settings: () => <AdminSettings />,
  'sfh-program': () => <SFHAcceleratorManager />,
  marketing: () => <AutoPostingHub />,
  emails: () => <EmailMonitor />,
  districts: () => <DistrictsManagement />,
  subscriptions: () => <SubscriptionsManagement />,
  sales: () => <ProfileSalesManagement />,
  'live-guests': () => <><LiveGuestsManagement /><LiveSessionLogs /></>,
  'referral-partners': () => <ReferralPartnersManagement />,
  'workspace-bookings': () => <WorkspaceBookingsManagement />,
  flights: () => <FlightsManagement />,
  'soft-landing': () => <SoftLandingManagement />,
  'official-program': () => <OfficialProgramManagement />,
  'vc-intros': () => <VCIntroductionsManagement />,
  'hot-deals-feedback': () => <HotDealsFeedbackManagement />,
  proposals: () => <Invoice />,
  'legacy-import': () => <LegacyUsersImport />,
  'legacy-startups': () => <LegacyStartupsImport />,
  interns: () => <InternsManagement />,
  invoices: () => <InvoiceBilling />,
  'equity-contracts': () => <EquityContractsManager />,
  'ignition-agreements': () => <IgnitionAgreementsManagement />,
  'membership-grants': () => <MembershipGrants />,
};

const AdminDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useRememberedTab('admin', searchParams.get('tab'), "command", ADMIN_TABS);
  // People can hold several roles (e.g. startup + admin); check admin directly.
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  // The has_role RPC shares the auth-lock stall that held the MATRIX data
  // queries (see useSuperAdminData): supabase-js awaits getSession() before
  // the request and getSession() takes the per-origin auth lock with no
  // timeout, so this RPC can NEVER settle — and with no deadline the gate
  // below would show "Verifying admin access..." forever. After 8s we stop
  // waiting and let the role from useUserRole decide (it runs its own
  // server-backed get_user_role check with a 15s timeout): the deny branch
  // still requires a positive admin signal, and a late has_role result
  // still applies when it lands. No check is removed; only the wait ends.
  const [adminCheckStalled, setAdminCheckStalled] = useState(false);
  useEffect(() => {
    if (!user) { setIsAdmin(null); setAdminCheckStalled(false); return; }
    let alive = true;
    const stallTimer = setTimeout(() => { if (alive) setAdminCheckStalled(true); }, 8000);
    supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' } as any).then(
      ({ data }) => { if (alive) { clearTimeout(stallTimer); setIsAdmin(!!data); } },
      () => { if (alive) { clearTimeout(stallTimer); setAdminCheckStalled(true); } },
    );
    return () => { alive = false; clearTimeout(stallTimer); };
  }, [user]);

  // Show loading while checking auth and role
  if (authLoading || roleLoading || (user && isAdmin === null && !adminCheckStalled)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  // Redirect to auth if not logged in
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Block access if not admin - show access denied page
  if (role !== 'admin' && !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md p-8">
          <AlertTriangle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-muted-foreground mb-6">
            You don't have permission to access the admin dashboard. 
            This area is restricted to administrators only.
          </p>
          <Button onClick={() => navigate('/dashboard')}>
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const selectTab = (id: string) => {
    setActiveTab(id);
    // Keep the address in step, so a reload or a copied link opens this screen.
    setSearchParams((prev) => { const next = new URLSearchParams(prev); next.set('tab', id); return next; }, { replace: true });
    window.scrollTo({ top: 0 });
  };

  return (
    <AdminShell active={activeTab} onSelect={selectTab}>
      <div key={activeTab}>{SCREENS[activeTab]()}</div>
    </AdminShell>
  );
};

export default AdminDashboard;

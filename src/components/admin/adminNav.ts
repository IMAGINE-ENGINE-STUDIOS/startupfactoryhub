import {
  Activity, Award, BarChart3, Bot, Briefcase, Building, Building2, Calendar, ContactRound, CreditCard, Crown,
  DollarSign, FileSignature, FileText, Gift, Globe, GraduationCap, Handshake, LayoutDashboard, type LucideIcon,
  Mail, Megaphone, MessageSquare, Network, Plane, Plug, Rocket, Settings, ShieldCheck, ShoppingBag, Star, Users,
} from 'lucide-react';

export interface AdminNavItem { id: string; label: string; icon: LucideIcon }

// Every admin screen, grouped by what an admin is trying to do.
export const ADMIN_NAV: { group: string; items: AdminNavItem[] }[] = [
  { group: 'Insights', items: [
    { id: 'command', label: 'Matrix', icon: LayoutDashboard },
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'analytics', label: 'Analytics', icon: Activity },
    { id: 'api-usage', label: 'API usage', icon: DollarSign },
  ] },
  { group: 'Assistant', items: [
    { id: 'agents', label: 'AI agents', icon: Bot },
    { id: 'apps', label: 'Connected apps', icon: Plug },
  ] },
  { group: 'People', items: [
    { id: 'users', label: 'Users', icon: Users },
    { id: 'crm', label: 'CRM', icon: ContactRound },
    { id: 'network', label: 'Network', icon: Globe },
    { id: 'investors', label: 'Investors', icon: DollarSign },
    { id: 'vc-networks', label: 'VC networks', icon: Network },
    { id: 'vc-intros', label: 'VC intros', icon: Handshake },
    { id: 'interns', label: 'Interns', icon: GraduationCap },
    { id: 'live-guests', label: 'Live guests', icon: Users },
  ] },
  { group: 'Startups and programs', items: [
    { id: 'startups', label: 'Startups', icon: Building2 },
    { id: 'accelerators', label: 'Accelerators', icon: Building2 },
    { id: 'sfh-program', label: 'Cohorts', icon: Rocket },
    { id: 'official-program', label: 'Official program', icon: Award },
    { id: 'soft-landing', label: 'Soft landing', icon: Globe },
    { id: 'partners', label: 'Partners', icon: Handshake },
    { id: 'districts', label: 'Districts', icon: Crown },
  ] },
  { group: 'Content', items: [
    { id: 'resources', label: 'Resources', icon: Globe },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'hot-deals-feedback', label: 'Event feedback', icon: Star },
    { id: 'jobs', label: 'Jobs', icon: Briefcase },
    { id: 'moderation', label: 'Feed', icon: MessageSquare },
  ] },
  { group: 'Growth', items: [
    { id: 'marketing', label: 'Marketing', icon: Megaphone },
    { id: 'emails', label: 'Emails', icon: Mail },
    { id: 'hub-leads', label: 'Hub leads', icon: Globe },
    { id: 'referral-partners', label: 'Referrals', icon: Gift },
  ] },
  { group: 'Money', items: [
    { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
    { id: 'sales', label: 'Sales', icon: ShoppingBag },
    { id: 'invoices', label: 'Invoices', icon: CreditCard },
    { id: 'proposals', label: 'Proposals', icon: FileText },
    { id: 'equity-contracts', label: 'Contracts', icon: FileSignature },
    { id: 'ignition-agreements', label: 'Ignition agreements', icon: FileSignature },
    { id: 'membership-grants', label: 'Grants', icon: ShieldCheck },
    { id: 'workspace-bookings', label: 'Bookings', icon: Building },
    { id: 'flights', label: 'Flights', icon: Plane },
  ] },
  { group: 'System', items: [
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'legacy-import', label: 'Legacy users', icon: Users },
    { id: 'legacy-startups', label: 'Legacy startups', icon: Building2 },
  ] },
];

// useRememberedTab validates against this list: other pages link to /dashboard
// with tab names of their own, and an unknown tab used to render an empty page.
export const ADMIN_TABS = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.id));

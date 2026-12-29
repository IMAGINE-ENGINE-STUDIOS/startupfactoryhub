import { useRememberedTab } from '@/lib/tabMemory';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import BookingsList from '@/components/BookingsList';
import PitchMeetingsSection from '@/components/PitchMeetingsSection';
import { AvailabilityScheduleCard, BlockedTimesCard } from '@/components/AvailabilityManager';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import RoleBasedAvatar from '@/components/RoleBasedAvatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'react-router-dom';
import { Bot, DollarSign, TrendingUp, Building, Target, User, Users, Calendar as CalendarIcon, ExternalLink, Plus, Clock, Sparkles, MapPin, MessageCircle, Network, BarChart, Brain, Wrench, Briefcase, Presentation, LineChart, Globe, Bell, Video, Trash2, FileText, ChevronDown } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import UnifiedCommunityFeed from '@/components/UnifiedCommunityFeed';
import InvestorCommunity from '@/components/InvestorCommunity';
import LiveRooms from '@/components/LiveRooms';
import MVPReferralCard from "@/components/referral/MVPReferralCard";
import AIFeaturesHub from '@/components/AIFeaturesHub';
import SFHCallAgents from '@/components/call-agents/SFHCallAgents';
import { LightPaperWorkspace } from '@/components/lightpaper/LightPaperWorkspace';
import { format, parseISO } from 'date-fns';

import StartupProfileDialog from '@/components/StartupProfileDialog';
import MatchingSystem from '@/components/MatchingSystem';

import UnifiedCalendar from '@/components/UnifiedCalendar';
import BookingLinkBar from '@/components/BookingLinkBar';
import UpcomingFeed from '@/components/UpcomingFeed';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';
import { IntelligenceHub } from '@/components/intelligence/IntelligenceHub';
import InvestorProfileView from '@/components/InvestorProfileView';
import PitchMeetingCard from '@/components/PitchMeetingCard';
import VideoConferencing from '@/components/VideoConferencing';
import ProfilePostsMosaic from '@/components/ProfilePostsMosaic';
import { useProfileWithRole } from '@/hooks/useProfileWithRole';
import { DashboardHeader } from '@/components/DashboardHeader';
import { DashboardTabsNav } from '@/components/DashboardTabsNav';
import MeetingsHubHeader from '@/components/MeetingsHubHeader';
import MeetingsConsole from '@/components/MeetingsConsole';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

import { CreateEventDialog } from '@/components/CreateEventDialog';
import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import CreateSessionDialog from '@/components/CreateSessionDialog';
import InvestorSchedulePitchDialog from '@/components/InvestorSchedulePitchDialog';
import RecordInvestmentDialog from '@/components/RecordInvestmentDialog';
import ValuationTracker from '@/components/ValuationTracker';
import { useEvents } from '@/hooks/useEvents';
import { GlobalResourcesMap } from '@/components/GlobalResourcesMap';
interface Investment {
  id: string;
  investment_id?: string;
  name: string;
  description: string;
  stage: string;
  industry: string;
  funding_amount: number;
  user_id: string;
  logo_url?: string | null;
}
export default function InvestorDashboard() {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [opportunities, setOpportunities] = useState<Investment[]>([]);
  const [investorProfile, setInvestorProfile] = useState<any>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useRememberedTab('investor', urlTab, 'social');
  const [pitchMeetings, setPitchMeetings] = useState<any[]>([]);
  const [pendingPitchesCount, setPendingPitchesCount] = useState(0);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | undefined>();
  const [createSessionDialogOpen, setCreateSessionDialogOpen] = useState(false);
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [schedulePitchDialogOpen, setSchedulePitchDialogOpen] = useState(false);
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<Date | undefined>(undefined);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [recordInvestmentDialogOpen, setRecordInvestmentDialogOpen] = useState(false);
  const [portfolioValuations, setPortfolioValuations] = useState<any[]>([]);
  const [selectedPortfolioCompany, setSelectedPortfolioCompany] = useState<any>(null);
  const [showPortfolioDialog, setShowPortfolioDialog] = useState(false);
  const [selectedExternalInvestment, setSelectedExternalInvestment] = useState<any>(null);
  const [showExternalDialog, setShowExternalDialog] = useState(false);
  const [deleteInvestmentDialogOpen, setDeleteInvestmentDialogOpen] = useState(false);
  const [investmentToDelete, setInvestmentToDelete] = useState<any>(null);
  const {
    user
  } = useAuth();
  const {
    toast
  } = useToast();

  // Sync URL tab param to activeTab
  useEffect(() => {
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
      setSearchParams({});
    }
  }, [urlTab, activeTab, setSearchParams]);
  const {
    profile: profileWithRole
  } = useProfileWithRole();
  const {
    upcomingEvents
  } = useEvents();
  useEffect(() => {
    const pending = pitchMeetings.filter((m) => m.status === 'pending').length;
    setPendingPitchesCount(pending);
  }, [pitchMeetings]);
  useEffect(() => {
    if (user) {
      fetchInvestorProfile();
      fetchInvestments();
      fetchOpportunities();
      fetchPitchMeetings();
      fetchPortfolioValuations();
    }
  }, [user]);

  // Real-time subscription for portfolio company updates
  useEffect(() => {
    if (!user || investments.length === 0) return;

    // Get platform company IDs from investments
    const companyIds = investments.filter((inv: any) => !inv.isExternal && inv.id).map((inv: any) => inv.id);
    if (companyIds.length === 0) return;
    const channel = supabase.channel('portfolio-companies-changes').on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'companies'
    }, (payload) => {
      // Check if the updated company is in our portfolio
      if (companyIds.includes(payload.new.id)) {
        // Refresh investments to get latest data
        fetchInvestments();

        // If this company's dialog is open, update the selected company
        if (selectedPortfolioCompany?.id === payload.new.id) {
          setSelectedPortfolioCompany(payload.new);
        }
      }
    }).subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, investments, selectedPortfolioCompany]);

  // Real-time subscription for pitch meetings
  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel('pitch-meetings-changes').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'pitch_meetings',
      filter: `investor_id=eq.${user.id}`
    }, () => {
      // Refresh pitch meetings on any change
      fetchPitchMeetings();
    }).subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Real-time subscription for investments (to sync when new investments are recorded)
  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel('investments-changes').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'investments',
      filter: `investor_id=eq.${user.id}`
    }, () => {
      fetchInvestments();
      fetchPortfolioValuations();
    }).subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);
  const fetchPortfolioValuations = async () => {
    if (!user) return;

    // Get all investments
    const {
      data: investmentData
    } = await supabase.from('investments').select('id, company_id, amount, valuation_at_investment, equity_percentage, external_company_name').eq('investor_id', user.id);
    if (!investmentData || investmentData.length === 0) {
      setPortfolioValuations([]);
      return;
    }

    // Get company IDs for platform companies only
    const companyIds = investmentData.filter((i) => i.company_id).map((i) => i.company_id);

    // Get latest valuations for each platform company
    let latestValuations: Record<string, any> = {};
    if (companyIds.length > 0) {
      const {
        data: valuations
      } = await supabase.from('company_valuations').select('*').in('company_id', companyIds).order('valuation_date', {
        ascending: false
      });

      // Group valuations by company and get latest
      valuations?.forEach((v) => {
        if (!latestValuations[v.company_id]) {
          latestValuations[v.company_id] = v;
        }
      });
    }

    // Combine with investment data
    const portfolioData = investmentData.map((inv) => ({
      ...inv,
      latestValuation: inv.company_id ? latestValuations[inv.company_id]?.valuation_amount || inv.valuation_at_investment || 0 : inv.valuation_at_investment || 0 // External companies use initial valuation
    }));
    setPortfolioValuations(portfolioData);
  };
  const fetchInvestorProfile = async () => {
    if (!user) return;
    const {
      data,
      error
    } = await supabase.from('investor_profiles').select('*').eq('user_id', user.id).single();
    if (!error && data) {
      setInvestorProfile(data);
    }
  };
  const fetchPitchMeetings = async () => {
    if (!user) return;
    const {
      data,
      error
    } = await supabase.from('pitch_meetings').select(`
        *,
        company:companies(name, logo_url, pitch_deck_url)
      `).eq('investor_id', user.id).order('scheduled_date', {
      ascending: true
    });
    if (!error && data) {
      // Fetch startup profiles separately
      const startupIds = [...new Set(data.map((m) => m.startup_id))];
      const {
        data: profiles
      } = await supabase.from('profiles').select('user_id, full_name, avatar_url').in('user_id', startupIds);
      const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);
      const enrichedData = data.map((meeting) => ({
        ...meeting,
        startup: profileMap.get(meeting.startup_id) || {
          full_name: 'Unknown',
          avatar_url: null
        }
      }));
      setPitchMeetings(enrichedData);
    }
  };
  const handleAcceptPitch = async (pitchId: string) => {
    try {
      const {
        error
      } = await supabase.from('pitch_meetings').update({
        status: 'scheduled'
      }).eq('id', pitchId);
      if (error) throw error;
      toast({
        title: 'Pitch Accepted',
        description: 'The startup has been notified'
      });

      // Send notification to startup
      const meeting = pitchMeetings.find((m) => m.id === pitchId);
      if (meeting) {
        await supabase.from('notifications').insert({
          user_id: meeting.startup_id,
          title: 'Pitch Meeting Accepted',
          message: `Your pitch meeting has been accepted`,
          type: 'success'
        });
      }
      fetchPitchMeetings();
    } catch (error) {
      console.error('Error accepting pitch:', error);
      toast({
        title: 'Error',
        description: 'Failed to accept pitch meeting',
        variant: 'destructive'
      });
    }
  };
  const handleRejectPitch = async (pitchId: string) => {
    try {
      const {
        error
      } = await supabase.from('pitch_meetings').update({
        status: 'cancelled'
      }).eq('id', pitchId);
      if (error) throw error;
      toast({
        title: 'Pitch Declined',
        description: 'The startup has been notified'
      });

      // Send notification to startup
      const meeting = pitchMeetings.find((m) => m.id === pitchId);
      if (meeting) {
        await supabase.from('notifications').insert({
          user_id: meeting.startup_id,
          title: 'Pitch Meeting Declined',
          message: `Your pitch meeting request was declined`,
          type: 'info'
        });
      }
      fetchPitchMeetings();
    } catch (error) {
      console.error('Error rejecting pitch:', error);
      toast({
        title: 'Error',
        description: 'Failed to decline pitch meeting',
        variant: 'destructive'
      });
    }
  };
  const handleOutcomeChange = async (pitchId: string, outcome: string | null) => {
    try {
      const {
        error
      } = await supabase.from('pitch_meetings').update({
        outcome
      }).eq('id', pitchId);
      if (error) throw error;
      toast({
        title: 'Outcome Updated',
        description: `Pitch marked as "${outcome?.replace('_', ' ') || 'unmarked'}"`
      });
      setPitchMeetings((prev) => prev.map((m) => m.id === pitchId ? {
        ...m,
        outcome
      } : m));
    } catch (error) {
      console.error('Error updating outcome:', error);
      toast({
        title: 'Error',
        description: 'Failed to update pitch outcome',
        variant: 'destructive'
      });
    }
  };
  const expressInterest = async (companyId: string, companyName: string) => {
    if (!user) return;
    try {
      // Get the company owner's user_id
      const {
        data: company,
        error: companyError
      } = await supabase.from('companies').select('user_id').eq('id', companyId).single();
      if (companyError) throw companyError;

      // Insert investment interest
      const {
        error
      } = await supabase.from('investment_interests').insert({
        investor_id: user.id,
        company_id: companyId,
        status: 'interested'
      });
      if (error) {
        if (error.code === '23505') {
          toast({
            title: "Already Interested",
            description: "You've already expressed interest in this startup.",
            variant: "destructive"
          });
        } else {
          throw error;
        }
        return;
      }

      // Get investor's profile for notification
      const {
        data: profile
      } = await supabase.from('profiles').select('full_name').eq('user_id', user.id).single();

      const { data: userRoles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      const primaryRole = userRoles?.[0]?.role || 'investor';
      const userName = profile?.full_name || 'Someone';

      const roleLabels: Record<string, string> = {
        investor: 'Investor Interest',
        mentor: 'Mentor Interest',
        advisor: 'Advisor Interest',
        accelerator: 'Accelerator Interest',
      };
      const roleLabel = roleLabels[primaryRole] || 'Interest';

      // Create notification for the startup owner
      await supabase.from('notifications').insert({
        user_id: company.user_id,
        type: 'investment_interest',
        title: `New ${roleLabel}`,
        message: `${userName} has expressed interest in ${companyName}`,
        data: {
          investor_id: user.id,
          company_id: companyId,
          company_name: companyName,
          investor_name: userName
        }
      });
      toast({
        title: "Interest Registered!",
        description: `Your interest in ${companyName} has been recorded. The startup owner will be notified.`
      });
    } catch (error) {
      console.error('Error expressing interest:', error);
      toast({
        title: "Error",
        description: "Failed to express interest. Please try again.",
        variant: "destructive"
      });
    }
    fetchOpportunities();
  };
  const startDueDiligence = async (companyId: string, companyName: string) => {
    if (!user) return;
    const {
      error
    } = await supabase.from('investment_interests').upsert({
      investor_id: user.id,
      company_id: companyId,
      status: 'due_diligence'
    });
    if (error) {
      toast({
        title: "Error",
        description: "Failed to start due diligence process.",
        variant: "destructive"
      });
      return;
    }
    toast({
      title: "Due Diligence Started",
      description: `Due diligence process initiated for ${companyName}.`
    });
  };
  const fetchInvestments = async () => {
    if (!user) return;
    const {
      data,
      error
    } = await supabase.from('investments').select(`
        *,
        companies:company_id (
          id,
          name,
          description,
          stage,
          industry,
          user_id,
          logo_url
        )
      `).eq('investor_id', user.id).eq('status', 'active');
    if (!error && data) {
      const formattedInvestments = data.map((inv: any) => {
        const isExternal = !inv.company_id && inv.external_company_name;
        return {
          id: inv.company_id || inv.id,
          investment_id: inv.id,
          name: isExternal ? inv.external_company_name : inv.companies?.name || 'Unknown Company',
          description: inv.companies?.description || '',
          stage: inv.companies?.stage || 'External',
          industry: isExternal ? inv.external_company_industry || 'General' : inv.companies?.industry || 'General',
          funding_amount: inv.amount,
          user_id: inv.companies?.user_id || '',
          logo_url: inv.companies?.logo_url || null,
          investment_date: inv.investment_date,
          equity_percentage: inv.equity_percentage,
          isExternal,
          external_company_website: inv.external_company_website
        };
      });
      setInvestments(formattedInvestments);
    }
  };

  const handleDeleteInvestment = async () => {
    if (!investmentToDelete?.investment_id) return;
    try {
      const { error } = await supabase
        .from('investments')
        .delete()
        .eq('id', investmentToDelete.investment_id);
      if (error) throw error;
      toast({
        title: "Investment Removed",
        description: `${investmentToDelete.name} has been removed from your portfolio.`,
      });
      fetchInvestments();
      fetchInvestorProfile();
      fetchPortfolioValuations();
    } catch (err) {
      console.error('Error deleting investment:', err);
      toast({
        title: "Error",
        description: "Failed to remove investment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeleteInvestmentDialogOpen(false);
      setInvestmentToDelete(null);
    }
  };

  const fetchOpportunities = async () => {
    if (!user) return;

    // Get companies that the investor hasn't invested in yet
    const {
      data: existingInvestments
    } = await supabase.from('investments').select('company_id').eq('investor_id', user.id);
    const investedCompanyIds = existingInvestments?.map((i) => i.company_id) || [];
    const {
      data,
      error
    } = await supabase.from('companies').select(`
        id,
        name,
        description,
        stage,
        industry,
        funding_amount,
        user_id,
        looking_for,
        logo_url
      `).not('id', 'in', `(${investedCompanyIds.join(',') || 'null'})`).order('created_at', {
      ascending: false
    });
    if (!error && data) {
      setOpportunities(data);
    }
  };
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Calculate ROI based on real investment data and valuations
  const calculateROI = () => {
    if (!portfolioValuations.length || !investorProfile?.total_invested) return '0.0%';
    let totalInvested = 0;
    let totalCurrentValue = 0;
    portfolioValuations.forEach((inv) => {
      totalInvested += inv.amount || 0;

      // Calculate current value based on equity % and latest valuation
      if (inv.equity_percentage && inv.latestValuation) {
        totalCurrentValue += inv.latestValuation * inv.equity_percentage / 100;
      } else {
        // If no valuation data, assume invested value unchanged
        totalCurrentValue += inv.amount || 0;
      }
    });
    if (totalInvested === 0) return '0.0%';
    const roi = (totalCurrentValue - totalInvested) / totalInvested * 100;
    return `${roi.toFixed(1)}%`;
  };
  const stats = [{
    title: 'Total Invested',
    value: investorProfile ? formatCurrency(investorProfile.total_invested || 0) : '$0',
    icon: DollarSign,
    color: 'text-green-500'
  }, {
    title: 'Active Investments',
    value: investorProfile?.portfolio_size?.toString() || '0',
    icon: Building,
    color: 'text-primary'
  }, {
    title: 'ROI (Est.)',
    value: calculateROI(),
    icon: TrendingUp,
    color: 'text-accent'
  }, {
    title: 'Opportunities',
    value: opportunities.length.toString(),
    icon: Target,
    color: 'text-yellow-500'
  }];
  return <div className="min-h-screen bg-gradient-hero pb-6 relative">
      <DashboardHeader />
      <div className="w-full max-w-none px-4 sm:px-6 xl:px-8 pt-2 sm:pt-4 space-y-4 sm:space-y-6">

        <div className="tech-card border-0 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Investor Priority</p>
            <p className="text-sm text-muted-foreground">Proprietary dealflow, priority allocation windows, syndication and direct founder access.</p>
          </div>
          <Link to="/investor-plan" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground text-center">View Investor Plan</Link>
        </div>

        {/* User avatar */}
        <div className="mb-4 sm:mb-6 flex justify-start">
          <RoleBasedAvatar
            avatarUrl={profileWithRole?.avatar_url}
            role="investor"
            fallbackText={user?.email || 'I'}
            className="h-14 w-14 sm:h-16 sm:w-16"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <DashboardTabsNav
            items={[
              { value: 'social', icon: MessageCircle, label: 'Social' },
              { value: 'meetings', icon: Video, label: 'Meetings' },
              { value: 'network', icon: Network, label: 'Net' },
              { value: 'portfolio', icon: Building, label: 'Portfolio' },
              { value: 'intelligence', icon: Brain, label: 'Intelligence' },
              { value: 'tools', icon: Wrench, label: 'Tools' },
              { value: 'calendar', icon: CalendarIcon, label: 'Calendar' },
              { value: 'call-agents', icon: Bot, label: 'Agents' },
              { value: 'lightpaper', icon: FileText, label: 'LightPaper' },
              { value: 'resources', icon: Globe, label: 'Resources' },
            ]}
          />


          <TabsContent value="portfolio" className="space-y-4">
            {/* Portfolio Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.map((stat, index) => <div key={index} className="rounded-2xl border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.5)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{stat.title}</p>
                        <p className="text-xl font-bold truncate">{stat.value}</p>
                      </div>
                      <div className="h-10 w-10 shrink-0 rounded-xl border border-white/[0.08] bg-white/[0.05] flex items-center justify-center">
                        <stat.icon className={`h-5 w-5 ${stat.color}`} />
                      </div>
                    </div>
                  </div>)}
            </div>

            {/* Record Investment Button */}
            <div className="flex justify-end">
              <Button onClick={() => setRecordInvestmentDialogOpen(true)} className="bg-[linear-gradient(90deg,#0FD68F,#1FC8A9)] text-[#03301F] hover:opacity-90 shadow-[0_4px_16px_-6px_rgba(15,214,143,0.7)] border-0">
                <Plus className="h-4 w-4 mr-2" />
                Record Investment
              </Button>
            </div>

            {/* Current Portfolio */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.5)]">
              <div className="flex items-center gap-2.5 px-5 sm:px-6 pt-5">
                <div className="h-9 w-9 rounded-lg bg-primary/10 border border-white/[0.08] flex items-center justify-center shrink-0">
                  <Building className="h-4 w-4 text-primary" />
                </div>
                <h3 className="text-base font-semibold">Current Portfolio</h3>
              </div>
              <div className="p-5 sm:p-6">
                {investments.length === 0 ? <div className="text-center py-8 text-muted-foreground">
                    <Building className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>No investments recorded yet</p>
                    <p className="text-sm">Click "Record Investment" to add your first investment</p>
                  </div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {investments.map((investment: any) => {
                  const portfolioItem = portfolioValuations.find((p) => p.company_id === investment.id);
                  const currentValue = portfolioItem?.equity_percentage && portfolioItem?.latestValuation ? portfolioItem.latestValuation * portfolioItem.equity_percentage / 100 : investment.funding_amount;
                  const investedAmount = portfolioItem?.amount || investment.funding_amount || 0;
                  const roi = investedAmount > 0 ? (currentValue - investedAmount) / investedAmount * 100 : 0;
                  return <div key={investment.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-4 transition-all duration-300 hover:bg-white/[0.06] hover:border-primary/30 hover:shadow-[0_0_24px_hsl(var(--primary)/0.12)]">
                            <div className="flex items-start space-x-3 mb-3">
                              <RoleBasedAvatar avatarUrl={investment.logo_url} role="startup" fallbackText={investment.name} className="h-10 w-10" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold text-foreground truncate">{investment.name}</h3>
                                  {investment.isExternal && <Badge variant="outline" className="text-xs shrink-0">External</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground">{investment.industry}</p>
                              </div>
                            </div>
                            
                            <div className="space-y-2">
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Invested:</span>
                                <span className="font-medium text-foreground">
                                  {formatCurrency(investedAmount)}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Equity:</span>
                                <span className="font-medium text-foreground">
                                  {portfolioItem?.equity_percentage ? `${portfolioItem.equity_percentage}%` : '-'}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Est. Value:</span>
                                <span className="font-medium text-foreground">
                                  {formatCurrency(currentValue)}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">ROI:</span>
                                <span className={`font-medium ${roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                  {roi >= 0 ? '+' : ''}{roi.toFixed(1)}%
                                </span>
                              </div>
                              <div className="flex space-x-1 pt-1">
                                <Badge variant="secondary" className="text-xs">{investment.stage}</Badge>
                              </div>
                            </div>
                            
                            <Button size="sm" variant="outline" className="w-full mt-3 bg-white/[0.04] border-white/[0.12] hover:bg-white/[0.08]" onClick={() => {
                        if (investment.isExternal) {
                          setSelectedExternalInvestment(investment);
                          setShowExternalDialog(true);
                        } else {
                          // Fetch full company data for platform companies
                          supabase.from('companies').select('*').eq('id', investment.id).single().then(({
                            data
                          }) => {
                            if (data) {
                              setSelectedPortfolioCompany(data);
                              setShowPortfolioDialog(true);
                            }
                          });
                        }
                      }}>
                              View Details
                            </Button>
                            <Button size="sm" variant="ghost" className="w-full mt-1 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={(e) => {
                              e.stopPropagation();
                              setInvestmentToDelete(investment);
                              setDeleteInvestmentDialogOpen(true);
                            }}>
                              <Trash2 className="h-4 w-4 mr-2" />
                              Remove
                            </Button>
                          </div>;
                })}
                  </div>}
              </div>
            </div>

            {/* Valuation Tracker */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.5)]">
              <div className="flex items-center gap-2.5 px-5 sm:px-6 pt-5">
                <div className="h-9 w-9 rounded-lg bg-primary/10 border border-white/[0.08] flex items-center justify-center shrink-0">
                  <LineChart className="h-4 w-4 text-primary" />
                </div>
                <h3 className="text-base font-semibold">Valuation Tracker</h3>
              </div>
              <div className="p-5 sm:p-6">
                <ValuationTracker />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="network" className="space-y-6">
            <MatchingSystem />
          </TabsContent>

          

          {/* Calendar Tab - same structure as the startup profile calendar:
              hero header, Schedule dropdown, Create Event, booking link bar,
              UnifiedCalendar with UpcomingFeed side panel. Availability is
              configured under Profile, not here. */}
          <TabsContent value="calendar" className="space-y-5">
            {/* Futuristic hero header */}
            <div className="relative overflow-hidden rounded-2xl tech-card border-0 p-5 md:p-6">
              <div className="absolute inset-0 pointer-events-none opacity-60">
                <div className="absolute -top-24 -left-16 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
                <div className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
              </div>
              <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-12 w-12 shrink-0 rounded-2xl bg-gradient-to-br from-primary/30 via-primary/10 to-accent/30 flex items-center justify-center ring-1 ring-primary/30">
                    <CalendarIcon className="h-6 w-6 text-primary" />
                    <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-primary animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                        Calendar
                      </h2>
                      <Badge variant="secondary" className="text-[10px] gap-1 bg-primary/10 text-primary border-primary/20">
                        <Sparkles className="h-3 w-3" /> LIVE
                      </Badge>
                    </div>
                    <p className="text-xs md:text-sm text-muted-foreground truncate">
                      Sessions, pitches, events and bookings — unified.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="gap-2 h-10 rounded-xl bg-background/40 backdrop-blur-xl border-border/60 w-full sm:w-auto">
                        <CalendarIcon className="h-4 w-4" />
                        <span>Schedule</span>
                        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>Meeting Type</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setSchedulePitchDialogOpen(true)} className="gap-2">
                        <Presentation className="h-4 w-4" />
                        <span>Pitch Meeting</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCreateSessionDialogOpen(true)} className="gap-2">
                        <Users className="h-4 w-4" />
                        <span>Session</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    onClick={() => setCreateEventDialogOpen(true)}
                    data-tour="create-event"
                    className="gap-2 h-10 px-4 rounded-xl bg-gradient-to-br from-primary to-primary/70 hover:opacity-90 shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.6)] w-full sm:w-auto"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create Event</span>
                  </Button>
                </div>
              </div>

              {/* Booking link bar embedded */}
              <div className="relative mt-4">
                <BookingLinkBar
                  selectedDate={calendarSelectedDate}
                  onClearDate={() => setCalendarSelectedDate(undefined)}
                />
              </div>
            </div>

            {/* Unified Calendar with UpcomingFeed as side panel */}
            <UnifiedCalendar
              showCreateButton={false}
              userRole="investor"
              onItemClick={(item) => {
                if (item.type === 'event') {
                  setSelectedEvent(item);
                  setShowEventDetails(true);
                } else if ((item.type === 'session' || item.type === 'pitch') && item.meeting_link) {
                  setActiveVideoUrl(item.meeting_link);
                }
              }}
              filterTypes={['event', 'session', 'pitch', 'accelerator', 'booking']}
              onSelectedDateChange={setCalendarSelectedDate}
              sidePanel={
                <UpcomingFeed
                  events={upcomingEvents}
                  cohorts={[]}
                  selectedDate={calendarSelectedDate}
                  onClearDate={() => setCalendarSelectedDate(undefined)}
                  onEventClick={(event) => {
                    setSelectedEvent(event);
                    setShowEventDetails(true);
                  }}
                  onCohortApply={() => {}}
                />
              }
            />

            <div className="space-y-4">
              <BookingsList variant="requests" />
              <BookingsList variant="scheduled" emptyLabel="No confirmed meetings yet." />
            </div>
          </TabsContent>

          <TabsContent value="profile" className="space-y-4">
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
                <TabsTrigger value="availability" className="shrink-0 h-10 px-4 rounded-2xl gap-2 border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-all data-[state=active]:bg-white/[0.12] data-[state=active]:text-foreground data-[state=active]:shadow-[0_0_20px_hsl(var(--primary)/0.15)] data-[state=active]:border-white/[0.12]">
                  <Clock className="h-4 w-4" />
                  <span className="text-xs font-semibold tracking-wide">Availability</span>
                </TabsTrigger>
              </TabsList>
              <TabsContent value="profile" className="space-y-4">
            <InvestorProfileView />
            
            










              </TabsContent>
              <TabsContent value="analytics" className="space-y-4">
            <AnalyticsDashboard />
              </TabsContent>
              <TabsContent value="availability" className="space-y-4">
                <AvailabilityScheduleCard />
                <BlockedTimesCard />
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="social" className="space-y-4">
            <UnifiedCommunityFeed interstitialContent={<InvestorCommunity />} interstitialAfterIndex={3} />
          </TabsContent>

          <TabsContent value="meetings" className="space-y-4">
            <MeetingsConsole subtitle="Incoming pitches, scheduled calls & live rooms." icon={Presentation} action={
<DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" className="gap-1.5 h-9">
                        <Plus className="h-3.5 w-3.5" />
                        New Meeting
                        <ChevronDown className="h-3.5 w-3.5 ml-0.5 opacity-70" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      <DropdownMenuLabel>Meeting Type</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setSchedulePitchDialogOpen(true)} className="gap-2">
                        <Briefcase className="h-4 w-4" />
                        <span>Pitch Meeting</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCreateSessionDialogOpen(true)} className="gap-2">
                        <Users className="h-4 w-4" />
                        <span>Session</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCreateEventDialogOpen(true)} className="gap-2">
                        <CalendarIcon className="h-4 w-4" />
                        <span>Event</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
            } pitchSets={[{ meetings: pitchMeetings, viewerType: 'investor', onAccept: handleAcceptPitch, onReject: handleRejectPitch, onJoin: setActiveVideoUrl, onOutcomeChange: handleOutcomeChange }]} />
          </TabsContent>

          <TabsContent value="intelligence" className="space-y-4">
            <IntelligenceHub />
          </TabsContent>

          <TabsContent value="tools" className="space-y-4">
            <MVPReferralCard />
            <AIFeaturesHub />
          </TabsContent>

          <TabsContent value="call-agents" className="space-y-4">
            <SFHCallAgents />
          </TabsContent>

          {/* LightPaper Tab */}
          <TabsContent value="lightpaper" className="space-y-4">
            <LightPaperWorkspace />
          </TabsContent>


          <TabsContent value="resources" className="mt-0 relative overflow-hidden" style={{ height: 'calc(100vh - 12rem)', minHeight: '500px' }}>
            <div className="absolute inset-0">
              <GlobalResourcesMap />
            </div>
          </TabsContent>
        </Tabs>

        {/* Video Conferencing Dialog */}
        <Dialog open={!!activeVideoUrl} onOpenChange={(open) => !open && setActiveVideoUrl(undefined)}>
          <DialogContent className="max-w-5xl h-[80vh]">
            <DialogHeader>
              <DialogTitle>Video Conference</DialogTitle>
            </DialogHeader>
            <div className="h-full">
              {activeVideoUrl && <VideoConferencing roomUrl={activeVideoUrl} onLeave={() => setActiveVideoUrl(undefined)} />}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Dialogs */}
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {
      setCreateEventDialogOpen(false);
    }} />
      <CreateSessionDialog open={createSessionDialogOpen} onOpenChange={setCreateSessionDialogOpen} onSessionCreated={() => {
      setCreateSessionDialogOpen(false);
    }} />
      <InvestorSchedulePitchDialog open={schedulePitchDialogOpen} onOpenChange={setSchedulePitchDialogOpen} onPitchScheduled={() => {
      fetchPitchMeetings();
    }} />
      <RecordInvestmentDialog open={recordInvestmentDialogOpen} onOpenChange={setRecordInvestmentDialogOpen} onInvestmentRecorded={() => {
      fetchInvestments();
      fetchInvestorProfile();
      fetchPortfolioValuations();
    }} />
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {
      setShowEventDetails(false);
    }} />}

      {/* Platform Company Profile Dialog */}
      <StartupProfileDialog company={selectedPortfolioCompany} open={showPortfolioDialog} onOpenChange={(open) => {
      setShowPortfolioDialog(open);
      if (!open) setSelectedPortfolioCompany(null);
    }} />

      {/* External Investment Details Dialog */}
      <Dialog open={showExternalDialog} onOpenChange={(open) => {
      setShowExternalDialog(open);
      if (!open) setSelectedExternalInvestment(null);
    }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Investment Details</DialogTitle>
          </DialogHeader>
          {selectedExternalInvestment && <div className="space-y-4">
              <div className="flex items-center gap-3">
                <RoleBasedAvatar avatarUrl={null} role="startup" fallbackText={selectedExternalInvestment.name} className="h-12 w-12" />
                <div>
                  <h3 className="font-semibold text-lg">{selectedExternalInvestment.name}</h3>
                  <Badge variant="outline" className="text-xs">External Company</Badge>
                </div>
              </div>
              
              <div className="space-y-3 pt-2">
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">Industry</span>
                  <span className="text-sm font-medium">{selectedExternalInvestment.industry || 'N/A'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">Investment Amount</span>
                  <span className="text-sm font-medium">{formatCurrency(selectedExternalInvestment.funding_amount || 0)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">Equity</span>
                  <span className="text-sm font-medium">
                    {selectedExternalInvestment.equity_percentage ? `${selectedExternalInvestment.equity_percentage}%` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm text-muted-foreground">Investment Date</span>
                  <span className="text-sm font-medium">
                    {selectedExternalInvestment.investment_date ? format(parseISO(selectedExternalInvestment.investment_date), 'MMM d, yyyy') : 'N/A'}
                  </span>
                </div>
                {selectedExternalInvestment.external_company_website && <div className="flex justify-between py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground">Website</span>
                    <a href={selectedExternalInvestment.external_company_website} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
                      Visit <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>}
              </div>
              
              <Button variant="outline" className="w-full mt-4" onClick={() => setShowExternalDialog(false)}>
                Close
              </Button>
            </div>}
        </DialogContent>
      </Dialog>
      {/* Delete Investment Confirmation Dialog */}
      <AlertDialog open={deleteInvestmentDialogOpen} onOpenChange={setDeleteInvestmentDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Investment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {investmentToDelete?.name} from your portfolio. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteInvestment} className="bg-destructive hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
}
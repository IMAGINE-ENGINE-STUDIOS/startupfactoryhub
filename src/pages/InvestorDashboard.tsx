import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import RoleBasedAvatar from '@/components/RoleBasedAvatar';
import { TabsContent } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { DollarSign, TrendingUp, Building, Target, ExternalLink, Plus, LineChart, Trash2 } from 'lucide-react';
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
import { format, parseISO } from 'date-fns';

import StartupProfileDialog from '@/components/StartupProfileDialog';

import InvestorProfileView from '@/components/InvestorProfileView';
import IgnitionAgreementSection from '@/components/IgnitionAgreementSection';

import RecordInvestmentDialog from '@/components/RecordInvestmentDialog';
import ValuationTracker from '@/components/ValuationTracker';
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
  const [activeTab, setActiveTab] = useDashTab('investor');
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

  useEffect(() => {
    if (user) {
      fetchInvestorProfile();
      fetchInvestments();
      fetchOpportunities();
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
    const investedCompanyIds = (existingInvestments || []).flatMap((i) => i.company_id ? [i.company_id] : []);
    let query = supabase.from('companies').select(`
        id,
        name,
        description,
        stage,
        industry,
        funding_amount,
        user_id,
        looking_for,
        logo_url
      `).order('created_at', {
      ascending: false
    });
    if (investedCompanyIds.length) query = query.not('id', 'in', `(${investedCompanyIds.join(',')})`);
    const { data, error } = await query;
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
  return <>
      <DashShell role="investor" tab={activeTab} onSelect={setActiveTab}>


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

          <TabsContent value="ignition-agreement" className="space-y-5">
            <IgnitionAgreementSection />
          </TabsContent>

          <TabsContent value="profile" className="space-y-4">
            <InvestorProfileView />
          </TabsContent>

      </DashShell>

      {/* Dialogs */}
      <RecordInvestmentDialog open={recordInvestmentDialogOpen} onOpenChange={setRecordInvestmentDialogOpen} onInvestmentRecorded={() => {
      fetchInvestments();
      fetchInvestorProfile();
      fetchPortfolioValuations();
    }} />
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
    </>;
}
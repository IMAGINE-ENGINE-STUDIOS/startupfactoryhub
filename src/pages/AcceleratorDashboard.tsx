import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useRefreshSchedule } from '@/components/dash/schedule/useSchedule';
import { useDashWaiting } from '@/components/dash/useDashHome';
import { useState, useEffect } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Users } from 'lucide-react';
import { useAcceleratorProfile } from '@/hooks/useAcceleratorProfile';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useRealtime } from '@/hooks/useRealtime';
import { CohortManagement } from '@/components/accelerator/CohortManagement';
import { CohortApplicationsManager } from '@/components/accelerator/CohortApplicationsManager';
import { StartupJourneyTracker } from '@/components/accelerator/StartupJourneyTracker';
import { AlumniPortfolio } from '@/components/accelerator/AlumniPortfolio';
import { MentorAdvisorAssignment } from '@/components/accelerator/MentorAdvisorAssignment';
import { StartupDetailDialog } from '@/components/accelerator/StartupDetailDialog';
import { PortfolioStartupDialog } from '@/components/accelerator/PortfolioStartupDialog';
import { CohortDetailsDialog } from '@/components/accelerator/CohortDetailsDialog';
import AddStartupToPortfolioDialog from '@/components/accelerator/AddStartupToPortfolioDialog';
import AcceleratorSchedulePitchDialog from '@/components/accelerator/AcceleratorSchedulePitchDialog';

import AcceleratorProfileView from '@/components/AcceleratorProfileView';

const AcceleratorDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useDashTab('accelerator');
  const refreshSchedule = useRefreshSchedule();
  const {
    profile,
    cohorts,
    applications,
    portfolioStartups,
    loading,
    createCohort,
    updateCohort,
    updateApplicationStatus,
    acceptStartupToCohort,
    assignMentor,
    assignAdvisor,
    addMilestone,
    updateMilestone,
    refetch
  } = useAcceleratorProfile();

  // Real-time sync for portfolio and applications
  useRealtime({
    table: 'cohort_startups',
    onInsert: () => refetch(),
    onUpdate: () => refetch(),
    onDelete: () => refetch()
  });

  useRealtime({
    table: 'cohort_applications',
    onInsert: () => refetch(),
    onUpdate: () => refetch(),
    onDelete: () => refetch()
  });

  useRealtime({
    table: 'startup_mentor_assignments',
    onInsert: () => refetch(),
    onUpdate: () => refetch(),
    onDelete: () => refetch()
  });

  useRealtime({
    table: 'startup_advisor_assignments',
    onInsert: () => refetch(),
    onUpdate: () => refetch(),
    onDelete: () => refetch()
  });
  const [selectedCohort, setSelectedCohort] = useState<any>(null);
  const [showCohortDetails, setShowCohortDetails] = useState(false);
  const [selectedStartup, setSelectedStartup] = useState<any>(null);
  const [showStartupDetails, setShowStartupDetails] = useState(false);
  const [selectedPortfolioStartup, setSelectedPortfolioStartup] = useState<any>(null);
  const [showPortfolioDetails, setShowPortfolioDetails] = useState(false);
  const [schedulePitchDialogOpen, setSchedulePitchDialogOpen] = useState(false);
  const [addStartupDialogOpen, setAddStartupDialogOpen] = useState(false);
  
  const [selectedApplicationForPitch, setSelectedApplicationForPitch] = useState<any>(null);

  const handleSelectCohort = (cohort: any) => {
    setSelectedCohort(cohort);
    setShowCohortDetails(true);
  };

  const handleViewStartup = (startup: any) => {
    setSelectedStartup(startup);
    setShowStartupDetails(true);
  };

  const handleViewPortfolioStartup = (startup: any) => {
    setSelectedPortfolioStartup(startup);
    setShowPortfolioDetails(true);
  };

  // Delete portfolio startup handler
  const deletePortfolioStartup = async (startupId: string) => {
    try {
      const { error } = await supabase
        .from('cohort_startups')
        .delete()
        .eq('id', startupId);

      if (error) throw error;
      
      toast({ title: 'Startup removed', description: 'The startup has been removed from your portfolio.' });
      refetch();
    } catch (error) {
      console.error('Error deleting portfolio startup:', error);
      toast({ title: 'Error', description: 'Failed to remove startup from portfolio', variant: 'destructive' });
    }
  };

  // Remove mentor assignment handler
  const removeMentorAssignment = async (assignmentId: string) => {
    try {
      const { error } = await supabase
        .from('startup_mentor_assignments')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', assignmentId);

      if (error) throw error;
      
      toast({ title: 'Mentor removed', description: 'The mentor has been removed from the startup.' });
      refetch();
    } catch (error) {
      console.error('Error removing mentor:', error);
      toast({ title: 'Error', description: 'Failed to remove mentor', variant: 'destructive' });
    }
  };

  // Remove advisor assignment handler
  const removeAdvisorAssignment = async (assignmentId: string) => {
    try {
      const { error } = await supabase
        .from('startup_advisor_assignments')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', assignmentId);

      if (error) throw error;
      
      toast({ title: 'Advisor removed', description: 'The advisor has been removed from the startup.' });
      refetch();
    } catch (error) {
      console.error('Error removing advisor:', error);
      toast({ title: 'Error', description: 'Failed to remove advisor', variant: 'destructive' });
    }
  };

  // Stats
  // From the platform and from the public page, as on the home page.
  const { data: waiting, refetch: refetchWaiting } = useDashWaiting(user?.id, 'accelerator');
  useEffect(() => { refetchWaiting(); }, [applications, refetchWaiting]);
  const pendingApplications = waiting?.find(w => w.key === 'dash.wApplications')?.n ?? 0;

  return (
    <>
      <DashShell role="accelerator" tab={activeTab} onSelect={setActiveTab} badges={{ applications: pendingApplications }} avatarUrl={profile?.logo_url}>
        {!loading && <>

          {/* Cohorts Tab - Now includes Journey Tracker and Mentor/Advisor Assignments */}
          <TabsContent value="cohorts" className="space-y-6">
            {/* Cohort Management */}
            <CohortManagement cohorts={cohorts} onCreateCohort={createCohort} onUpdateCohort={updateCohort} onSelectCohort={handleSelectCohort} />
            
            {/* Active Startups Section - Filter for non-graduated startups */}
            {(() => {
              const activeStartups = portfolioStartups.filter(s => s.current_stage !== 'graduated');
              if (activeStartups.length === 0) return null;
              return (
                <>
                  {/* Startup Journey Tracker - For active cohort startups */}
                  <div className="pt-6 border-t border-border/50">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                        <Users className="h-5 w-5 text-blue-500" />
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-foreground">Active Startup Journey</h2>
                        <p className="text-xs text-muted-foreground">Track milestones for startups in active cohorts</p>
                      </div>
                    </div>
                    <StartupJourneyTracker startups={activeStartups} onAddMilestone={addMilestone} onUpdateMilestone={updateMilestone} />
                  </div>
                  
                  {/* Mentor/Advisor Assignment - For active cohort startups */}
                  <div className="pt-6 border-t border-border/50">
                    <MentorAdvisorAssignment startups={activeStartups} onAssignMentor={assignMentor} onAssignAdvisor={assignAdvisor} onRemoveMentor={removeMentorAssignment} onRemoveAdvisor={removeAdvisorAssignment} />
                  </div>
                </>
              );
            })()}
          </TabsContent>

          {/* Applications Tab */}
          <TabsContent value="applications">
            <CohortApplicationsManager 
              applications={applications} 
              cohorts={cohorts} 
              onUpdateStatus={updateApplicationStatus} 
              onAcceptStartup={acceptStartupToCohort}
              onSchedulePitch={(app) => {
                setSelectedApplicationForPitch(app);
                setSchedulePitchDialogOpen(true);
              }}
            />
          </TabsContent>

          {/* Portfolio Tab - Now focused on Alumni (graduated companies) */}
          <TabsContent value="portfolio" className="space-y-6">
            <AlumniPortfolio 
              startups={portfolioStartups} 
              cohorts={cohorts} 
              totalFundingRaised={profile?.total_funding_raised || 0} 
              onViewStartup={handleViewPortfolioStartup} 
              onDeleteStartup={deletePortfolioStartup}
              onAddAlumni={() => setAddStartupDialogOpen(true)}
            />
          </TabsContent>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <AcceleratorProfileView />
          </TabsContent>
        </>}
      </DashShell>

      {/* Cohort Details Dialog */}
      <CohortDetailsDialog
        cohort={selectedCohort}
        open={showCohortDetails}
        onOpenChange={setShowCohortDetails}
        onUpdateCohort={updateCohort}
        onViewApplications={() => {
          setShowCohortDetails(false);
          setActiveTab('applications');
        }}
      />

      {/* Startup Detail Dialog */}
      <StartupDetailDialog
        startup={selectedStartup}
        open={showStartupDetails}
        onOpenChange={setShowStartupDetails}
        onAddMilestone={addMilestone}
        onUpdateMilestone={updateMilestone}
        cohortName={cohorts.find(c => c.id === selectedStartup?.cohort_id)?.name}
      />

      {/* Portfolio Startup Dialog - Company Profile & Investment Performance */}
      <PortfolioStartupDialog
        startup={selectedPortfolioStartup}
        open={showPortfolioDetails}
        onOpenChange={setShowPortfolioDetails}
        cohortName={cohorts.find(c => c.id === selectedPortfolioStartup?.cohort_id)?.name}
      />

      {/* Add Alumni to Portfolio Dialog */}
      <AddStartupToPortfolioDialog
        open={addStartupDialogOpen}
        onOpenChange={setAddStartupDialogOpen}
        cohorts={cohorts}
        onStartupAdded={() => {
          refetch();
        }}
        isAlumniMode={true}
      />

      {/* Schedule Pitch Meeting Dialog */}
      <AcceleratorSchedulePitchDialog
        open={schedulePitchDialogOpen}
        onOpenChange={(open) => {
          setSchedulePitchDialogOpen(open);
          if (!open) setSelectedApplicationForPitch(null);
        }}
        portfolioStartups={portfolioStartups}
        applications={applications}
        cohorts={cohorts}
        onPitchScheduled={refreshSchedule}
        preSelectedApplication={selectedApplicationForPitch}
      />
    </>
  );
};

export default AcceleratorDashboard;
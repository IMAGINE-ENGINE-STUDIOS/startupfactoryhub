import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import NvidiaInceptionCard from '@/components/NvidiaInceptionCard';
import { useState, useEffect } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Users, Calendar as CalendarIcon, Plus, Clock, MapPin, Presentation, Rocket } from 'lucide-react';
import { useAcceleratorProfile } from '@/hooks/useAcceleratorProfile';
import { useAuth } from '@/contexts/AuthContext';
import { useEvents } from '@/hooks/useEvents';
import { format, parseISO, isBefore } from 'date-fns';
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
import UnifiedCalendar from '@/components/UnifiedCalendar';
import CalendarBookingSettings from '@/components/CalendarBookingSettings';
import BookingsList from '@/components/BookingsList';
import MeetingsConsole from '@/components/MeetingsConsole';

import { CreateEventDialog } from '@/components/CreateEventDialog';
import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import AcceleratorProfileView from '@/components/AcceleratorProfileView';

const AcceleratorDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useDashTab('accelerator');
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const { upcomingEvents } = useEvents();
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
  
  // Meeting states
  const [startupMeetings, setStartupMeetings] = useState<any[]>([]);
  const [investorMeetings, setInvestorMeetings] = useState<any[]>([]);
  const [selectedApplicationForPitch, setSelectedApplicationForPitch] = useState<any>(null);

  const fetchMeetings = async () => {
    if (!user) return;
    
    // Fetch startup meetings (where accelerator is investor_id)
    const { data: startupData, error: startupError } = await supabase
      .from('pitch_meetings')
      .select(`
        *,
        company:companies(id, name, logo_url, industry),
        startup_profile:profiles!pitch_meetings_startup_id_fkey(id, full_name, avatar_url)
      `)
      .eq('investor_id', user.id)
      .order('scheduled_date', { ascending: true });

    if (!startupError && startupData) {
      setStartupMeetings(startupData);
    }

    // Fetch investor meetings (where accelerator is startup_id)
    const { data: investorData, error: investorError } = await supabase
      .from('pitch_meetings')
      .select(`
        *,
        company:companies(id, name, logo_url, industry),
        investor_profile:profiles!pitch_meetings_investor_id_fkey(id, full_name, avatar_url)
      `)
      .eq('startup_id', user.id)
      .order('scheduled_date', { ascending: true });

    if (!investorError && investorData) {
      setInvestorMeetings(investorData);
    }
  };

  // Fetch pitch meetings for accelerator
  useEffect(() => {
    fetchMeetings();
  }, [user]);

  // Real-time meeting updates
  useRealtime({
    table: 'pitch_meetings',
    onInsert: () => fetchMeetings(),
    onUpdate: () => fetchMeetings(),
    onDelete: () => fetchMeetings()
  });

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

  const handleAcceptMeeting = async (meetingId: string) => {
    try {
      const { error } = await supabase
        .from('pitch_meetings')
        .update({ status: 'scheduled' })
        .eq('id', meetingId);

      if (error) throw error;
      
      toast({ title: 'Meeting accepted', description: 'The meeting has been scheduled.' });
      
      // Real-time sync will handle refresh via useRealtime hook
      fetchMeetings();
    } catch (error) {
      console.error('Error accepting meeting:', error);
      toast({ title: 'Error', description: 'Failed to accept meeting', variant: 'destructive' });
    }
  };

  const handleRejectMeeting = async (meetingId: string) => {
    try {
      const { error } = await supabase
        .from('pitch_meetings')
        .update({ status: 'cancelled' })
        .eq('id', meetingId);

      if (error) throw error;
      
      toast({ title: 'Meeting declined', description: 'The meeting has been declined.' });
      
      // Real-time sync will handle refresh via useRealtime hook
      fetchMeetings();
    } catch (error) {
      console.error('Error rejecting meeting:', error);
      toast({ title: 'Error', description: 'Failed to decline meeting', variant: 'destructive' });
    }
  };

  // Categorize startup meetings
  const now = new Date();
  const startupIncoming = startupMeetings.filter(m => m.status === 'pending' && m.host_id !== user?.id);
  const startupSent = startupMeetings.filter(m => m.status === 'pending' && m.host_id === user?.id);
  const startupUpcoming = startupMeetings.filter(m => m.status === 'scheduled' && !isBefore(new Date(m.scheduled_date), now));
  const startupPast = startupMeetings.filter(m => m.status === 'completed' || (m.status === 'scheduled' && isBefore(new Date(m.scheduled_date), now)));

  // Categorize investor meetings
  const investorIncoming = investorMeetings.filter(m => m.status === 'pending' && m.host_id !== user?.id);
  const investorSent = investorMeetings.filter(m => m.status === 'pending' && m.host_id === user?.id);
  const investorUpcoming = investorMeetings.filter(m => m.status === 'scheduled' && !isBefore(new Date(m.scheduled_date), now));
  const investorPast = investorMeetings.filter(m => m.status === 'completed' || (m.status === 'scheduled' && isBefore(new Date(m.scheduled_date), now)));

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
  const pendingApplications = applications.filter(a => a.status === 'pending').length;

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

          {/* Meetings Tab - Simplified chip-row layout */}
          <TabsContent value="meetings" className="space-y-4">
            <MeetingsConsole subtitle="Pitches with startups & investors." icon={Presentation} action={
<Button size="sm" onClick={() => setSchedulePitchDialogOpen(true)} className="gap-1.5 h-9">
                  <Plus className="h-3.5 w-3.5" />
                  Schedule
                </Button>
            } pitchSets={[{ meetings: startupMeetings, viewerType: 'investor', onAccept: handleAcceptMeeting, onReject: handleRejectMeeting }, { meetings: investorMeetings, viewerType: 'startup', onAccept: handleAcceptMeeting, onReject: handleRejectMeeting }]} />
          </TabsContent>


          {/* Calendar Tab */}
          <TabsContent value="calendar" className="space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 mb-4">
              <Button onClick={() => setCreateEventDialogOpen(true)} data-tour="create-event" className="gap-2 w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                <span className="sm:inline">Create Event</span>
              </Button>
            </div>

            {/* Upcoming Events with Banners */}
            {upcomingEvents.length > 0 && (
              <Card className="tech-card border-0">
                <CardHeader>
                  <CardTitle>Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="w-full">
                    <div className="flex gap-4 pb-4">
                      {upcomingEvents.slice(0, 6).map(event => (
                        <div 
                          key={event.id} 
                          className="group cursor-pointer flex-shrink-0 w-[300px] sm:w-[350px]" 
                          onClick={() => {
                            setSelectedEvent(event);
                            setShowEventDetails(true);
                          }}
                        >
                          <div className="relative overflow-hidden rounded-lg border hover:border-primary transition-all">
                            {event.banner_url ? (
                              <img src={event.banner_url} alt={event.title} className="w-full h-48 object-cover group-hover:scale-105 transition-transform" />
                            ) : (
                              <div className="w-full h-48 bg-gradient-to-br from-emerald-500/20 to-teal-500/5 flex items-center justify-center">
                                <CalendarIcon className="h-16 w-16 text-emerald-500/30" />
                              </div>
                            )}
                            <div className="p-4 min-h-[120px] flex flex-col">
                              <h3 className="font-semibold mb-2 line-clamp-1">{event.title}</h3>
                              <div className="space-y-1 text-sm text-muted-foreground flex-1">
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  {format(parseISO(event.start_date), 'MMM d, h:mm a')}
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-2">
                                    <MapPin className="h-3 w-3" />
                                    <span className="line-clamp-1">{event.location}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            {/* Upcoming Accelerator Programs */}
            <Card className="tech-card border-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Rocket className="h-5 w-5 text-emerald-500" />
                  Upcoming Accelerator Programs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="w-full">
                  <div className="flex gap-4 pb-4">
                    <NvidiaInceptionCard />
                  </div>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </CardContent>
            </Card>

            <UnifiedCalendar userRole="accelerator" filterTypes={['event', 'session', 'availability', 'pitch', 'accelerator']} />

            {/* Booking settings stay with the calendar; availability is
                configured under Profile. */}
            <div className="mt-6">
              <CalendarBookingSettings />
            </div>

            <div className="space-y-4">
              <BookingsList variant="requests" />
              <BookingsList variant="scheduled" emptyLabel="No confirmed meetings yet." />
            </div>
          </TabsContent>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <AcceleratorProfileView />
          </TabsContent>
        </>}
      </DashShell>

      
      
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {}} />
      
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {}} />}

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
        onPitchScheduled={() => {
          fetchMeetings();
        }}
        preSelectedApplication={selectedApplicationForPitch}
      />
    </>
  );
};

export default AcceleratorDashboard;
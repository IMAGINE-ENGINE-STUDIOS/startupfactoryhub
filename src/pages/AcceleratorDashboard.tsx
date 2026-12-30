import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useDashWaiting } from '@/components/dash/useDashHome';
import { fetchPeople } from '@/lib/people';
import NvidiaInceptionCard from '@/components/NvidiaInceptionCard';
import { useState, useEffect } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Calendar as CalendarIcon, Plus, Clock, MapPin, Presentation, Rocket } from 'lucide-react';
import AcceleratorPortfolioTab from '@/components/dash/work/AcceleratorPortfolioTab';
import ApplicationsTab from '@/components/dash/work/ApplicationsTab';
import CohortsTab from '@/components/dash/work/CohortsTab';
import { useAccelerator } from '@/components/dash/work/useAccelerator';
import { useAuth } from '@/contexts/AuthContext';
import { useEvents } from '@/hooks/useEvents';
import { format, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useRealtime } from '@/hooks/useRealtime';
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
  const accelerator = useAccelerator(user?.id);
  const { base, applications, startups, refresh } = accelerator;
  const cohorts = base.data?.cohorts ?? [];
  const [applicationsOf, setApplicationsOf] = useState('all');

  // Real-time sync for portfolio and applications
  useRealtime({
    table: 'cohort_startups',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'cohort_applications',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'startup_mentor_assignments',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'startup_advisor_assignments',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });
  const [schedulePitchDialogOpen, setSchedulePitchDialogOpen] = useState(false);
  
  // Meeting states
  const [startupMeetings, setStartupMeetings] = useState<any[]>([]);
  const [investorMeetings, setInvestorMeetings] = useState<any[]>([]);
  const [selectedApplicationForPitch, setSelectedApplicationForPitch] = useState<any>(null);

  const fetchMeetings = async () => {
    if (!user) return;
    
    // Fetch startup meetings (where accelerator is investor_id)
    // The accelerator is the investor of the meetings with startups, and the
    // startup of the meetings with investors.
    const columns = '*, company:companies(id, name, logo_url, industry)';
    const [withStartups, withInvestors] = await Promise.all([
      supabase.from('pitch_meetings').select(columns).eq('investor_id', user.id).order('scheduled_date', { ascending: true }),
      supabase.from('pitch_meetings').select(columns).eq('startup_id', user.id).order('scheduled_date', { ascending: true }),
    ]);
    const failed = withStartups.error || withInvestors.error;
    if (failed) {
      console.error('Error fetching meetings:', failed);
      toast({ title: 'Error', description: 'Your meetings could not be loaded.', variant: 'destructive' });
      return;
    }
    const people = await fetchPeople([
      ...withStartups.data.map(m => m.startup_id),
      ...withInvestors.data.map(m => m.investor_id),
    ]);
    setStartupMeetings(withStartups.data.map(m => ({ ...m, startup: people.get(m.startup_id) })));
    setInvestorMeetings(withInvestors.data.map(m => ({ ...m, investor: people.get(m.investor_id) })));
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





  // Stats
  // From the platform and from the public page, as on the home page.
  const { data: waiting } = useDashWaiting(user?.id, 'accelerator');
  const pendingApplications = waiting?.find(w => w.key === 'dash.wApplications')?.n ?? 0;

  return (
    <>
      <DashShell role="accelerator" tab={activeTab} onSelect={setActiveTab} badges={{ applications: pendingApplications }} avatarUrl={base.data?.profile?.logo_url}>

          <TabsContent value="cohorts" className="mt-0">
            <CohortsTab
              data={accelerator}
              onSelect={setActiveTab}
              onApplications={(id) => {
                setApplicationsOf(id);
                setActiveTab('applications');
              }}
            />
          </TabsContent>

          <TabsContent value="applications" className="mt-0">
            <ApplicationsTab
              data={accelerator}
              cohort={applicationsOf}
              onCohort={setApplicationsOf}
              onPitch={(application) => {
                setSelectedApplicationForPitch(application);
                setSchedulePitchDialogOpen(true);
              }}
            />
          </TabsContent>

          <TabsContent value="portfolio" className="mt-0">
            <AcceleratorPortfolioTab data={accelerator} />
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
      </DashShell>

      
      
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {}} />
      
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {}} />}

      {/* Schedule Pitch Meeting Dialog */}
      <AcceleratorSchedulePitchDialog
        open={schedulePitchDialogOpen}
        onOpenChange={(open) => {
          setSchedulePitchDialogOpen(open);
          if (!open) setSelectedApplicationForPitch(null);
        }}
        portfolioStartups={startups.data ?? []}
        applications={(applications.data ?? []).flatMap((a) => a.row ?? [])}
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
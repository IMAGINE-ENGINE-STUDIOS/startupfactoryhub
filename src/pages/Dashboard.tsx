import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { fetchPeople } from '@/lib/people';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TabsContent } from '@/components/ui/tabs';
import JourneyTab from '@/components/dash/work/JourneyTab';

import CompanyProfileManager from '@/components/CompanyProfileManager';
import UnifiedCalendar from '@/components/UnifiedCalendar';
import UpcomingFeed from '@/components/UpcomingFeed';
import { CreateEventDialog } from '@/components/CreateEventDialog';

import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import CreateSessionDialog from '@/components/CreateSessionDialog';
import CreatePitchMeetingDialog from '@/components/CreatePitchMeetingDialog';
import MentorshipSection from '@/components/MentorshipSection';
import BookingLinkBar from '@/components/BookingLinkBar';
import MeetingTranscriptDialog, { type MeetingTranscriptMeta } from '@/components/MeetingTranscriptDialog';
import { Plus, Calendar as CalendarIcon, Users, Briefcase, ChevronDown, Presentation, Sparkles, X } from "lucide-react";

import { CohortApplicationDialog } from '@/components/accelerator/CohortApplicationDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import GuestPrompt from '@/components/GuestPrompt';

import MeetingsConsole from '@/components/MeetingsConsole';

import { useEvents } from '@/hooks/useEvents';
import { useEventPaymentVerification } from '@/hooks/useEventPaymentVerification';


const Dashboard = () => {
  const {
    user,
    loading
  } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useDashTab('startup');

  const {
    upcomingEvents,
    refetch: refetchEvents
  } = useEvents();
  useEventPaymentVerification(refetchEvents);
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [createSessionDialogOpen, setCreateSessionDialogOpen] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [createPitchDialogOpen, setCreatePitchDialogOpen] = useState(false);
  const [companyId, setCompanyId] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [connectedInvestors, setConnectedInvestors] = useState<Array<{id: string;name: string;}>>([]);
  const [pitchMeetings, setPitchMeetings] = useState<any[]>([]);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | undefined>();
  const [openCohorts, setOpenCohorts] = useState<any[]>([]);
  const [selectedCohort, setSelectedCohort] = useState<any>(null);
  const [showApplicationDialog, setShowApplicationDialog] = useState(false);
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<Date | undefined>(undefined);
  // Transcript dialog (shared across past pitches & past mentoring sessions)
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [transcriptMeta, setTranscriptMeta] = useState<MeetingTranscriptMeta | null>(null);
  const openPitchTranscript = (meeting: any) => {
    setTranscriptMeta({
      meeting_id: meeting.id,
      meeting_type: 'pitch_meeting',
      host_id: meeting.host_id || meeting.investor_id,
      participant_ids: [meeting.startup_id, meeting.investor_id].filter(Boolean),
      title: `Pitch • ${meeting.investor?.full_name || meeting.company?.name || 'Meeting'}`,
    });
    setTranscriptOpen(true);
  };
  const openMentorshipTranscript = (session: { id: string; topic?: string; mentor_id?: string; mentor: { full_name: string } }) => {
    setTranscriptMeta({
      meeting_id: session.id,
      meeting_type: 'mentoring_session',
      host_id: session.mentor_id || '',
      participant_ids: [session.mentor_id, user?.id].filter(Boolean) as string[],
      title: session.topic || `Mentoring • ${session.mentor?.full_name || ''}`,
    });
    setTranscriptOpen(true);
  };

  // Fetch company info and pitch meetings
  useEffect(() => {
    if (user) {
      fetchCompanyInfo();
      fetchPitchMeetings();
    }
  }, [user]);

  // Fetch open accelerator cohorts
  useEffect(() => {
    const fetchOpenCohorts = async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('accelerator_cohorts')
        .select('*, accelerator_profiles(organization_name, logo_url, user_id, external_link)')
        .eq('status', 'applications_open')
        .gte('start_date', today)
        .order('application_deadline', { ascending: true });
      setOpenCohorts(data || []);
    };
    fetchOpenCohorts();
  }, []);

  const fetchPitchMeetings = async () => {
    if (!user) return;

    const { data, error } = await supabase.
    from('pitch_meetings').
    select(`
        *,
        company:companies(name, logo_url)
      `).
    eq('startup_id', user.id).
    order('scheduled_date', { ascending: true });

    if (!error && data) {
      // Fetch investor profiles separately
      const investorIds = [...new Set(data.map((m) => m.investor_id))];
      const { data: profiles } = await supabase.
      from('profiles').
      select('user_id, full_name, avatar_url').
      in('user_id', investorIds);

      const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);

      const enrichedData = data.map((meeting) => ({
        ...meeting,
        investor: profileMap.get(meeting.investor_id) || { full_name: 'Unknown', avatar_url: null }
      }));

      setPitchMeetings(enrichedData);
    }
  };

  const handleAcceptPitch = async (pitchId: string) => {
    try {
      const { error } = await supabase.
      from('pitch_meetings').
      update({ status: 'scheduled' }).
      eq('id', pitchId);

      if (error) throw error;

      toast({
        title: 'Pitch Accepted',
        description: 'The investor has been notified'
      });

      const meeting = pitchMeetings.find((m) => m.id === pitchId);
      if (meeting) {
        await supabase.from('notifications').insert({
          user_id: meeting.investor_id,
          title: 'Pitch Meeting Accepted',
          message: `Your pitch meeting request has been accepted`,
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
      const { error } = await supabase.
      from('pitch_meetings').
      update({ status: 'cancelled' }).
      eq('id', pitchId);

      if (error) throw error;

      toast({
        title: 'Pitch Declined',
        description: 'The investor has been notified'
      });

      const meeting = pitchMeetings.find((m) => m.id === pitchId);
      if (meeting) {
        await supabase.from('notifications').insert({
          user_id: meeting.investor_id,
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
      const { error } = await supabase.
      from('pitch_meetings').
      update({ outcome }).
      eq('id', pitchId);

      if (error) throw error;

      toast({
        title: 'Outcome Updated',
        description: `Pitch marked as "${outcome?.replace('_', ' ') || 'unmarked'}"`
      });

      setPitchMeetings((prev) =>
      prev.map((m) => m.id === pitchId ? { ...m, outcome } : m)
      );
    } catch (error) {
      console.error('Error updating outcome:', error);
      toast({
        title: 'Error',
        description: 'Failed to update pitch outcome',
        variant: 'destructive'
      });
    }
  };

  const fetchCompanyInfo = async () => {
    if (!user) return;

    const { data } = await supabase.
    from('companies').
    select('id, name').
    eq('user_id', user.id).
    maybeSingle();

    if (data) {
      setCompanyId(data.id);
      setCompanyName(data.name);

      // Fetch connected investors who have invested
      const { data: investments } = await supabase.
      from('investments').
      select('investor_id').
      eq('company_id', data.id).
      eq('status', 'active');

      const ids = [...new Set((investments || []).map((inv) => inv.investor_id))];
      const people = await fetchPeople(ids);
      const investors = ids.map((id) => ({ id, name: people.get(id)?.full_name || 'Investor' }));

      setConnectedInvestors(investors);
    }
  };
  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>;
  }

  // Guest mode
  if (!user) {
    return <div className="min-h-screen bg-background">
        <div className="w-full max-w-none px-4 sm:px-6 xl:px-8 py-6 sm:py-8">
          <GuestPrompt feature="Full Dashboard" description="Create an account to access your personalized dashboard, track progress, connect with mentors, and more." />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Connect with Mentors</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Find Investors</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Join Community</CardTitle>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>;
  }
  return <>
      <DashShell role="startup" tab={activeTab} onSelect={setActiveTab}>

          {/* Journey Tab */}
          {activeTab === "journey" &&
        <TabsContent value="journey" className="mt-0">
              <JourneyTab onSelect={setActiveTab} />
            </TabsContent>
        }

          {/* Calendar Tab */}
          {activeTab === "calendar" &&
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
                      <DropdownMenuItem onClick={() => setCreateSessionDialogOpen(true)} className="gap-2">
                        <Users className="h-4 w-4" />
                        <span>Mentoring Session</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          if (connectedInvestors.length === 0) {
                            toast({
                              title: 'No Connected Investors',
                              description: 'Connect with investors first to schedule pitch meetings',
                              variant: 'destructive'
                            });
                          } else {
                            setCreatePitchDialogOpen(true);
                          }
                        }}
                        className="gap-2"
                        disabled={connectedInvestors.length === 0}>
                        <Briefcase className="h-4 w-4" />
                        <span>Pitch Meeting</span>
                        {connectedInvestors.length > 0 &&
                          <Badge variant="secondary" className="ml-auto">{connectedInvestors.length}</Badge>
                        }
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
              userRole="startup"
              onItemClick={(item) => {
                if (item.type === 'event') {
                  setSelectedEvent(item);
                  setShowEventDetails(true);
                } else if ((item.type === 'session' || item.type === 'pitch') && item.meeting_link) {
                  window.open(item.meeting_link, '_blank');
                }
              }}
              filterTypes={['event', 'session', 'pitch', 'accelerator', 'booking']}
              onSelectedDateChange={setCalendarSelectedDate}
              sidePanel={
                <UpcomingFeed
                  events={upcomingEvents}
                  cohorts={openCohorts}
                  selectedDate={calendarSelectedDate}
                  onClearDate={() => setCalendarSelectedDate(undefined)}
                  onEventClick={(event) => {
                    setSelectedEvent(event);
                    setShowEventDetails(true);
                  }}
                  onCohortApply={(cohort) => {
                    setSelectedCohort({
                      cohort_id: cohort.id,
                      name: cohort.name,
                      description: cohort.description,
                      deadline: cohort.application_deadline,
                      funding: cohort.funding_per_startup,
                      equity: cohort.equity_percentage,
                      enrollment_fee: cohort.enrollment_fee,
                      industries: cohort.focus_industries,
                      accelerator_name: cohort.accelerator_profiles?.organization_name,
                      accelerator_logo: cohort.accelerator_profiles?.logo_url,
                    });
                    setShowApplicationDialog(true);
                  }}
                />
              }

            />
            </TabsContent>

        }


          {/* Profile Tab */}
          {activeTab === "profile" &&
        <TabsContent value="profile" className="space-y-4">
              <CompanyProfileManager />
            </TabsContent>
        }

          {/* Meetings Tab */}
          {activeTab === "meetings" && (
            <TabsContent value="meetings" className="space-y-4">
              <MeetingsConsole subtitle="Pitches, mentoring & live rooms — orchestrated in one stream." icon={Presentation} action={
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
                      <DropdownMenuItem onClick={() => setCreateSessionDialogOpen(true)} className="gap-2">
                        <Users className="h-4 w-4" />
                        <span>Mentoring Session</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          if (connectedInvestors.length === 0) {
                            toast({
                              title: 'No Connected Investors',
                              description: 'Connect with investors first to schedule pitch meetings',
                              variant: 'destructive',
                            });
                          } else {
                            setCreatePitchDialogOpen(true);
                          }
                        }}
                        className="gap-2"
                        disabled={connectedInvestors.length === 0}
                      >
                        <Briefcase className="h-4 w-4" />
                        <span>Pitch Meeting</span>
                        {connectedInvestors.length > 0 && (
                          <Badge variant="secondary" className="ml-auto">{connectedInvestors.length}</Badge>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCreateEventDialogOpen(true)} className="gap-2">
                        <CalendarIcon className="h-4 w-4" />
                        <span>Event</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
              } pitchSets={[{ meetings: pitchMeetings, viewerType: 'startup', onAccept: handleAcceptPitch, onReject: handleRejectPitch, onJoin: setActiveVideoUrl, onOutcomeChange: handleOutcomeChange, onOpenTranscript: openPitchTranscript }]} panels={{ incoming: (<MentorshipSection bareView="offers" onJoin={setActiveVideoUrl} onOpenTranscript={openMentorshipTranscript} onOfferHandled={fetchPitchMeetings} onSessionUpdated={fetchPitchMeetings} />), upcoming: (<><MentorshipSection bareView="active" onJoin={setActiveVideoUrl} onOpenTranscript={openMentorshipTranscript} onOfferHandled={fetchPitchMeetings} onSessionUpdated={fetchPitchMeetings} /><MentorshipSection bareView="upcoming" onJoin={setActiveVideoUrl} onOpenTranscript={openMentorshipTranscript} onOfferHandled={fetchPitchMeetings} onSessionUpdated={fetchPitchMeetings} /></>), past: (<MentorshipSection bareView="past" onJoin={setActiveVideoUrl} onOpenTranscript={openMentorshipTranscript} onOfferHandled={fetchPitchMeetings} onSessionUpdated={fetchPitchMeetings} />), }} />
            </TabsContent>
          )}

      </DashShell>
      {/* Video Meeting Dialog */}
      {activeVideoUrl &&
    <div className="fixed inset-0 z-50 bg-background">
          <div className="relative w-full h-full">
            <Button
          variant="outline"
          className="absolute top-4 right-4 z-10"
          onClick={() => setActiveVideoUrl(undefined)}>

              <X className="h-4 w-4 mr-2" />
              Leave Meeting
            </Button>
            <iframe
          src={activeVideoUrl}
          allow="camera; microphone; fullscreen; speaker; display-capture"
          className="w-full h-full" />

          </div>
        </div>
    }

      {/* Dialogs */}
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {
      setCreateEventDialogOpen(false);
    }} />
      <CreateSessionDialog open={createSessionDialogOpen} onOpenChange={setCreateSessionDialogOpen} onSessionCreated={() => {
      setCreateSessionDialogOpen(false);
    }} />
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {
      setShowEventDetails(false);
    }} />}
      {companyId && companyName &&
    <CreatePitchMeetingDialog
      open={createPitchDialogOpen}
      onOpenChange={setCreatePitchDialogOpen}
      companyId={companyId}
      companyName={companyName} />

    }
      <CohortApplicationDialog
        open={showApplicationDialog}
        onOpenChange={setShowApplicationDialog}
        cohortData={selectedCohort}
        onApplicationSubmitted={() => setShowApplicationDialog(false)}
      />
      <MeetingTranscriptDialog
        open={transcriptOpen}
        onOpenChange={setTranscriptOpen}
        meta={transcriptMeta}
      />
    </>;
};
export default Dashboard;
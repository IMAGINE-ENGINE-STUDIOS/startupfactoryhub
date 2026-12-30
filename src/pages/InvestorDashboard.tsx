import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useState, useEffect } from 'react';
import BookingsList from '@/components/BookingsList';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TabsContent } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Users, Calendar as CalendarIcon, Plus, Sparkles, Briefcase, Presentation, Video, ChevronDown } from 'lucide-react';


import UnifiedCalendar from '@/components/UnifiedCalendar';
import BookingLinkBar from '@/components/BookingLinkBar';
import UpcomingFeed from '@/components/UpcomingFeed';
import InvestorProfileView from '@/components/InvestorProfileView';
import VideoConferencing from '@/components/VideoConferencing';
import IgnitionTab from '@/components/dash/work/IgnitionTab';
import PortfolioTab from '@/components/dash/work/PortfolioTab';
import MeetingsConsole from '@/components/MeetingsConsole';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

import { CreateEventDialog } from '@/components/CreateEventDialog';
import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import CreateSessionDialog from '@/components/CreateSessionDialog';
import InvestorSchedulePitchDialog from '@/components/InvestorSchedulePitchDialog';
import { useEvents } from '@/hooks/useEvents';

export default function InvestorDashboard() {
  const [activeTab, setActiveTab] = useDashTab('investor');
  const [pitchMeetings, setPitchMeetings] = useState<any[]>([]);
  const [pendingPitchesCount, setPendingPitchesCount] = useState(0);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | undefined>();
  const [createSessionDialogOpen, setCreateSessionDialogOpen] = useState(false);
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [schedulePitchDialogOpen, setSchedulePitchDialogOpen] = useState(false);
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<Date | undefined>(undefined);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const {
    user
  } = useAuth();
  const {
    toast
  } = useToast();

  const {
    upcomingEvents
  } = useEvents();
  useEffect(() => {
    const pending = pitchMeetings.filter((m) => m.status === 'pending').length;
    setPendingPitchesCount(pending);
  }, [pitchMeetings]);
  useEffect(() => {
    if (user) {
      fetchPitchMeetings();
    }
  }, [user]);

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



  return <>
      <DashShell role="investor" tab={activeTab} onSelect={setActiveTab}>


          <TabsContent value="portfolio" className="mt-0">
            <PortfolioTab />
          </TabsContent>

          <TabsContent value="ignition-agreement" className="mt-0">
            <IgnitionTab />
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
            <InvestorProfileView />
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

      </DashShell>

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
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {
      setShowEventDetails(false);
    }} />}

    </>;
}
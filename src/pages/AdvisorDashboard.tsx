import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useState, useEffect } from 'react';
import CalendarBookingSettings from '@/components/CalendarBookingSettings';
import BookingsList from '@/components/BookingsList';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Calendar as CalendarIcon, User, Users, TrendingUp, Star, Clock, Plus, MapPin, MessageCircle, BarChart, Video } from 'lucide-react';

import { useProfileWithRole } from '@/hooks/useProfileWithRole';
import StartupProfileDialog from '@/components/StartupProfileDialog';
import UnifiedCalendar from '@/components/UnifiedCalendar';
import MeetingsConsole from '@/components/MeetingsConsole';
import MentorMeetingsSection from '@/components/MentorMeetingsSection';

import CreateAdvisorSessionDialog from '@/components/CreateAdvisorSessionDialog';
import { CreateEventDialog } from '@/components/CreateEventDialog';
import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import { useMentorDashboard } from '@/hooks/useMentorDashboard';
import { useEvents } from '@/hooks/useEvents';
import { format, parseISO } from 'date-fns';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import VideoConferencing from '@/components/VideoConferencing';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

export default function AdvisorDashboard() {
  
  const [mentorProfile, setMentorProfile] = useState<any>(null);
  const [selectedStartup, setSelectedStartup] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [createSessionDialogOpen, setCreateSessionDialogOpen] = useState(false);
  const [selectedMenteeId, setSelectedMenteeId] = useState<string | null>(null);
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [activeTab, setActiveTab] = useDashTab('advisor');
  const [activeVideoSession, setActiveVideoSession] = useState<any>(null);
  const {
    user
  } = useAuth();
  const {
    toast
  } = useToast();

  const {
    profile: profileWithRole
  } = useProfileWithRole();
  const {
    upcomingEvents
  } = useEvents();
  const {
    pendingRequests,
    activeMentees,
    pastMentees,
    todaySessions,
    loading: dashboardLoading,
    refetch
  } = useMentorDashboard();
  useEffect(() => {
    if (user) {
      fetchMentorProfile();
    }
  }, [user]);

  const fetchMentorProfile = async () => {
    if (!user) return;
    const {
      data,
      error
    } = await supabase.from('mentor_profiles').select('*').eq('user_id', user.id).single();
    if (!error && data) {
      setMentorProfile(data);
    }
  };
  const handleMentorshipRequest = async (requestId: string, action: 'accept' | 'decline') => {
    const {
      error
    } = await supabase.from('mentorship_relationships').update({
      status: action === 'accept' ? 'active' : 'declined',
      start_date: action === 'accept' ? new Date().toISOString() : null
    }).eq('id', requestId);
    if (error) {
      toast({
        title: "Error",
        description: `Failed to ${action} mentorship request`,
        variant: "destructive"
      });
      return;
    }
    toast({
      title: action === 'accept' ? "Request Accepted!" : "Request Declined",
      description: action === 'accept' ? "You can now schedule sessions with your new mentee." : "The mentorship request has been declined."
    });
    refetch();
  };
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };
  return <>
      <DashShell role="advisor" tab={activeTab} onSelect={setActiveTab}>

          <TabsContent value="meetings" className="space-y-4">
            <MeetingsConsole subtitle="Sessions, mentees & live rooms — all in one place." action={
<Button size="sm" onClick={() => setCreateSessionDialogOpen(true)} className="gap-1.5 h-9">
                  <Plus className="h-3.5 w-3.5" />
                  Schedule
                </Button>
            } panels={{ incoming: (<MentorMeetingsSection bareView="requests"
              onJoinMeeting={(_, sessionData) => setActiveVideoSession(sessionData)}
              activeMenteesCount={activeMentees.length}
              activeMentees={
                activeMentees.length > 0 ? (
                  <ScrollArea className="w-full">
                    <div className="flex gap-3 pb-2">
                      {activeMentees.map((mentee: any) => (
                        <div key={mentee.id} className="flex-shrink-0 w-[200px] p-3 rounded-[18px] border border-border bg-card shadow-sm">
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={mentee.mentee?.avatar_url} />
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {mentee.mentee?.full_name?.[0] || 'M'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{mentee.mentee?.full_name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{mentee.companies?.name || ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => {
                              setSelectedMenteeId(mentee.mentee_id);
                              setCreateSessionDialogOpen(true);
                            }}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              Book
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: mentee.mentee_id } }))}>
                              <MessageCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                ) : undefined
              }
            />), upcoming: (<>{todaySessions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-1">Today</p>
                {todaySessions.map((session: any) => (
                  <div key={session.id} className="flex items-center justify-between p-4 rounded-[18px] border border-border bg-card shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <Video className="h-4 w-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <h4 className="font-medium text-sm text-foreground truncate">
                          {session.companies?.name || session.mentee?.full_name || 'Session'}
                        </h4>
                        <p className="text-xs text-muted-foreground truncate">
                          {session.topic || 'Mentoring Session'} • {formatTime(session.scheduled_at)}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" className="gap-1.5 shrink-0" onClick={() => setActiveVideoSession(session)}>
                      <Video className="h-3.5 w-3.5" />
                      Join
                    </Button>
                  </div>
                ))}
              </div>
            )}<MentorMeetingsSection bareView="upcoming"
              onJoinMeeting={(_, sessionData) => setActiveVideoSession(sessionData)}
              activeMenteesCount={activeMentees.length}
              activeMentees={
                activeMentees.length > 0 ? (
                  <ScrollArea className="w-full">
                    <div className="flex gap-3 pb-2">
                      {activeMentees.map((mentee: any) => (
                        <div key={mentee.id} className="flex-shrink-0 w-[200px] p-3 rounded-[18px] border border-border bg-card shadow-sm">
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={mentee.mentee?.avatar_url} />
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {mentee.mentee?.full_name?.[0] || 'M'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{mentee.mentee?.full_name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{mentee.companies?.name || ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => {
                              setSelectedMenteeId(mentee.mentee_id);
                              setCreateSessionDialogOpen(true);
                            }}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              Book
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: mentee.mentee_id } }))}>
                              <MessageCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                ) : undefined
              }
            /><MentorMeetingsSection bareView="mentees"
              onJoinMeeting={(_, sessionData) => setActiveVideoSession(sessionData)}
              activeMenteesCount={activeMentees.length}
              activeMentees={
                activeMentees.length > 0 ? (
                  <ScrollArea className="w-full">
                    <div className="flex gap-3 pb-2">
                      {activeMentees.map((mentee: any) => (
                        <div key={mentee.id} className="flex-shrink-0 w-[200px] p-3 rounded-[18px] border border-border bg-card shadow-sm">
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={mentee.mentee?.avatar_url} />
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {mentee.mentee?.full_name?.[0] || 'M'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{mentee.mentee?.full_name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{mentee.companies?.name || ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => {
                              setSelectedMenteeId(mentee.mentee_id);
                              setCreateSessionDialogOpen(true);
                            }}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              Book
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: mentee.mentee_id } }))}>
                              <MessageCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                ) : undefined
              }
            /></>), sent: (<MentorMeetingsSection bareView="offer"
              onJoinMeeting={(_, sessionData) => setActiveVideoSession(sessionData)}
              activeMenteesCount={activeMentees.length}
              activeMentees={
                activeMentees.length > 0 ? (
                  <ScrollArea className="w-full">
                    <div className="flex gap-3 pb-2">
                      {activeMentees.map((mentee: any) => (
                        <div key={mentee.id} className="flex-shrink-0 w-[200px] p-3 rounded-[18px] border border-border bg-card shadow-sm">
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={mentee.mentee?.avatar_url} />
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {mentee.mentee?.full_name?.[0] || 'M'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{mentee.mentee?.full_name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{mentee.companies?.name || ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => {
                              setSelectedMenteeId(mentee.mentee_id);
                              setCreateSessionDialogOpen(true);
                            }}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              Book
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: mentee.mentee_id } }))}>
                              <MessageCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                ) : undefined
              }
            />), past: (<MentorMeetingsSection bareView="past"
              onJoinMeeting={(_, sessionData) => setActiveVideoSession(sessionData)}
              activeMenteesCount={activeMentees.length}
              activeMentees={
                activeMentees.length > 0 ? (
                  <ScrollArea className="w-full">
                    <div className="flex gap-3 pb-2">
                      {activeMentees.map((mentee: any) => (
                        <div key={mentee.id} className="flex-shrink-0 w-[200px] p-3 rounded-[18px] border border-border bg-card shadow-sm">
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={mentee.mentee?.avatar_url} />
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {mentee.mentee?.full_name?.[0] || 'M'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{mentee.mentee?.full_name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{mentee.companies?.name || ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={() => {
                              setSelectedMenteeId(mentee.mentee_id);
                              setCreateSessionDialogOpen(true);
                            }}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              Book
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => window.dispatchEvent(new CustomEvent('openFloatingChat', { detail: { userId: mentee.mentee_id } }))}>
                              <MessageCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                ) : undefined
              }
            />), }} />
          </TabsContent>

          <TabsContent value="calendar" className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 mb-4">
              <Button onClick={() => setCreateSessionDialogOpen(true)} variant="outline" data-tour="create-meeting" className="gap-2 w-full sm:w-auto">
                <CalendarIcon className="h-4 w-4" />
                <span className="sm:inline">Schedule Session</span>
              </Button>
              <Button onClick={() => setCreateEventDialogOpen(true)} data-tour="create-event" className="gap-2 w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                <span className="sm:inline">Create Event</span>
              </Button>
            </div>

            {/* Upcoming Events with Banners */}
            {upcomingEvents.length > 0 && <Card className="tech-card border-0">
                <CardHeader>
                  <CardTitle>Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="w-full">
                    <div className="flex gap-4 pb-4">
                      {upcomingEvents.slice(0, 6).map(event => <div key={event.id} className="group cursor-pointer flex-shrink-0 w-[300px] sm:w-[350px]" onClick={() => {
                    setSelectedEvent(event);
                    setShowEventDetails(true);
                  }}>
                          <div className="relative overflow-hidden rounded-lg border hover:border-primary transition-all">
                            {event.banner_url ? <img src={event.banner_url} alt={event.title} className="w-full h-48 object-cover group-hover:scale-105 transition-transform" /> : <div className="w-full h-48 bg-gradient-to-br from-purple-500/20 to-purple-500/5 flex items-center justify-center">
                                <CalendarIcon className="h-16 w-16 text-purple-500/30" />
                              </div>}
                            <div className="p-4 min-h-[120px] flex flex-col">
                              <h3 className="font-semibold mb-2 line-clamp-1">{event.title}</h3>
                              <div className="space-y-1 text-sm text-muted-foreground flex-1">
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  {format(parseISO(event.start_date), 'MMM d, h:mm a')}
                                </div>
                                {event.location && <div className="flex items-center gap-2">
                                    <MapPin className="h-3 w-3" />
                                    {event.location.startsWith('http') ? <a href={event.location} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline line-clamp-1" onClick={e => e.stopPropagation()}>
                                        {event.location}
                                      </a> : <span className="line-clamp-1">{event.location}</span>}
                                  </div>}
                                <div className="flex items-center gap-2">
                                  <Users className="h-3 w-3" />
                                  {event.attendees} attending
                                  {event.max_attendees && ` / ${event.max_attendees}`}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>)}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                </CardContent>
              </Card>}
            
            <UnifiedCalendar showCreateButton={false} userRole="advisor" onItemClick={item => {
            if (item.type === 'event') {
              setSelectedEvent(item);
              setShowEventDetails(true);
            } else if (item.type === 'session' && item.meeting_link) {
              setActiveVideoSession(item);
            }
          }} filterTypes={['event', 'session', 'availability', 'accelerator', 'booking']} />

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

      </DashShell>

      <StartupProfileDialog company={selectedStartup} open={dialogOpen} onOpenChange={setDialogOpen} />


      {/* Video Conferencing Dialog */}
      <Dialog open={!!activeVideoSession} onOpenChange={open => !open && setActiveVideoSession(null)}>
        <DialogContent className="max-w-6xl h-[90vh] p-0">
          {activeVideoSession && <VideoConferencing roomUrl={activeVideoSession.meeting_link} userId={user?.id} hostId={activeVideoSession.host_id || activeVideoSession.mentor_id} userName={profileWithRole?.full_name || user?.email || 'User'} meetingTitle={activeVideoSession.topic || 'Mentoring Session'} onLeave={() => setActiveVideoSession(null)} />}
        </DialogContent>
      </Dialog>

      <CreateAdvisorSessionDialog 
        open={createSessionDialogOpen} 
        onOpenChange={(open) => {
          setCreateSessionDialogOpen(open);
          if (!open) setSelectedMenteeId(null);
        }}
        onSessionCreated={() => {
          setCreateSessionDialogOpen(false);
          setSelectedMenteeId(null);
          refetch();
        }}
        preSelectedMenteeId={selectedMenteeId || undefined}
      />
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {
      setCreateEventDialogOpen(false);
    }} />
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {
      setShowEventDetails(false);
    }} />}
    </>;
}
import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import NvidiaInceptionCard from '@/components/NvidiaInceptionCard';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import MeetingsConsole from '@/components/MeetingsConsole';


import UnifiedCalendar from '@/components/UnifiedCalendar';
import CalendarBookingSettings from '@/components/CalendarBookingSettings';
import BookingsList from '@/components/BookingsList';
import StudentProfileView from '@/components/StudentProfileView';

import CreateSessionDialog from '@/components/CreateSessionDialog';
import { CreateEventDialog } from '@/components/CreateEventDialog';
import { EventDetailsDialog } from '@/components/EventDetailsDialog';
import { CohortApplicationDialog } from '@/components/accelerator/CohortApplicationDialog';
import { Calendar as CalendarIcon, Plus, Clock, MapPin, Users, Rocket, ExternalLink } from 'lucide-react';
import { useEvents } from '@/hooks/useEvents';
import { format, parseISO } from 'date-fns';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { getIndustryLabel } from '@/lib/constants';
export default function StudentDashboard() {
  const [createSessionDialogOpen, setCreateSessionDialogOpen] = useState(false);
  const [createEventDialogOpen, setCreateEventDialogOpen] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [openCohorts, setOpenCohorts] = useState<any[]>([]);
  const [selectedCohort, setSelectedCohort] = useState<any>(null);
  const [showApplicationDialog, setShowApplicationDialog] = useState(false);
  const [activeTab, setActiveTab] = useDashTab('student');
  const { upcomingEvents } = useEvents();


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

  return <>
      <DashShell role="student" tab={activeTab} onSelect={setActiveTab}>

          <TabsContent value="meetings" className="space-y-4">
            <MeetingsConsole subtitle="Join live rooms and upcoming sessions." />
          </TabsContent>

          <TabsContent value="profile" className="space-y-4">
            <StudentProfileView />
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
                              <div className="w-full h-48 bg-gradient-to-br from-purple-500/20 to-purple-500/5 flex items-center justify-center">
                                <CalendarIcon className="h-16 w-16 text-purple-500/30" />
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
                                    {event.location.startsWith('http') ? (
                                      <a 
                                        href={event.location}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline line-clamp-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {event.location}
                                      </a>
                                    ) : (
                                      <span className="line-clamp-1">{event.location}</span>
                                    )}
                                  </div>
                                )}
                                <div className="flex items-center gap-2">
                                  <Users className="h-3 w-3" />
                                  {event.attendees} attending
                                  {event.max_attendees && ` / ${event.max_attendees}`}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                </CardContent>
              </Card>}

            {/* Upcoming Accelerator Programs */}
            {(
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
                      {openCohorts.map(cohort => {
                        const spotsLeft = (cohort.max_startups || 0) - (cohort.current_startups || 0);
                        return (
                          <div key={cohort.id} className="flex-shrink-0 w-[320px] sm:w-[380px]">
                            <div className="rounded-lg border hover:border-emerald-500/50 transition-all p-4 space-y-3 h-full flex flex-col">
                              <div className="flex items-start gap-3">
                                {cohort.accelerator_profiles?.logo_url ? (
                                  <img src={cohort.accelerator_profiles.logo_url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                                ) : (
                                  <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                                    <Rocket className="h-5 w-5 text-emerald-500" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <h3 className="font-semibold line-clamp-1">{cohort.name}</h3>
                                  <p className="text-xs text-muted-foreground line-clamp-1">
                                    {cohort.accelerator_profiles?.organization_name}
                                  </p>
                                </div>
                              </div>

                              {cohort.description && (
                                <p className="text-xs text-muted-foreground line-clamp-2">{cohort.description}</p>
                              )}

                              <div className="space-y-1 text-xs text-muted-foreground">
                                {cohort.start_date && (
                                  <div className="flex items-center gap-2">
                                    <CalendarIcon className="h-3 w-3" />
                                    Starts: {format(parseISO(cohort.start_date), 'MMM d, yyyy')}
                                  </div>
                                )}
                                {cohort.application_deadline && (
                                  <div className="flex items-center gap-2">
                                    <Clock className="h-3 w-3 text-orange-500" />
                                    Deadline: {format(parseISO(cohort.application_deadline), 'MMM d, yyyy')}
                                  </div>
                                )}
                                {cohort.max_startups && (
                                  <div className="flex items-center gap-2">
                                    <Users className="h-3 w-3" />
                                    {spotsLeft > 0 ? `${spotsLeft} spots left` : 'Full'}
                                  </div>
                                )}
                              </div>

                              {cohort.focus_industries && cohort.focus_industries.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {cohort.focus_industries.slice(0, 3).map((ind: string) => (
                                    <Badge key={ind} variant="outline" className="text-[10px] px-1.5 py-0">
                                      {getIndustryLabel(ind)}
                                    </Badge>
                                  ))}
                                  {cohort.focus_industries.length > 3 && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      +{cohort.focus_industries.length - 3}
                                    </Badge>
                                  )}
                                </div>
                              )}

                              <div className="flex gap-2 mt-auto pt-2">
                                <Button
                                  size="sm"
                                  className="flex-1 gap-1"
                                  onClick={() => {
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
                                >
                                  <Rocket className="h-3 w-3" />
                                  Apply
                                </Button>
                                {cohort.accelerator_profiles?.external_link && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => window.open(cohort.accelerator_profiles.external_link, '_blank')}
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}
            
            <UnifiedCalendar 
              showCreateButton={false} 
              userRole="student"
              onItemClick={item => {
                if (item.type === 'event') {
                  setSelectedEvent(item);
                  setShowEventDetails(true);
                }
              }} 
              filterTypes={['event', 'session', 'availability', 'accelerator']} 
            />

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

      <CreateSessionDialog open={createSessionDialogOpen} onOpenChange={setCreateSessionDialogOpen} onSessionCreated={() => {}} />
      <CreateEventDialog open={createEventDialogOpen} onOpenChange={setCreateEventDialogOpen} onEventCreated={() => {
      setCreateEventDialogOpen(false);
    }} />
      {selectedEvent && <EventDetailsDialog event={selectedEvent} open={showEventDetails} onOpenChange={setShowEventDetails} onEventUpdated={() => {
      setShowEventDetails(false);
    }} />}
      <CohortApplicationDialog
        open={showApplicationDialog}
        onOpenChange={setShowApplicationDialog}
        cohortData={selectedCohort}
        onApplicationSubmitted={() => setShowApplicationDialog(false)}
      />
    </>;
}
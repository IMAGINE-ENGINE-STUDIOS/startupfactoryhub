import { useState, useEffect, useMemo } from 'react';
import { fetchPeople } from '@/lib/people';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useEventText } from '@/translations/eventWindows';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Calendar, MapPin, Users, Clock, UserPlus, Check, X, Video, Pencil, ExternalLink, Copy, Link as LinkIcon, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import VideoConferencing from './VideoConferencing';
import { EditEventDialog } from './EditEventDialog';
import { ExternalRegistrationsViewer } from './ExternalRegistrationsViewer';
import { es as esLocale } from 'date-fns/locale';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMembershipPrompt } from '@/features/basic-plan/components/MembershipGate';

interface Event {
  id: string;
  title: string;
  description: string;
  banner_url: string | null;
  start_date: string;
  end_date: string;
  location: string | null;
  meeting_room_url?: string | null;
  organizer_id: string;
  max_attendees: number | null;
  external_registration_url?: string | null;
  ticket_price_cents?: number;
  is_paid?: boolean;
  profiles?: {
    full_name: string;
  };
  attendees?: number;
}

interface EventDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: Event;
  onEventUpdated: () => void;
}

export function EventDetailsDialog({ open, onOpenChange, event, onEventUpdated }: EventDetailsDialogProps) {
  const { language } = useLanguage();
  const [userStatus, setUserStatus] = useState<string | null>(null);
  const { requireMembership, dialog: membershipDialog } = useMembershipPrompt('Events, conferences & pitch nights');
  const [attendees, setAttendees] = useState<any[]>([]);
  const [organizer, setOrganizer] = useState<string | null>(null);
  const organizerName = organizer || event.profiles?.full_name;
  const [registrationCount, setRegistrationCount] = useState(0);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [externalEmails, setExternalEmails] = useState('');
  const [showVideo, setShowVideo] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [persistentRoomUrl, setPersistentRoomUrl] = useState<string | null>(event.meeting_room_url || null);
  const [hasPaidTicket, setHasPaidTicket] = useState(false);
  const [buyingTicket, setBuyingTicket] = useState(false);
  const { user } = useAuth();
  const t = useEventText();
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      fetchUserStatus();
      fetchAttendees();
      fetchUserProfile();
      fetchEventRoomUrl();
      if (event.is_paid && event.ticket_price_cents && event.ticket_price_cents > 0) {
        checkTicketPayment();
      }
      if (user?.id === event.organizer_id) {
        fetchAllUsers();
      }
    }
  }, [open, event.id]);

  const checkTicketPayment = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('event_payments')
      .select('id')
      .eq('event_id', event.id)
      .eq('user_id', user.id)
      .eq('payment_status', 'paid')
      .maybeSingle();
    setHasPaidTicket(!!data);
  };

  const handleBuyTicket = async () => {
    if (!user) return;
    setBuyingTicket(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-event-payment', {
        body: { eventId: event.id }
      });
      if (error) throw error;
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      toast({ title: t("Payment error"), description: err.message || t('Failed to start payment'), variant: 'destructive' });
    } finally {
      setBuyingTicket(false);
    }
  };

  // Fetch the persistent room URL from database
  const fetchEventRoomUrl = async () => {
    const { data } = await supabase
      .from('events')
      .select('meeting_room_url')
      .eq('id', event.id)
      .single();
    
    if (data?.meeting_room_url) {
      setPersistentRoomUrl(data.meeting_room_url);
    }
  };

  // Save new room URL to database when first person creates it
  const saveRoomUrl = async (roomUrl: string) => {
    const { error } = await supabase
      .from('events')
      .update({ meeting_room_url: roomUrl } as any)
      .eq('id', event.id);
    
    if (!error) {
      setPersistentRoomUrl(roomUrl);
      console.log('Saved persistent room URL to database:', roomUrl);
    } else {
      console.error('Failed to save room URL:', error);
    }
  };

  const fetchUserProfile = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', user.id)
      .single();
    setUserProfile(data);
  };

  const fetchUserStatus = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('event_attendees')
      .select('status')
      .eq('event_id', event.id)
      .eq('user_id', user.id)
      .maybeSingle();

    setUserStatus(data?.status || null);
  };

  const fetchAttendees = async () => {
    const { data } = await supabase
      .from('event_attendees')
      .select('*')
      .eq('event_id', event.id)
      .eq('status', 'going');

    const people = await fetchPeople([...(data || []).map((a) => a.user_id), event.organizer_id]);
    setAttendees((data || []).map((a) => ({ ...a, profiles: people.get(a.user_id) })));
    setOrganizer(people.get(event.organizer_id)?.full_name || null);

    // True registration total (external registrations + platform attendees)
    // via the count-only RPC: registration rows are organizer-only under
    // RLS, so counting the tables directly reads as zero for everyone else.
    const { data: regTotal } = await supabase.rpc('event_registration_count', {
      p_event_id: event.id,
    });
    if (typeof regTotal === 'number') setRegistrationCount(regTotal);
  };

  const fetchAllUsers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .neq('user_id', event.organizer_id);

    setAllUsers(data || []);
  };

  const updateAttendance = async (status: 'going' | 'maybe' | 'declined') => {
    if (!user) return;
    if (!requireMembership()) return;

    const { error } = await supabase
      .from('event_attendees')
      .upsert({
        event_id: event.id,
        user_id: user.id,
        status
      }, { onConflict: 'event_id,user_id' });

    if (error) {
      toast({ title: t("Failed to update attendance"), variant: 'destructive' });
      return;
    }

    setUserStatus(status);
    fetchAttendees();
    onEventUpdated();
    toast({ title: t('Your answer is saved') });
  };

  const inviteUser = async () => {
    if (!selectedUser || !user) return;

    const { error } = await supabase
      .from('event_invites')
      .insert({
        event_id: event.id,
        inviter_id: user.id,
        invitee_id: selectedUser
      });

    if (error) {
      if (error.code === '23505') {
        toast({ title: t("User already invited"), variant: 'destructive' });
      } else {
        toast({ title: t("Failed to send invite"), variant: 'destructive' });
      }
      return;
    }

    toast({ title: t("Invite sent!") });
    setSelectedUser('');
  };

  const when = (iso: string, pattern: string) => format(parseISO(iso), pattern, language === 'es' ? { locale: esLocale } : undefined);
  const day = (iso: string) => when(iso, language === 'es' ? "EEEE, d 'de' MMMM 'de' yyyy" : 'EEEE, MMMM d, yyyy');
  const hour = (iso: string) => when(iso, 'p');

  const isOrganizer = user?.id === event.organizer_id;
  const isFull = event.max_attendees && registrationCount >= event.max_attendees;
  const isOnlineEvent = event.location?.match(/live-video|whereby\.com/);
  
  const timeData = useMemo(() => {
    const eventStartDate = new Date(event.start_date);
    const eventEndDate = new Date(event.end_date);
    const now = new Date();
    const isWithin15Min = eventStartDate.getTime() - now.getTime() < 15 * 60 * 1000 && eventStartDate.getTime() > now.getTime();
    const hasStarted = eventStartDate.getTime() <= now.getTime();
    const hasEnded = eventEndDate.getTime() < now.getTime();
    
    return { isWithin15Min, hasStarted, hasEnded };
  }, [event.start_date, event.end_date]);

  const { isWithin15Min, hasStarted, hasEnded } = timeData;

  const handleJoinEvent = async () => {
    // If meeting_room_url is an internal portal route, navigate there
    if (persistentRoomUrl?.startsWith('/') || persistentRoomUrl?.includes('/artemis-watch-party')) {
      const url = persistentRoomUrl.startsWith('/') ? persistentRoomUrl : new URL(persistentRoomUrl).pathname;
      window.location.href = url;
      return;
    }
    
    if (!event.location) {
      toast({ 
        title: t("No video link available"), 
        description: t("This event does not have a video call link."),
        variant: 'destructive' 
      });
      return;
    }
    
    setShowVideo(true);
    await new Promise(resolve => setTimeout(resolve, 300));
  };

  if (showVideo && isOnlineEvent && event.location) {
    return (
      <Dialog open={open} onOpenChange={(open) => {
        if (!open) {
          setShowVideo(false);
          onOpenChange(false);
        }
      }}>
        <DialogContent className="max-w-5xl h-[90vh] p-0">
          <VideoConferencing
            roomUrl={event.location}
            persistentRoomUrl={persistentRoomUrl || undefined}
            userId={user?.id}
            hostId={event.organizer_id}
            userName={userProfile?.full_name || 'User'}
            meetingTitle={event.title}
            autoJoin={true}
            eventId={event.id}
            onRoomCreated={saveRoomUrl}
            onLeave={() => {
              setShowVideo(false);
              onOpenChange(false);
            }}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      {membershipDialog}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto overflow-x-hidden break-words" style={{ wordBreak: 'break-word' }}>
          <DialogHeader className="flex flex-row flex-wrap items-center gap-3 space-y-0 pr-10 text-left">
            <DialogTitle className="min-w-0 text-2xl leading-tight">{event.title}</DialogTitle>
            {isOrganizer && (
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setShowEditDialog(true)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                {t('Edit event')}
              </Button>
            )}
          </DialogHeader>

        <div className="space-y-6">
          {/* Banner */}
          {event.banner_url && (
            <img
              src={event.banner_url}
              alt={event.title}
              className="w-full h-64 object-cover rounded-lg"
            />
          )}

          {/* When, where and how many */}
          <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            {event.start_date && (
              <div className="flex items-center gap-3 bg-card p-4">
                <Calendar className="h-5 w-5 shrink-0 text-accent" />
                <span className="first-letter:uppercase">{day(event.start_date)}</span>
              </div>
            )}
            {event.start_date && event.end_date && (
              <div className="flex items-center gap-3 bg-card p-4 tabular-nums">
                <Clock className="h-5 w-5 shrink-0 text-accent" />
                <span>{hour(event.start_date)} – {hour(event.end_date)}</span>
              </div>
            )}
            {event.location && (
              <div className="flex min-w-0 items-center gap-3 bg-card p-4">
                <MapPin className="h-5 w-5 shrink-0 text-accent" />
                {isOnlineEvent ? (
                  <span>{t('Online')}</span>
                ) : event.location.startsWith('http') ? (
                  <a href={event.location} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-accent underline underline-offset-4">
                    {event.location.replace(/^https?:\/\//, '')}
                  </a>
                ) : (
                  <span className="min-w-0">{event.location}</span>
                )}
              </div>
            )}
            <div className="flex items-center gap-3 bg-card p-4 tabular-nums">
              <Users className="h-5 w-5 shrink-0 text-accent" />
              <span>
                {event.max_attendees
                  ? t('{n} registered of {m}', { n: registrationCount, m: event.max_attendees })
                  : t('{n} registered', { n: registrationCount })}
              </span>
            </div>
          </dl>

          {/* Description */}
          {event.description && (
            <div>
              <h3 className="font-semibold mb-2">{t("About This Event")}</h3>
              <p className="text-muted-foreground whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {/* Organizer */}
          <div>
            <h3 className="font-semibold mb-2">{t("Organized By")}</h3>
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary/10">
                  {organizerName?.charAt(0) || 'U'}
                </AvatarFallback>
              </Avatar>
              <span>{organizerName || t('Anonymous')}</span>
            </div>
          </div>

          {/* Attendees */}
          {attendees.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">{t('Platform attendees')} ({attendees.length})</h3>
              <div className="grid grid-cols-2 gap-2">
                {attendees.slice(0, 8).map(attendee => (
                  <div key={attendee.id} className="flex items-center gap-2">
                    <Avatar className="h-6 w-6">
                      <AvatarFallback className="bg-primary/10 text-xs">
                        {attendee.profiles?.full_name?.charAt(0) || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm">{attendee.profiles?.full_name || t('Anonymous')}</span>
                  </div>
                ))}
              </div>
              {attendees.length > 8 && (
                <p className="text-sm text-muted-foreground mt-2">
                  {t('And {n} more', { n: attendees.length - 8 })}
                </p>
              )}
            </div>
          )}

          {/* Share Registration Link (Organizer Only) */}
          {isOrganizer && (
            <div className="pt-4 border-t">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <LinkIcon className="h-4 w-4" />
                {t("Share Event Registration")}
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={`https://startupfactoryhub.com/events/${event.id}/register`}
                  className="flex-1 px-3 py-2 text-sm bg-background rounded-md border border-input min-w-0"
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`https://startupfactoryhub.com/events/${event.id}/register`);
                    toast({ title: t("Link copied!"), description: t("Share this link for external registrations.") });
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  {t("Copy")}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {t("Anyone with this link can register for your event without an account")}
              </p>
            </div>
          )}

          {/* External Registrations Viewer (Organizer Only) */}
          {isOrganizer && (
            <div className="pt-4 border-t">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Users className="h-4 w-4" />
                {t("External Registrations")}
              </h3>
              <ExternalRegistrationsViewer eventId={event.id} eventTitle={event.title} />
            </div>
          )}

          {/* Invite Users (Organizer Only) */}
          {isOrganizer && allUsers.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">{t("Invite People")}</h3>
              <div className="flex gap-2">
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder={t("Select a user to invite")} />
                  </SelectTrigger>
                  <SelectContent>
                    {allUsers.map(u => (
                      <SelectItem key={u.user_id} value={u.user_id}>
                        {u.full_name || t('Anonymous')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={inviteUser} disabled={!selectedUser}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  {t("Invite")}
                </Button>
              </div>
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={externalEmails}
                  onChange={(e) => setExternalEmails(e.target.value)}
                  placeholder={t("Invite people outside the platform: emails, comma separated")}
                  className="flex-1 px-3 py-2 text-sm bg-background rounded-md border border-input min-w-0"
                />
                <Button
                  variant="outline"
                  disabled={!externalEmails.trim()}
                  onClick={() => {
                    const emails = externalEmails.split(/[\s,;]+/).filter(e => /.+@.+\..+/.test(e));
                    if (!emails.length) { toast({ title: t("Enter at least one valid email"), variant: 'destructive' }); return; }
                    const link = `https://startupfactoryhub.com/events/${event.id}/register`;
                    const subject = encodeURIComponent(`You're invited: ${event.title}`);
                    const body = encodeURIComponent(`You're invited to ${event.title} on ${format(parseISO(event.start_date), 'PPP p')}.\n\nRegister here (no account needed): ${link}`);
                    window.location.href = `mailto:?bcc=${emails.join(',')}&subject=${subject}&body=${body}`;
                    setExternalEmails('');
                  }}
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  {t("Email invite")}
                </Button>
              </div>
            </div>
          )}

          {/* Online Event Join Button */}
          {isOnlineEvent && user && (userStatus === 'going' || isOrganizer) && !hasEnded && (
            <div className="pt-4 border-t space-y-4">
              {isOrganizer && (
                <p className="text-sm text-muted-foreground">
                  {t('You can start the meeting anytime. Attendees join the same room.')}
                </p>
              )}
              <Button
                onClick={handleJoinEvent}
                disabled={!isWithin15Min && !hasStarted && !isOrganizer}
                className="w-full gap-2"
                size="lg"
              >
                <Video className="h-5 w-5" />
                {t(isOrganizer ? t("Start Meeting") : hasStarted || isWithin15Min ? t("Join Meeting Now") : 'Join Meeting (Opens 15 min before)')}
              </Button>
            </div>
          )}
          
          {/* Past Event Message */}
          {isOnlineEvent && hasEnded && (
            <div className="pt-4 border-t">
              <div className="p-4 bg-muted border border-border rounded-lg">
                <p className="text-sm text-muted-foreground text-center">
                  {t("This event has ended. The video meeting is no longer available.")}
                </p>
              </div>
            </div>
          )}
          
          {/* External Registration Link */}
          {event.external_registration_url && (
            <div className="pt-4 border-t">
              <a
                href={event.external_registration_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-foreground"
              >
                <ExternalLink className="h-5 w-5" />
                {t('Register on {n}', { n: (() => {
                  try {
                    const url = new URL(event.external_registration_url);
                    const hostname = url.hostname.replace('www.', '');
                    if (hostname.includes('eventbrite')) return 'Eventbrite';
                    if (hostname.includes('lu.ma')) return 'Luma';
                    if (hostname.includes('meetup')) return 'Meetup';
                    if (hostname.includes('zoom')) return 'Zoom';
                    if (hostname.includes('forms.google')) return 'Google Forms';
                    return hostname.split('.')[0].charAt(0).toUpperCase() + hostname.split('.')[0].slice(1);
                  } catch {
                    return t('External Site');
                  }
                })() })}
              </a>
              <p className="text-xs text-muted-foreground text-center mt-2">
                {t("You'll be redirected to an external registration page")}
              </p>
            </div>
          )}

          {/* Paid Event Ticket Section */}
          {!event.external_registration_url && event.is_paid && event.ticket_price_cents && event.ticket_price_cents > 0 && user && !isOrganizer && !hasPaidTicket && (
            <div className="pt-4 border-t space-y-3">
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm font-medium mb-1">{t("Ticket Price")}</p>
                <p className="text-lg font-bold">
                  ${(event.ticket_price_cents / 100).toFixed(2)}
                </p>
              </div>
              <Button
                onClick={handleBuyTicket}
                disabled={buyingTicket || (!!isFull)}
                className="w-full"
                size="lg"
              >
                {buyingTicket ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("Processing...")}
                  </>
                ) : isFull ? (
                  t('Event Full')
                ) : (
                  t('Buy ticket, {n}', { n: `$${(event.ticket_price_cents / 100).toFixed(2)}` })
                )}
              </Button>
            </div>
          )}

          {/* Action Buttons - Show for free events OR if user already paid */}
          {user && !isOrganizer && (!event.is_paid || hasPaidTicket) && (
            <div className="flex gap-2 pt-4 border-t">
              <Button
                onClick={() => updateAttendance('going')}
                variant={userStatus === 'going' ? 'default' : 'outline'}
                className="flex-1"
                disabled={isFull && userStatus !== 'going'}
              >
                <Check className="h-4 w-4 mr-2" />
                {isFull && userStatus !== 'going' ? t('Event Full') : t('Going')}
              </Button>
              <Button
                onClick={() => updateAttendance('maybe')}
                variant={userStatus === 'maybe' ? 'default' : 'outline'}
                className="flex-1"
              >
                {t("Maybe")}
              </Button>
              <Button
                onClick={() => updateAttendance('declined')}
                variant={userStatus === 'declined' ? 'default' : 'outline'}
                className="flex-1"
              >
                <X className="h-4 w-4 mr-2" />
                {t("Can't Go")}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
    
    {isOrganizer && (
      <EditEventDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        onEventUpdated={() => {
          setShowEditDialog(false);
          onEventUpdated();
        }}
        event={event}
      />
    )}
    </>
  );
}
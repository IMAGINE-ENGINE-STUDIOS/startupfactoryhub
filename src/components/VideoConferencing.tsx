import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Video, Loader2 } from 'lucide-react';
import { toLiveVideoPath } from '@/lib/meetingLinks';

interface VideoConferencingProps {
  roomUrl?: string;
  persistentRoomUrl?: string; // Stored room URL from database
  userId?: string;
  hostId?: string;
  userName?: string;
  meetingTitle?: string;
  onLeave?: () => void;
  onRoomCreated?: (url: string) => void; // Callback when new room is created
  autoJoin?: boolean;
  eventId?: string;
}

const isValidMeetingUrl = (url?: string): boolean => !!toLiveVideoPath(url);

export default function VideoConferencing({
  roomUrl,
  persistentRoomUrl,
  userId,
  hostId,
  userName = 'User',
  meetingTitle,
  onLeave,
  onRoomCreated,
  autoJoin = false,
  eventId
}: VideoConferencingProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [activeRoomUrl, setActiveRoomUrl] = useState(persistentRoomUrl || roomUrl);

  const openInNewTab = (url: string) => {
    const path = toLiveVideoPath(url) || '/live-video';
    window.open(`${window.location.origin}${path}`, '_blank', 'noopener,noreferrer');
  };

  const handleJoin = async () => {
    setIsLoading(true);

    // Check if we already have a valid persistent room URL
    const existing = isValidMeetingUrl(persistentRoomUrl) ? persistentRoomUrl : isValidMeetingUrl(roomUrl) ? roomUrl : undefined;
    if (existing) {
      setActiveRoomUrl(existing);
      openInNewTab(existing);
      setIsLoading(false);
      return;
    }

    // Startup Factory Hub live video room (no external meeting provider).
    // The room slug is derived from the event/meeting; the event organizer
    // (hostId) hosts, falling back to the current user.
    try {
      const titleSlug = meetingTitle ? meetingTitle.substring(0, 15).replace(/\s+/g, '-').toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
      const slug = eventId ? `event-${eventId}` : titleSlug ? `meet-${titleSlug}` : `room-${Date.now().toString(36)}`;
      const host = hostId || userId;
      const liveLink = `https://startupfactoryhub.com/live-video?room=${slug}${host ? `&host=${host}` : ''}`;
      setActiveRoomUrl(liveLink);
      openInNewTab(liveLink);

      // Notify parent to save the new room URL to database
      if (onRoomCreated) {
        onRoomCreated(liveLink);
      }
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Failed to create meeting room. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };




  return (
    <Card className="relative overflow-hidden bg-secondary/5 h-full flex flex-col">
      <div className="flex-1 relative rounded-lg overflow-hidden" style={{ minHeight: '300px' }}>
        {/* Loading State */}
        {isLoading &&
        <div className="absolute inset-0 flex items-center justify-center bg-background/95 z-10">
            <div className="text-center space-y-4">
              <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
              <p className="text-lg font-semibold">Connecting to meeting...</p>
            </div>
          </div>
        }

        {/* Join / Re-join State */}
        {!isLoading &&
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/5 to-primary/10">
            <div className="text-center space-y-6 p-8">
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full"></div>
                <Video className="h-24 w-24 mx-auto text-primary relative z-10" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold">
                  {activeRoomUrl ? 'Meeting Ready' : 'Ready to Join?'}
                </h3>
                <p className="text-muted-foreground max-w-md">
                  {meetingTitle || 'Video Meeting'}
                </p>
                {userName &&
              <p className="text-sm text-muted-foreground">
                    Joining as: <span className="font-medium text-foreground">{userName}</span>
                  </p>
              }
                {activeRoomUrl &&
              <p className="text-xs text-muted-foreground">
                    The meeting opened in a new tab
                  </p>
              }
              </div>
              <div className="flex flex-col gap-3 items-center">
                <Button size="lg" onClick={handleJoin} className="gap-2 px-8">
                  <Video className="h-5 w-5" />
                  {activeRoomUrl ? 'join Meeting' : 'Join Video Call'}
                </Button>
                {activeRoomUrl



              }
              </div>
            </div>
          </div>
        }
      </div>
    </Card>);

}
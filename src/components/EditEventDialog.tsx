import { prepareImageForUpload } from '@/lib/upload/prepareImage';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useEventText } from '@/translations/eventWindows';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Upload, Loader2, ExternalLink } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { format } from 'date-fns';

interface EditEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEventUpdated: () => void;
  event: {
    id: string;
    title: string;
    description: string | null;
    location: string | null;
    start_date: string;
    end_date: string;
    max_attendees: number | null;
    banner_url: string | null;
    external_registration_url?: string | null;
  } | null;
}

export function EditEventDialog({ open, onOpenChange, onEventUpdated, event }: EditEventDialogProps) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isOnlineEvent, setIsOnlineEvent] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    location: '',
    start_date: '',
    start_time: '',
    end_date: '',
    end_time: '',
    max_attendees: '',
    banner_url: '',
    external_registration_url: '',
  });
  const { user } = useAuth();
  const t = useEventText();
  const { toast } = useToast();

  useEffect(() => {
    if (event) {
      const startDate = new Date(event.start_date);
      const endDate = new Date(event.end_date);
      
      setFormData({
        title: event.title,
        description: event.description || '',
        location: event.location || '',
        start_date: format(startDate, 'yyyy-MM-dd'),
        start_time: format(startDate, 'HH:mm'),
        end_date: format(endDate, 'yyyy-MM-dd'),
        end_time: format(endDate, 'HH:mm'),
        max_attendees: event.max_attendees?.toString() || '',
        banner_url: event.banner_url || '',
        external_registration_url: event.external_registration_url || '',
      });
      
      setIsOnlineEvent(!!event.location?.match(/live-video|whereby\.com/));
    }
  }, [event]);

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !user) return;

    setUploading(true);
    try {
      const file = await prepareImageForUpload(rawFile);
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('event-banners')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('event-banners')
        .getPublicUrl(fileName);

      setFormData(prev => ({ ...prev, banner_url: publicUrl }));
      toast({ title: t("Banner uploaded successfully!") });
    } catch (error) {
      console.error('Error uploading banner:', error);
      toast({ title: t("Failed to upload banner"), variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !event) return;

    setLoading(true);
    try {
      const startDateTime = new Date(`${formData.start_date}T${formData.start_time}`);
      const endDateTime = new Date(`${formData.end_date}T${formData.end_time}`);

      // Validate end date is after start date
      if (endDateTime <= startDateTime) {
        toast({ 
          title: t("Invalid dates"), 
          description: t("End date and time must be after start date and time."),
          variant: 'destructive' 
        });
        setLoading(false);
        return;
      }

      let meetingLocation = formData.location;
      const wasOnline = event.location?.match(/live-video|whereby\.com/);
      const nowOnline = isOnlineEvent;
      const originalEndDate = new Date(event.end_date);
      const now = new Date();

      // Check if room might be expired (original end date was in the past)
      const roomMightBeExpired = wasOnline && originalEndDate < now;
      // Check if new end date is in the future
      const newEndDateIsFuture = endDateTime > now;

      // Handle online event scenarios (Startup Factory Hub live video links)
      const titleSlug = formData.title.substring(0, 20).replace(/\s+/g, '-').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'event';
      const newLiveLink = `https://startupfactoryhub.com/live-video?room=evt-${titleSlug}-${crypto.randomUUID().slice(0, 8)}&host=${user.id}`;
      if (nowOnline && !wasOnline) {
        // Changed from physical to online - create new room
        meetingLocation = newLiveLink;
        toast({
          title: t("Video room created!"),
          description: t("Meeting link has been generated."),
        });
      } else if (!nowOnline && wasOnline) {
        // Changed from online to physical - clear live video link
        meetingLocation = formData.location;
      } else if (nowOnline && wasOnline && roomMightBeExpired && newEndDateIsFuture) {
        // Room expired but end date extended to future - regenerate room
        meetingLocation = newLiveLink;
        toast({
          title: t("Video room regenerated!"),
          description: 'A new meeting link has been created since the previous one expired.',
        });
      } else if (nowOnline && wasOnline) {
        // Stays online with valid room - keep existing live video link
        meetingLocation = event.location;
      }

      const { error } = await supabase
        .from('events')
        .update({
          title: formData.title,
          description: formData.description,
          location: meetingLocation,
          start_date: startDateTime.toISOString(),
          end_date: endDateTime.toISOString(),
          max_attendees: formData.max_attendees ? parseInt(formData.max_attendees) : null,
          banner_url: formData.banner_url || null,
          external_registration_url: formData.external_registration_url || null,
        })
        .eq('id', event.id)
        .eq('organizer_id', user.id);

      if (error) throw error;

      toast({ title: t("Event updated successfully!") });
      onEventUpdated();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating event:', error);
      toast({ title: t("Failed to update event"), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Edit Event")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Banner Upload */}
          <div className="space-y-2">
            <Label>{t("Event Banner")}</Label>
            {formData.banner_url && (
              <img src={formData.banner_url} alt="Banner preview" className="w-full h-48 object-cover rounded-lg" />
            )}
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                disabled={uploading}
                className="hidden"
                id="banner-upload-edit"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById('banner-upload-edit')?.click()}
                disabled={uploading}
                className="w-full"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("Uploading...")}
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    {t("Upload Banner")}
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">{t("Event Title *")}</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
              required
              placeholder={t("Enter event title")}
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">{t("Description")}</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder={t("Describe your event...")}
              rows={4}
            />
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label htmlFor="online_event" className="cursor-pointer flex items-center space-x-2">
              <Checkbox
                id="online_event"
                checked={isOnlineEvent}
                onCheckedChange={async (checked) => {
                  setIsOnlineEvent(checked as boolean);
                  if (checked && user) {
                    // Startup Factory Hub live video link (local generation)
                    const checkboxSlug = formData.title ? formData.title.substring(0, 20).replace(/\s+/g, '-').toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
                    setFormData(prev => ({ ...prev, location: `https://startupfactoryhub.com/live-video?room=evt-${checkboxSlug || 'event'}-${crypto.randomUUID().slice(0, 8)}&host=${user.id}` }));
                    toast({ title: t("Video conference room created!") });
                  } else {
                    setFormData(prev => ({ ...prev, location: '' }));
                  }
                }}
              />
              <span>{t("Online Event (Generate video conference link)")}</span>
            </Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">
              {isOnlineEvent ? t("Meeting Link (Auto-generated)") : t("Location")}
            </Label>
            <Input
              id="location"
              value={formData.location}
              onChange={e => !isOnlineEvent && setFormData(prev => ({ ...prev, location: e.target.value }))}
              placeholder={isOnlineEvent ? t("Startup Factory Hub live video link will be generated") : t("Event location or virtual link")}
              readOnly={isOnlineEvent}
              className={isOnlineEvent ? 'bg-muted' : ''}
            />
            {formData.location && formData.location.startsWith('http') && (
              <a 
                href={formData.location} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" />
                {t("Open link")}
              </a>
            )}
          </div>

          {/* Start Date & Time */}
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="start_date">{t("Start Date *")}</Label>
              <Input
                id="start_date"
                type="date"
                value={formData.start_date}
                onChange={e => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="start_time">{t("Start Time *")}</Label>
              <Input
                id="start_time"
                type="time"
                value={formData.start_time}
                onChange={e => setFormData(prev => ({ ...prev, start_time: e.target.value }))}
                required
              />
            </div>
          </div>

          {/* End Date & Time */}
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="end_date">{t("End Date *")}</Label>
              <Input
                id="end_date"
                type="date"
                value={formData.end_date}
                onChange={e => setFormData(prev => ({ ...prev, end_date: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_time">{t("End Time *")}</Label>
              <Input
                id="end_time"
                type="time"
                value={formData.end_time}
                onChange={e => setFormData(prev => ({ ...prev, end_time: e.target.value }))}
                required
              />
            </div>
          </div>

          {/* Max Attendees */}
          <div className="space-y-2">
            <Label htmlFor="max_attendees">{t("Maximum Attendees (Optional)")}</Label>
            <Input
              id="max_attendees"
              type="number"
              min="1"
              value={formData.max_attendees}
              onChange={e => setFormData(prev => ({ ...prev, max_attendees: e.target.value }))}
              placeholder={t("Leave empty for unlimited")}
            />
          </div>

          {/* External Registration URL */}
          <div className="space-y-2">
            <Label htmlFor="external_registration_url">{t("External Registration Link (Optional)")}</Label>
            <Input
              id="external_registration_url"
              type="url"
              value={formData.external_registration_url}
              onChange={e => setFormData(prev => ({ ...prev, external_registration_url: e.target.value }))}
              placeholder={t("https://eventbrite.com/your-event or https://lu.ma/...")}
            />
            <p className="text-xs text-muted-foreground">
              {t("Add a link to Eventbrite, Luma, Meetup, or any external registration platform")}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("Updating...")}
                </>
              ) : (
                'Update Event'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

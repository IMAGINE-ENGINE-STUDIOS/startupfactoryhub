import { useState } from "react";
import { Lock } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import RoomImagePicker, { uploadRoomImage } from "@/components/live/RoomImagePicker";
import VideoMeetingDialog from "@/components/VideoMeetingDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLiveRooms } from "@/hooks/useLiveRooms";
import { useToast } from "@/hooks/use-toast";
import { Empty, Panel, PanelLink } from "../DashUI";
import { Face } from "./MeetingRow";
import { fill, useDates } from "./time";

type Rooms = ReturnType<typeof useLiveRooms>;

function NewRoom({ rooms, open, onClose }: { rooms: Rooms; open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [cover, setCover] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const busy = uploading || rooms.creating;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    let url: string | null = null;
    if (cover) {
      setUploading(true);
      try { url = await uploadRoomImage(cover, user.id); }
      catch { toast({ title: t("sched.roomImageFailed"), variant: "destructive" }); }
      setUploading(false);
    }
    if (await rooms.createRoom(name.trim(), about.trim() || undefined, isPublic, url)) {
      setName(""); setAbout(""); setIsPublic(true); setCover(null);
      onClose();
    }
  };
  return (
    <Dialog open={open} onOpenChange={(on) => !on && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{t("sched.roomNew")}</DialogTitle></DialogHeader>
        <form onSubmit={create} className="space-y-5 pt-2">
          <div className="space-y-2">
            <Label htmlFor="room-name">{t("sched.roomName")}</Label>
            <Input id="room-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-about">{t("sched.roomAbout")}</Label>
            <Textarea id="room-about" rows={3} value={about} onChange={(e) => setAbout(e.target.value)} />
          </div>
          <RoomImagePicker file={cover} onChange={setCover} uploading={uploading} />
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="room-public">{t("sched.roomPublic")}</Label>
              <p className="text-sm text-muted-foreground">{t(isPublic ? "sched.roomPublicOn" : "sched.roomPublicOff")}</p>
            </div>
            <Switch id="room-public" checked={isPublic} onCheckedChange={setIsPublic} />
          </div>
          <button type="submit" disabled={busy || !name.trim()} className="sched-btn sched-btn-main w-full">
            {t(busy ? "sched.roomOpening" : "sched.roomOpen")}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Video rooms that are open right now. Anyone who sees one can walk in. */
export default function RoomsPanel({ className }: { className?: string }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const dates = useDates();
  const live = useLiveRooms();
  const [creating, setCreating] = useState(false);
  const [inside, setInside] = useState<Rooms["rooms"][number] | null>(null);
  const [closing, setClosing] = useState<string | null>(null);

  return (
    <Panel title={t("sched.rooms")} className={className} action={<PanelLink onClick={() => setCreating(true)}>{t("sched.roomNew")}</PanelLink>}>
      {live.loading && !live.rooms.length
        ? <div aria-hidden="true" className="h-5 w-2/3 animate-pulse rounded bg-muted" />
        : !live.rooms.length ? <Empty text={t("sched.roomsEmpty")} /> : (
          <ul className="-mt-2">
            {live.rooms.map((room) => (
              <li key={room.id} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-0">
                {room.cover_image_url
                  ? <img src={room.cover_image_url} alt="" loading="lazy" className="h-10 w-16 shrink-0 rounded object-cover" />
                  : <Face name={room.creator?.full_name} src={room.creator?.avatar_url} />}
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex items-center gap-1.5 font-medium">
                    <span className="truncate">{room.name}</span>
                    {!room.is_public && <Lock aria-label={t("sched.roomPrivate")} className="h-3.5 w-3.5 shrink-0" />}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[
                      room.creator?.full_name,
                      fill(t("sched.roomInside"), { n: room.participant_count }),
                      room.expires_at && fill(t("sched.roomUntil"), { time: dates.time(new Date(room.expires_at)) }),
                    ].filter(Boolean).join(", ")}
                  </p>
                </div>
                {room.creator_id === user?.id && (
                  <button type="button" onClick={() => setClosing(room.id)} className="dash-link">{t("sched.close")}</button>
                )}
                <button
                  type="button"
                  className="sched-btn"
                  onClick={async () => { if (await live.joinRoom(room.id)) setInside(room); }}
                >
                  {t("sched.join")}
                </button>
              </li>
            ))}
          </ul>
        )}

      <NewRoom rooms={live} open={creating} onClose={() => setCreating(false)} />
      {inside && (
        <VideoMeetingDialog
          open
          onOpenChange={(on) => { if (!on) { live.leaveRoom(inside.id); setInside(null); } }}
          meetingLink={inside.meeting_link}
          userId={user?.id}
          hostId={inside.creator_id}
          userName={user?.user_metadata?.full_name}
          meetingTitle={inside.name}
        />
      )}
      <AlertDialog open={!!closing} onOpenChange={(on) => !on && setClosing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sched.roomCloseAsk")}</AlertDialogTitle>
            <AlertDialogDescription>{t("sched.roomCloseBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("sched.roomKeep")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => closing && live.deleteRoom(closing)}>{t("sched.roomClose")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

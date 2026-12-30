import { useParticipants } from '@livekit/components-react';
import { Crown, Hand, Mic, MicOff, Pin, PinOff, UserX, Video, VideoOff } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { initials, ToolButton, type Moderate } from './LiveStage';

/** Everyone in the call, whoever raised a hand first. */
export default function RoomPeople({ isHost, hostId, pinned, onPin, audience, allowed, onMod, hands }: {
  isHost: boolean;
  hostId: string | null;
  pinned: string | null;
  onPin: (id: string | null) => void;
  audience: boolean;
  allowed: string[];
  onMod: Moderate;
  hands: string[];
}) {
  const { t } = useLanguage();
  const raised = (id: string) => hands.includes(id);
  const people = [...useParticipants()].sort((a, b) =>
    Number(raised(b.identity)) - Number(raised(a.identity)) || Number(b.identity === hostId) - Number(a.identity === hostId));
  return (
    <ul className="room-list -mt-3">
      {people.map((p) => {
        const id = p.identity;
        const waiting = audience && id !== hostId && !allowed.includes(id);
        return (
          <li key={id}>
            <div className="flex items-center gap-3">
              <span className="room-face !h-9 !w-9 shrink-0 text-xs">{initials(p.name || id)}</span>
              <p className="min-w-0 flex-1 truncate text-sm font-medium">
                {p.name || id}{p.isLocal && <span className="font-normal text-muted-foreground"> ({t('room.you')})</span>}
                {id === hostId && <Crown aria-label={t('room.host')} className="ms-1.5 inline h-3.5 w-3.5" />}
              </p>
              {raised(id) && <Hand aria-label={t('room.handUp')} className="h-4 w-4 text-accent" />}
              {p.isCameraEnabled ? <Video aria-label={t('room.camOn')} className="h-4 w-4" /> : <VideoOff aria-label={t('room.camOff')} className="h-4 w-4 text-muted-foreground" />}
              {p.isMicrophoneEnabled ? <Mic aria-label={t('room.micOn')} className="h-4 w-4" /> : <MicOff aria-label={t('room.micOff')} className="h-4 w-4 text-muted-foreground" />}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 ps-12">
              <ToolButton label={t(pinned === id ? 'room.unpin' : isHost ? 'room.pinAll' : 'room.pin')} onClick={() => onPin(pinned === id ? null : id)}>{pinned === id ? <PinOff /> : <Pin />}</ToolButton>
              {isHost && !p.isLocal && (
                <>
                  <ToolButton label={t(p.isMicrophoneEnabled ? 'room.mute' : 'room.askMic')} onClick={() => onMod(id, p.isMicrophoneEnabled ? 'mute' : 'unmute')}>{p.isMicrophoneEnabled ? <MicOff /> : <Mic />}</ToolButton>
                  <ToolButton label={t(p.isCameraEnabled ? 'room.stopCam' : 'room.askCam')} onClick={() => onMod(id, p.isCameraEnabled ? 'cam' : 'camon')}>{p.isCameraEnabled ? <VideoOff /> : <Video />}</ToolButton>
                  {audience && id !== hostId && <button type="button" onClick={() => onMod(id, waiting ? 'allow' : 'revoke')} className="room-btn">{t(waiting ? 'room.invite' : 'room.toAudience')}</button>}
                  {id !== hostId && <ToolButton label={t('room.remove')} onClick={() => onMod(id, 'kick')}><UserX /></ToolButton>}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

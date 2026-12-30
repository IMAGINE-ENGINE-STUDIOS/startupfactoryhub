import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { VideoTrack, useTracks, useSpeakingParticipants, isTrackReference } from '@livekit/components-react';
import type { TrackReferenceOrPlaceholder } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { Pin, PinOff, Mic, MicOff, Hand, VideoOff, Crown, Megaphone, UserX, X, Video } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export const initials = (n: string) => n.split(/[\s@._-]+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export type Moderate = (to: string, action: 'mute' | 'cam' | 'unmute' | 'camon' | 'allow' | 'revoke' | 'kick') => void;

type Props = {
  isHost: boolean;
  hostId: string | null;
  pinned: string | null;
  onPin: (identity: string | null) => void;
  autoFollow: boolean;
  audience: boolean;
  allowed: string[];
  onMod: Moderate;
  /** Who has a hand up. */
  hands: string[];
  hero: ReactNode | null;
  localAvatar?: string;
  mobile?: boolean;
  /** Build Week portal rooms (?portal=1): big-stage layout — the main
   *  view fills the stage and the filmstrip overlays the bottom edge
   *  instead of taking a fixed side rail. Absent = default layouts. */
  portal?: boolean;
};

// Auto-sizing columns so tiles always fill the stage: 1 = full, 2 = halves, 4 = quarters, and so on.
const colsFor = (n: number) => (n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);

export default function LiveStage(p: Props) {
  const { t } = useLanguage();
  const cams = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const shares = useTracks([Track.Source.ScreenShare], { onlySubscribed: false }).filter((t) => !t.participant.isLocal && isTrackReference(t) && !!t.publication?.track);
  const speaking = useSpeakingParticipants();
  const speakingIds = useMemo(() => new Set(speaking.map((s) => s.identity)), [speaking]);

  const tiles = useMemo(() => {
    const seen = new Map<string, TrackReferenceOrPlaceholder>();
    cams.forEach((t) => { const k = t.participant.identity; if (!seen.has(k) || isTrackReference(t)) seen.set(k, t); });
    // Local first, then host, then everyone else
    return [...seen.values()].sort((a, b) => Number(b.participant.isLocal) - Number(a.participant.isLocal) || Number(b.participant.identity === p.hostId) - Number(a.participant.identity === p.hostId));
  }, [cams, p.hostId]);

  // Stable speaker: LiveKit's speaking order flickers as people interject, so
  // the stage never follows it raw. A participant becomes the stable speaker
  // only after holding the floor continuously for 1.2s, and the stable speaker
  // can change at most once every 2.5s. When nobody is speaking, the last
  // stable speaker stays — the big view never blanks or flaps.
  const rawTop = speaking[0]?.identity || null;
  const [stableSpeaker, setStableSpeaker] = useState<string | null>(null);
  const candidateRef = useRef<{ id: string; since: number } | null>(null);
  const lastSwitchRef = useRef(0);
  useEffect(() => {
    if (!rawTop || rawTop === stableSpeaker) { candidateRef.current = null; return; }
    const now = Date.now();
    if (candidateRef.current?.id !== rawTop) candidateRef.current = { id: rawTop, since: now };
    const wait = Math.max(1200 - (now - candidateRef.current.since), 2500 - (now - lastSwitchRef.current), 0);
    const t = setTimeout(() => { setStableSpeaker(rawTop); lastSwitchRef.current = Date.now(); candidateRef.current = null; }, wait);
    return () => clearTimeout(t);
  }, [rawTop, stableSpeaker]);

  // A pin set by a person's own click is a decision, not a suggestion:
  // auto-follow and the speaking pill must never override it. The hold clears
  // when the pin itself is cleared.
  const manualHoldRef = useRef(false);
  const handlePin = (identity: string | null) => { manualHoldRef.current = identity !== null; p.onPin(identity); };
  useEffect(() => { if (p.pinned === null) manualHoldRef.current = false; }, [p.pinned]);

  // Speaker follow: act only on the stable speaker, never over a manual pin.
  const topSpeaker = stableSpeaker && stableSpeaker !== p.pinned ? stableSpeaker : null;
  const [suggest, setSuggest] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => {
    if (!topSpeaker || tiles.length < 2 || manualHoldRef.current) { setSuggest(null); return; }
    const t = setTimeout(() => {
      if (manualHoldRef.current) return; // a manual pin landed meanwhile — it wins
      if (p.autoFollow && p.isHost) p.onPin(topSpeaker);
      else if (topSpeaker !== dismissed) setSuggest(topSpeaker);
    }, 600);
    return () => clearTimeout(t);
  }, [topSpeaker, tiles.length, p.autoFollow, p.isHost, dismissed]); // eslint-disable-line

  const pinnedTile = p.pinned ? tiles.find((t) => t.participant.identity === p.pinned) : undefined;
  const share = shares[0];
  const heroNode = p.hero
    ? p.hero
    : share ? <VideoTrack trackRef={share as any} className="w-full h-full object-contain bg-black" />
    : pinnedTile ? <Tile t={pinnedTile} {...p} onPin={handlePin} speaking={speakingIds.has(pinnedTile.participant.identity)} big />
    : null;

  const suggestName = suggest ? (tiles.find((t) => t.participant.identity === suggest)?.participant.name || t('room.someone')) : '';

  // Mobile big view follows the stable speaker, not the raw speaking order.
  const mobileHeroTile = (stableSpeaker && tiles.find((t) => t.participant.identity === stableSpeaker && !t.participant.isLocal)) || tiles.find((t) => !t.participant.isLocal) || tiles[0];

  // Portal big-stage layout: who rides in the bottom filmstrip — everyone
  // except the tile on the main view. A screen share or a presented file
  // (p.hero) keeps every camera in the strip.
  const portalStripTiles = heroNode
    ? tiles.filter((t) => p.hero || share || t.participant.identity !== p.pinned)
    : tiles.filter((t) => t !== mobileHeroTile);

  return (
    <div className="relative w-full h-full min-h-0">
      {suggest && suggest !== p.pinned && (
        <div className="room-note absolute left-1/2 top-3 z-30 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 !py-2">
          <span className="min-w-0 truncate">{t('room.speaking').replace('{name}', suggestName)}</span>
          <button type="button" onClick={() => { handlePin(suggest); setSuggest(null); }} className="room-link shrink-0">{t(p.isHost ? 'room.pinAll' : 'room.pin')}</button>
          <button type="button" aria-label={t('room.dismiss')} onClick={() => { setDismissed(suggest); setSuggest(null); }} className="room-icon !h-8 !w-8"><X className="h-4 w-4" /></button>
        </div>
      )}

      {p.portal && (heroNode || tiles.length > 2) ? (
        // Portal rooms, any width: the main view (pin, screen share,
        // presented file, or the stable speaker) fills the whole stage;
        // everyone else rides in a slim filmstrip overlaid at the bottom
        // instead of the fixed w-56 side rail. Screen shares keep their
        // object-contain hero (see heroNode); camera heroes fill the area.
        <div className="relative h-full">
          <div className="absolute inset-0 overflow-hidden">
            {heroNode || <Tile t={mobileHeroTile} {...p} onPin={handlePin} speaking={speakingIds.has(mobileHeroTile.participant.identity)} big />}
          </div>
          {portalStripTiles.length > 0 && (
            <div className="absolute inset-x-0 bottom-0 z-20 flex gap-1 overflow-x-auto p-1.5">
              {portalStripTiles.map((t) => (
                <div key={t.participant.identity} className="h-20 aspect-video shrink-0">
                  <Tile t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : p.mobile && tiles.length > 1 && !heroNode && tiles.length === 2 ? (
        <div className="grid h-full gap-1 grid-rows-2">
          {tiles.map((t) => <Tile key={t.participant.identity} t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />)}
        </div>
      ) : p.mobile && (heroNode || tiles.length > 2) ? (
        // Phones: one big view on top, everyone else in a sideways swipe row.
        <div className="flex h-full flex-col gap-1">
          <div className="relative flex-1 min-h-0 overflow-hidden">
            {heroNode || <Tile t={mobileHeroTile} {...p} onPin={handlePin} speaking big />}
          </div>
          <div className="h-28 shrink-0 flex gap-1 overflow-x-auto snap-x">
            {tiles.filter((t) => heroNode ? true : t !== mobileHeroTile).map((t) => (
              <div key={t.participant.identity} className="w-24 h-full shrink-0 snap-start">
                <Tile t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />
              </div>
            ))}
          </div>
        </div>
      ) : heroNode ? (
        <div className="flex h-full gap-1">
          <div className="relative flex-1 min-w-0 h-full overflow-hidden">{heroNode}</div>
          <div className="w-56 shrink-0 h-full overflow-y-auto flex flex-col gap-1">
            {tiles.filter((t) => p.hero || share || t.participant.identity !== p.pinned).map((t) => (
              <div key={t.participant.identity} className="aspect-video shrink-0">
                <Tile t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />
              </div>
            ))}
          </div>
        </div>
      ) : tiles.length > 4 ? (
        // More than 4 people: tiles stop shrinking; the first 4 fill the stage, the rest scroll in a slider.
        <div className="flex h-full gap-1">
          <div className="grid flex-1 min-w-0 h-full gap-1 grid-cols-2 grid-rows-2">
            {tiles.slice(0, 4).map((t) => <Tile key={t.participant.identity} t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />)}
          </div>
          <div className="w-56 shrink-0 h-full overflow-y-auto flex flex-col gap-1">
            {tiles.slice(4).map((t) => (
              <div key={t.participant.identity} className="aspect-video shrink-0">
                <Tile t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid h-full gap-1" style={{ gridTemplateColumns: `repeat(${colsFor(tiles.length)}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(Math.max(1, tiles.length) / colsFor(tiles.length))}, minmax(0, 1fr))` }}>
          {tiles.map((t) => <Tile key={t.participant.identity} t={t} {...p} onPin={handlePin} speaking={speakingIds.has(t.participant.identity)} />)}
        </div>
      )}
    </div>
  );
}

function Tile({ t: track, speaking, big, isHost, hostId, pinned, onPin, audience, allowed, onMod, hands, localAvatar, mobile }: Props & { t: TrackReferenceOrPlaceholder; speaking: boolean; big?: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const pt = track.participant;
  const id = pt.identity;
  const local = pt.isLocal;
  const name = pt.name || id;
  const live = isTrackReference(track) && !!track.publication?.track && !track.publication.isMuted;
  const micOn = pt.isMicrophoneEnabled;
  const isPinned = pinned === id;
  const onStage = !audience || id === hostId || allowed.includes(id);
  return (
    <div onDoubleClick={() => onPin(isPinned ? null : id)} onClick={() => mobile && setOpen((v) => !v)} data-speaking={speaking || undefined} className="room-tile group">
      {live
        ? <VideoTrack trackRef={track as any} className={`absolute inset-0 w-full h-full object-cover ${local ? '-scale-x-100' : ''}`} />
        : <div className="absolute inset-0 flex items-center justify-center">
            {local && localAvatar
              ? <img src={localAvatar} alt="" className="room-face" data-big={big || undefined} />
              : <span className="room-face" data-big={big || undefined}>{initials(name)}</span>}
          </div>}

      <div className="absolute inset-x-1.5 bottom-1.5 flex">
        <span className="room-name">
          {!micOn && <MicOff aria-label={t('room.micOff')} className="h-3.5 w-3.5 shrink-0" />}
          <span data-name className="truncate">{name}{local ? ` (${t('room.you')})` : ''}</span>
          {id === hostId && <Crown aria-label={t('room.host')} className="h-3.5 w-3.5 shrink-0" />}
          {isPinned && <Pin aria-hidden="true" className="h-3 w-3 shrink-0" />}
        </span>
      </div>
      {hands.includes(id) && <span className="room-name absolute left-1.5 top-1.5 !p-1.5"><Hand aria-label={t('room.handUp')} className="h-4 w-4 text-accent" /></span>}

      <div className={`absolute right-1.5 top-1.5 flex flex-wrap justify-end gap-1 transition-opacity ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'} group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto`}>
        <ToolButton label={t(isPinned ? 'room.unpin' : isHost ? 'room.pinAll' : 'room.pin')} onClick={() => onPin(isPinned ? null : id)}>{isPinned ? <PinOff /> : <Pin />}</ToolButton>
        {isHost && !local && <>
          <ToolButton label={t(micOn ? 'room.mute' : 'room.askMic')} onClick={() => onMod(id, micOn ? 'mute' : 'unmute')}>{micOn ? <MicOff /> : <Mic />}</ToolButton>
          <ToolButton label={t(pt.isCameraEnabled ? 'room.stopCam' : 'room.askCam')} onClick={() => onMod(id, pt.isCameraEnabled ? 'cam' : 'camon')}>{pt.isCameraEnabled ? <VideoOff /> : <Video />}</ToolButton>
          {audience && <ToolButton label={t(onStage ? 'room.toAudience' : 'room.invite')} onClick={() => onMod(id, onStage ? 'revoke' : 'allow')}>{onStage ? <UserX /> : <Megaphone />}</ToolButton>}
          {id !== hostId && <ToolButton label={t('room.remove')} onClick={() => onMod(id, 'kick')}><X /></ToolButton>}
        </>}
      </div>
    </div>
  );
}

export function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClick(); }} onDoubleClick={(e) => e.stopPropagation()} className="room-tool [&_svg]:h-4 [&_svg]:w-4">{children}</button>;
}

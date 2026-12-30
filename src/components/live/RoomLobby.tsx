import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { useRoomTitle } from './useRoomTitle';
import sfhLogo from '@/assets/sfh-logo-emblem.png';
import './room.css';

export type Checkin = { name: string; email: string; role: 'startup' | 'investor' };
export type Entry = { name: string; mic: boolean; cam: boolean; checkin: Checkin | null };
const KEY = 'sfh-live-checkin';
const readCheckin = (): Checkin | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

/** The entrance of a room: see yourself, choose your name, mic and camera. Visitors without an account also check in. */
export default function RoomLobby({ room, member, defaultName, live, onJoin }: {
  room: string;
  member: boolean;
  defaultName: string;
  /** Whoever opens the room starts with mic and camera on. */
  live: boolean;
  onJoin: (entry: Entry) => void;
}) {
  const { t } = useLanguage();
  const title = useRoomTitle(room);
  const [known] = useState(readCheckin);
  const [name, setName] = useState(defaultName || known?.name || '');
  const [email, setEmail] = useState(known?.email ?? '');
  const [role, setRole] = useState<Checkin['role'] | ''>(known?.role ?? '');
  const [mic, setMic] = useState(live);
  const [cam, setCam] = useState(live);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [level, setLevel] = useState(0);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => { if (defaultName) setName((n) => n || defaultName); }, [defaultName]);

  useEffect(() => {
    if (!cam) return;
    let stream: MediaStream | null = null;
    let gone = false;
    navigator.mediaDevices?.getUserMedia({ video: true })
      .then((s) => {
        if (gone) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        setBlocked(false);
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => { if (!gone) { setBlocked(true); setCam(false); } });
    return () => { gone = true; stream?.getTracks().forEach((track) => track.stop()); };
  }, [cam]);

  // The bar under the picture moves with the voice, so people know they will be heard.
  useEffect(() => {
    if (!mic) { setLevel(0); return; }
    let stream: MediaStream | null = null;
    let audio: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let gone = false;
    navigator.mediaDevices?.getUserMedia({ audio: true })
      .then((s) => {
        if (gone) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        setBlocked(false);
        audio = new AudioContext();
        const meter = audio.createAnalyser();
        meter.fftSize = 256;
        audio.createMediaStreamSource(s).connect(meter);
        const wave = new Uint8Array(meter.fftSize);
        timer = setInterval(() => {
          meter.getByteTimeDomainData(wave);
          setLevel(Math.min(1, Math.max(...wave.map((v) => Math.abs(v - 128))) / 64));
        }, 90);
      })
      .catch(() => { if (!gone) { setBlocked(true); setMic(false); } });
    return () => { gone = true; clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()); audio?.close().catch(() => {}); };
  }, [mic]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const who = name.trim().slice(0, 60);
    if (!who) return setError(t('room.needName'));
    if (member) return onJoin({ name: who, mic, cam, checkin: null });
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError(t('room.needEmail'));
    if (!role) return setError(t('room.needRole'));
    const checkin: Checkin = { name: who, email: address, role };
    const same = known?.email === address && known.name === who && known.role === role;
    if (!same) {
      setBusy(true);
      setError('');
      const { error: failed } = await supabase.from('live_guest_checkins' as any)
        .insert({ room_name: room, full_name: who, email: address, guest_role: role, user_id: null });
      setBusy(false);
      if (failed) return setError(t('room.checkinFailed'));
      try { localStorage.setItem(KEY, JSON.stringify(checkin)); } catch { /* private mode */ }
    }
    onJoin({ name: who, mic, cam, checkin });
  };

  return (
    <div className="room dark overflow-y-auto">
      <form noValidate onSubmit={join} onChange={() => setError('')} className="room-door">
        <div>
          <div className="room-tile aspect-video h-auto">
            {cam
              ? <video ref={video} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
              : <div className="flex h-full items-center justify-center"><span className="room-face" data-big>{name.trim()[0]?.toUpperCase() ?? '?'}</span></div>}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" aria-pressed={mic} data-off={!mic || undefined} onClick={() => setMic(!mic)} className="room-ctl flex-none">
              {mic ? <Mic /> : <MicOff />}<span>{t('room.mic')}</span>
            </button>
            <button type="button" aria-pressed={cam} data-off={!cam || undefined} onClick={() => setCam(!cam)} className="room-ctl flex-none">
              {cam ? <Video /> : <VideoOff />}<span>{t('room.cam')}</span>
            </button>
            <div aria-hidden="true" className="ms-3 flex flex-1 gap-[3px]">
              {Array.from({ length: 24 }, (_, i) => (
                <i key={i} className="h-3 flex-1 rounded-[2px]" style={{ background: `hsl(var(--${i / 24 < level ? 'primary' : 'muted'}))` }} />
              ))}
            </div>
          </div>
          {blocked && <p className="mt-3 text-sm text-muted-foreground">{t('room.blocked')}</p>}
        </div>
        <div className="space-y-5">
          <img src={sfhLogo} alt="Startup Factory Hub" className="h-10 object-contain" />
          <h1>{title}</h1>
          {!member && <p className="text-sm text-muted-foreground">{t('room.guestIntro')}</p>}
          <label className="block space-y-2 text-sm">
            <span className="font-medium">{t('room.yourName')}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className="room-field" />
          </label>
          {!member && (
            <>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">{t('room.email')}</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} autoComplete="email" className="room-field" />
              </label>
              <div role="group" aria-label={t('room.iAm')} className="flex gap-2">
                {(['startup', 'investor'] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={role === r} onClick={() => { setRole(r); setError(''); }} className="room-pick">{t(`room.role.${r}`)}</button>
                ))}
              </div>
            </>
          )}
          {error && <p role="alert" className="text-sm text-[hsl(0_90%_75%)]">{error}</p>}
          <button type="submit" disabled={busy} className="room-btn room-btn-main min-h-12 w-full text-base">{t(busy ? 'room.joining' : 'room.join')}</button>
          <p className="text-xs leading-relaxed text-muted-foreground">{t('room.transcriptNotice')}</p>
        </div>
      </form>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LiveKitRoom, RoomAudioRenderer, StartAudio, useParticipants, useConnectionState, useDataChannel, useLocalParticipant, useRoomContext } from '@livekit/components-react';
import '@livekit/components-styles';
import { DisconnectReason, Track, type LocalParticipant, type LocalVideoTrack } from 'livekit-client';
import {
  AlertTriangle, Captions, Check, Circle, Copy, Crown, FileText, Flame, Hand, Heart, MessageSquare, Mic, MicOff, MonitorUp,
  MoreHorizontal, NotebookPen, PhoneOff, Presentation, ShoppingBag, SlidersHorizontal, Smile, Sparkles, SwitchCamera, ThumbsUp,
  Upload, Users, Video, VideoOff, X, type LucideIcon,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { durableGetSync, durableSet } from '@/lib/durableStore';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useIsMobile } from '@/hooks/use-mobile';
import sfhLogo from '@/assets/sfh-logo-emblem.png';
import { LiveChat, LocalChat } from './LiveChatPanel';
import LiveStage, { initials, type Moderate } from './live/LiveStage';
import { BackgroundApplier, BackgroundPicker, readBgChoice, type BgChoice } from './live/BackgroundEffects';
import { TranscriptPanel, useSpeechTranscriber, saveLiveLog, type TxLine } from './live/Transcript';
import RoomLobby, { type Entry } from './live/RoomLobby';
import RoomPeople from './live/RoomPeople';
import RoomShop, { Thumb, usePriceLabel, type CartItem, type Draft, type Package, type Product } from './live/RoomShop';
import RoomHost, { type Rules } from './live/RoomHost';
import { RecordOffer, RoomEnd } from './live/RoomEnd';
import { useRoomTitle } from './live/useRoomTitle';
import './live/room.css';

interface LiveVideoRoomProps { roomName?: string; room?: string; identity?: string }

type Panel = 'people' | 'chat' | 'shop' | 'text' | 'notes' | 'host';

const absUrl = (u: string) => { try { return u && !u.startsWith('data:') ? new URL(u, window.location.origin).href : u; } catch { return u; } };
// Old demo-account ids that must never be treated as a room host.
const DEMO_HOST_IDS = ['dc29b196-c2c5-46aa-bdac-8bc762b739c1'];

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const REACTIONS: { k: string; i: LucideIcon }[] = [{ k: 'heart', i: Heart }, { k: 'fire', i: Flame }, { k: 'up', i: ThumbsUp }];

const readCart = (): CartItem[] => {
  try { return JSON.parse(localStorage.getItem('ie-live-cart') || '[]'); } catch { return []; }
};
const addToCart = (p: Product) => {
  const items = readCart();
  const found = items.find((i) => i.id === p.id);
  found ? found.qty++ : items.push({ id: p.id, name: p.name, price: p.price, qty: 1, image: absUrl(p.image) });
  localStorage.setItem('ie-live-cart', JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('ie-live-cart', { detail: { added: p } }));
};
const removeFromCart = (id: string) => {
  localStorage.setItem('ie-live-cart', JSON.stringify(readCart().filter((i) => i.id !== id)));
  window.dispatchEvent(new CustomEvent('ie-live-cart'));
};

// Sends this person's shared screen (and its sound) to everyone in the room using LiveKit's native screen share.
function ScreenPublisher({ on, onStream, onEnd, onFail }: { on: boolean; onStream: (s: MediaStream) => void; onEnd: () => void; onFail: () => void }) {
  const { localParticipant } = useLocalParticipant();
  const state = useConnectionState();
  const cbs = useRef({ onStream, onEnd, onFail }); cbs.current = { onStream, onEnd, onFail };
  useEffect(() => {
    if (state !== 'connected') return;
    let cancelled = false;
    if (on) {
      localParticipant.setScreenShareEnabled(true, { audio: true, video: { frameRate: 15 } as any, selfBrowserSurface: 'include', systemAudio: 'include' } as any, { simulcast: false, videoEncoding: { maxBitrate: 3_000_000, maxFramerate: 15 } } as any)
        .then((pub) => {
          const tr = pub?.track?.mediaStreamTrack;
          if (!tr) { if (!cancelled) cbs.current.onEnd(); return; }
          cbs.current.onStream(new MediaStream([tr]));
          tr.addEventListener('ended', () => cbs.current.onEnd());
        })
        .catch((e) => {
          console.warn('Screen share failed', e);
          const msg = String(e?.name || e?.message || '');
          if (!/NotAllowed|Abort|cancel/i.test(msg)) cbs.current.onFail();
          cbs.current.onEnd();
        });
    } else if (localParticipant.isScreenShareEnabled) {
      localParticipant.setScreenShareEnabled(false).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [on, state, localParticipant]);
  return null;
}

// Restart the published camera track so capture re-negotiates in the
// current orientation. In livekit-client v2, restartTrack lives on the
// LocalVideoTrack itself — LocalParticipant has no restartTrack method
// (calling it threw a TypeError before any .catch could run).
function restartCameraTrack(localParticipant: LocalParticipant): void {
  const track = localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined;
  track?.restartTrack().catch(() => {});
}

// Publishes this person's real camera and microphone to everyone in the room, kept in sync with the buttons.
function LocalPublisher({ cam, mic, onBlocked }: { cam: boolean; mic: boolean; onBlocked: (what: 'cam' | 'mic') => void }) {
  const blocked = useRef(onBlocked);
  blocked.current = onBlocked;
  const { localParticipant } = useLocalParticipant();
  const state = useConnectionState();
  const camOnRef = useRef(false);
  useEffect(() => { if (state === 'connected') localParticipant.setCameraEnabled(cam).catch((e) => { if (cam && /NotAllowed|NotFound/.test(e?.name)) blocked.current('cam'); }); }, [cam, state, localParticipant]);
  // SIDEWAYS-CAMERA REPAIR (founder report 2026-10-29): after rotating the
  // phone, or turning the camera off and back on, iOS can keep publishing
  // the track in the old orientation — the picture stays sideways. Restart
  // the camera track so capture re-negotiates in the current orientation.
  useEffect(() => {
    const was = camOnRef.current;
    camOnRef.current = cam;
    if (state !== 'connected' || !cam || was) return;
    const tm = setTimeout(() => { restartCameraTrack(localParticipant); }, 400);
    return () => clearTimeout(tm);
  }, [cam, state, localParticipant]);
  useEffect(() => {
    if (state !== 'connected') return;
    const repair = () => { if (camOnRef.current) restartCameraTrack(localParticipant); };
    window.addEventListener('orientationchange', repair);
    return () => window.removeEventListener('orientationchange', repair);
  }, [state, localParticipant]);
  useEffect(() => { if (state === 'connected') localParticipant.setMicrophoneEnabled(mic).catch((e) => { if (mic && /NotAllowed|NotFound/.test(e?.name)) blocked.current('mic'); }); }, [mic, state, localParticipant]);
  return null;
}

// Companion camera: registers a flip function (front/back or next USB cam)
// that the control bar calls. Lives inside the LiveKit room context.
function CamFlipBridge({ register }: { register: (fn: () => void) => void }) {
  const { localParticipant } = useLocalParticipant();
  const room = useRoomContext();
  useEffect(() => {
    register(async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (cams.length < 2) return;
        const pub = localParticipant.getTrackPublication(Track.Source.Camera);
        const cur = (pub?.track as unknown as { mediaStreamTrack?: MediaStreamTrack })?.mediaStreamTrack?.getSettings?.().deviceId;
        const idx = cams.findIndex((d) => d.deviceId === cur);
        const next = cams[(idx + 1) % cams.length];
        // SDK v2: device switching lives on the Room, which restarts the
        // affected tracks — LocalParticipant has no switchActiveDevice.
        await room.switchActiveDevice('videoinput', next.deviceId);
        restartCameraTrack(localParticipant);
      } catch { /* single-camera devices ignore flips */ }
    });
  }, [localParticipant, room, register]);
  return null;
}

function PeerCount({ onCount }: { onCount: (n: number) => void }) {
  // Count connected participants, not published tracks: a guest with
  // camera and mic off publishes nothing and used to vanish from the
  // count (the header read "1 in call" with two people on stage).
  const participants = useParticipants();
  const n = participants.length;
  useEffect(() => { onCount(Math.max(1, n)); }, [n, onCount]);
  return null;
}

function ConnBadge() {
  const { t } = useLanguage();
  const on = useConnectionState() === 'connected';
  return <span role="status" data-on={on || undefined} className="room-live"><span className={on ? 'sr-only sm:not-sr-only' : undefined}>{t(on ? 'room.live' : 'room.connecting')}</span></span>;
}

// Bridges the shop to everyone in the call over the room's data channel.
function ShopSync({ onSend, onMessage }: { onSend: (fn: (m: any) => void) => void; onMessage: (m: any) => void }) {
  const { send } = useDataChannel('shop', (msg) => {
    try { onMessage(JSON.parse(new TextDecoder().decode(msg.payload))); } catch { /* ignore */ }
  });
  useEffect(() => {
    onSend((m) => { try { send(new TextEncoder().encode(JSON.stringify(m)), { reliable: true }); } catch { /* ignore */ } });
  }, [send, onSend]);
  return null;
}

function LiveVideoRoomInner({ name, identity, entry }: { name: string; identity?: string; entry: Entry }) {
  const { t, language } = useLanguage();
  const tr = useRef(t);
  tr.current = t;
  const title = useRoomTitle(name);
  const priceLabel = usePriceLabel();
  const guest = entry.checkin;
  // Companion camera mode (?cam=1): this device joins as a second camera for
  // the same person — its own participant ("<id>-cam", "Name · Cam"),
  // video-only, never host, no sidebar/shop/journal.
  const camMode = useMemo(() => { try { return new URL(window.location.href).searchParams.get('cam') === '1'; } catch { return false; } }, []);
  // Portal mode (?portal=1): the Build Week portal frames this page in a
  // full-screen overlay and the founder found the room too small there —
  // side panels and rails ate the stage. Portal rooms therefore start
  // with the side panels hidden and LiveStage uses its big-stage layout
  // (filmstrip overlaid at the bottom). Every other use of this shared
  // page (meetings, watch parties) keeps the default layout.
  const portalMode = useMemo(() => { try { return new URL(window.location.href).searchParams.get('portal') === '1'; } catch { return false; } }, []);
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ full_name?: string; avatar_url?: string } | null>(null);
  const guestId = useMemo(() => `guest-${Math.floor(Math.random() * 100000)}`, []);
  const rawId = identity || user?.id || guestId;
  const id = camMode ? `${rawId}-cam` : rawId;
  const displayNameBase = guest ? `${entry.name} (${guest.role === 'investor' ? 'Investor' : 'Startup'})` : entry.name;
  const displayName = camMode ? `${displayNameBase} · Cam` : displayNameBase;

  // Platform admins can always take over as host (e.g. when an old link names someone else).
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!user?.id) { setIsAdmin(false); return; }
    if (user.email?.toLowerCase() === 'ceo@imagineengine.space') { setIsAdmin(true); return; }
    supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' }).then(({ data }) => setIsAdmin(!!data));
  }, [user?.id, user?.email]);
  const [hostTick, setHostTick] = useState(0);
  // Host = the person whose account id is in the invite link; the first signed-in person to open a room becomes its host.
  const hostId = useMemo(() => {
    const url = new URL(window.location.href);
    let h = url.searchParams.get('host');
    if (h && DEMO_HOST_IDS.includes(h) && user?.id) h = null; // old demo account links never own a room
    // The CEO account always hosts the main conference room, whatever the link says.
    if (name === 'main' && user?.id && user.email?.toLowerCase() === 'ceo@imagineengine.space' && h !== user.id) h = null;
    // The public conference room ("main") is only ever hosted by a platform admin; other rooms by whoever opens them first.
    if (!camMode && !h && user?.id && (name !== 'main' || isAdmin)) {
      h = user.id;
      url.searchParams.set('host', h);
      if (!url.searchParams.get('room')) url.searchParams.set('room', name);
      window.history.replaceState(null, '', url.toString());
    }
    return h;
  }, [user?.id, name, hostTick, isAdmin]); // eslint-disable-line
  // Guests without an account are never host.
  const isHost = !!user?.id && (hostId === id || (!hostId && isAdmin));
  // Platform admins hold host powers (sell, speak, host UI) in every room,
  // even when the invite link names another host or a signed-in attendee
  // opened the room first and claimed it (founder report 2026-11-20: the
  // owner entered her own event room as a guest and could not sell).
  // Room-state sync (spotlight, audience mode) stays with the single named
  // host above, so two hosts never overwrite each other's room state.
  const hostPowers = isHost || isAdmin;
  const canClaimHost = !!user?.id && isAdmin;
  const claimHost = () => {
    if (!user?.id) return;
    const url = new URL(window.location.href);
    url.searchParams.set('host', user.id);
    window.history.replaceState(null, '', url.toString());
    setHostTick((t) => t + 1);
  };

  const [token, setToken] = useState('');
  const [mintNonce, setMintNonce] = useState(0);
  const leftRef = useRef(false);
  const flipRef = useRef<() => void>(() => {});
  const hadConnectedRef = useRef(false);
  const rejoinLogRef = useRef<number[]>([]);
  const [serverUrl, setServerUrl] = useState('');
  const [connError, setConnError] = useState('');
  const [left, setLeft] = useState(false);
  const [recEmail, setRecEmail] = useState('');
  const [recState, setRecState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  useEffect(() => { if (user?.email) setRecEmail((e) => e || (user.email as string)); }, [user?.email]);

  const [seconds, setSeconds] = useState(0);
  // As chosen at the entrance.
  const [mic, setMic] = useState(entry.mic && !camMode);
  const [cam, setCam] = useState(entry.cam || camMode);
  const [bg, setBg] = useState<BgChoice>(readBgChoice);
  const [pop, setPop] = useState<'bg' | 'present' | 'react' | 'more' | null>(null);
  useEffect(() => {
    if (!pop) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setPop(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [pop]);
  const [hands, setHands] = useState<string[]>([]);
  const [rec, setRec] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [spotlight, setSpotlight] = useState<string | null>(null); // host pin, seen by everyone
  const [localPin, setLocalPin] = useState<string | null | undefined>(undefined); // guest's own pin
  const [allowed, setAllowed] = useState<string[]>([]);
  const [banned, setBanned] = useState<string[]>([]);
  const kickKey = `ie-live-kicked:${name}`;
  const [kicked, setKicked] = useState(() => { try { return localStorage.getItem(kickKey) === '1'; } catch { return false; } });
  const beKicked = () => { try { localStorage.setItem(kickKey, '1'); } catch { /* ignore */ } setKicked(true); setLeft(true); };
  const beKickedRef = useRef(beKicked); beKickedRef.current = beKicked;
  const [recSecs, setRecSecs] = useState(0);
  useEffect(() => { if (!rec) return; const t = setInterval(() => setRecSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [rec]);
  // What the host decided, as it reaches everybody else.
  const [roomRules, setRoomRules] = useState({ audience: false, hideCount: false, hostProducts: true });
  const metRoom = useRef(false);
  const [notice, setNotice] = useState('');
  const [armKickId, setArmKickId] = useState<string | null>(null);
  const idRef = useRef(id);
  idRef.current = id;
  const [floats, setFloats] = useState<{ key: number; icon: LucideIcon; x: number }[]>([]);
  const [peerCount, setPeerCount] = useState(1);
  const recRef = useRef<MediaRecorder | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [link, setLink] = useState('');
  const [presenting, setPresenting] = useState<{ name: string; url: string; kind: 'image' | 'video' | 'pdf' | 'link' } | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const mobile = useIsMobile();
  // Portal rooms and phones start with the whole width for the picture.
  const [panel, setPanel] = useState<Panel | null>(() => (portalMode || camMode || window.innerWidth < 1024 ? null : 'chat'));
  // Broadcast to the host's linked social accounts (live-broadcast edge fn).
  const [bcAccounts, setBcAccounts] = useState<{ platform: string; linked: boolean; liveSupported: boolean }[] | null>(null);
  const [bcSel, setBcSel] = useState<string[]>([]);
  const [bcTitle, setBcTitle] = useState('');
  const [bcBusy, setBcBusy] = useState(false);
  const [bcResults, setBcResults] = useState<{ platform: string; ok: boolean; liveUrl?: string | null; error?: string }[] | null>(null);
  const [bcLive, setBcLive] = useState(false);
  const [txOn, setTxOn] = useState(true);
  const [txLines, setTxLines] = useState<TxLine[]>([]);
  // Captions stay on the picture for a few seconds after the last words.
  const [heardAt, setHeardAt] = useState(0);
  useEffect(() => { if (txLines.length) setHeardAt(Date.now()); }, [txLines.length]);
  const [hostAsk, setHostAsk] = useState<'unmute' | 'camon' | null>(null);
  const [chatCount, setChatCount] = useState(0);
  const [seenCount, setSeenCount] = useState(0);
  useEffect(() => { if (panel === 'chat') setSeenCount(chatCount); }, [panel, chatCount]);
  const unread = Math.max(0, chatCount - seenCount);
  const [rules, setRules] = useState<Rules>({ muteEntry: false, audience: false, autoFollow: false, hideCount: false, hostProducts: true });
  const [paying, setPaying] = useState('');
  const [copied, setCopied] = useState(false);
  const [cartTick, setCartTick] = useState(0);

  // Shop
  const catalogKey = `ie-live-catalog:${name}`;
  const [catalog, setCatalog] = useState<Product[]>(() => { try { return JSON.parse(localStorage.getItem(catalogKey) || '[]'); } catch { return []; } });
  const [drop, setDrop] = useState<Product | null>(null);
  const [stageOffer, setStageOffer] = useState(true);
  const [stats, setStats] = useState({ adds: 0, value: 0 });
  useEffect(() => { try { localStorage.setItem(catalogKey, JSON.stringify(catalog)); } catch { /* storage full */ } }, [catalog, catalogKey]);
  // Host products saved to the profile: a signed-in user's own products load
  // into every room they open, on any device (user_live_products). If the
  // table is unavailable the room keeps working from local state alone.
  useEffect(() => {
    if (!user?.id || camMode) return;
    let live = true;
    supabase.from('user_live_products').select('id, name, price, tag, image').eq('user_id', user.id).order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!live || error || !data) return;
        const mine = (data as unknown as { id: string; name: string; price: number; tag: string | null; image: string | null }[]).map((r) => ({ id: r.id, name: r.name, price: Number(r.price), tag: r.tag || '', image: r.image || '' }));
        if (mine.length) setCatalog((c) => [...mine.filter((mp) => !c.some((x) => x.id === mp.id)), ...c]);
      });
    return () => { live = false; };
  }, [user?.id]); // eslint-disable-line

  const sendRef = useRef<(m: any) => void>(() => {});
  const setSend = useCallback((fn: (m: any) => void) => { sendRef.current = fn; }, []);
  const broadcast = (m: any) => sendRef.current(m);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user?.id) { setProfile(null); return; }
    supabase.from('profiles').select('full_name, avatar_url').eq('user_id', user.id).order('created_at').limit(1)
      .then(({ data }) => setProfile(data?.[0] ?? null));
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('livekit-token', { body: { roomName: name, identity: id, name: displayName } });
        if (error) throw error;
        if (!data?.token) throw new Error(data?.error || 'No token returned');
        const url = data.url || import.meta.env.VITE_LIVEKIT_URL;
        if (!url) throw new Error('LiveKit server address is missing');
        if (!cancelled) { setServerUrl(url); setToken(data.token); }
      } catch (err: any) {
        if (!cancelled) setConnError(err.message || 'failed');
      }
    })();
    return () => { cancelled = true; };
  }, [name, id, displayName, mintNonce]);

  /* Keep leftRef in step for the disconnect guard, and raise the
   * meeting shield while a token is live: the app's auto-repair must
   * never reload the page from under a meeting when a deploy lands
   * (see reloadForStaleBuild in lib/autoDebugger). */
  useEffect(() => { leftRef.current = left; }, [left]);
  useEffect(() => {
    const w = window as any;
    if (token) w.__sfhMeetingActive = true; else delete w.__sfhMeetingActive;
    return () => { delete w.__sfhMeetingActive; };
  }, [token]);

  useEffect(() => { const t = setInterval(() => setSeconds((s) => s + 1), 1000); return () => clearInterval(t); }, []);

  useEffect(() => {
    const h = (e: Event) => {
      setCartTick((n) => n + 1);
      const added = (e as CustomEvent).detail?.added as Product | undefined;
      if (added) setStats((s) => ({ adds: s.adds + 1, value: s.value + added.price }));
    };
    window.addEventListener('ie-live-cart', h);
    window.addEventListener('ie-cart', h);
    return () => { window.removeEventListener('ie-live-cart', h); window.removeEventListener('ie-cart', h); };
  }, []);

  useEffect(() => {
    let active = true;
    if (token) { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; return; }
    if (!cam && !mic) { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; return; }
    navigator.mediaDevices?.getUserMedia({ video: cam, audio: mic }).then((s) => {
      if (!active) { s.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
    }).catch(() => {});
    return () => { active = false; };
  }, [cam, mic, token]);
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const onShopMessage = useCallback((m: any) => {
    if (m.t === 'push' && m.p) { setDrop(m.p); setStageOffer(true); setCatalog((c) => c.some((x) => x.id === m.p.id) ? c : [...c, m.p]); }
    if (m.t === 'product' && m.p) setCatalog((c) => c.some((x) => x.id === m.p.id) ? c.map((x) => x.id === m.p.id ? m.p : x) : [...c, m.p]);
    if (m.t === 'remove') setCatalog((c) => c.filter((x) => x.id !== m.id));
    if (m.t === 'present') { presentMine.current = false; setPresenting(m.p || null); }
    if (m.t === 'react') { const r = REACTIONS.find((x) => x.k === m.k); if (r) showReaction(r); }
    if (m.t === 'room') {
      setSpotlight(m.spot ?? null);
      setAllowed(Array.isArray(m.allowed) ? m.allowed : []);
      setBanned(Array.isArray(m.banned) ? m.banned : []);
      setRoomRules({ audience: !!m.audience, hideCount: !!m.hideCount, hostProducts: m.hostProducts !== false });
      if (Array.isArray(m.hands)) setHands((l) => [...new Set<string>([...m.hands.filter((h: string) => h !== idRef.current), ...l])]);
      // "Mute on entry" is for those who arrive, not for those already talking.
      if (!metRoom.current) { metRoom.current = true; if (m.muteEntry && !camMode && m.host !== idRef.current) { setMic(false); setNotice(tr.current('room.n.mutedEntry')); } }
    }
    if (m.t === 'hand' && m.id) {
      setHands((l) => (m.up ? (l.includes(m.id) ? l : [...l, m.id]) : l.filter((x) => x !== m.id)));
      if (m.up) setNotice(tr.current('room.n.hand').replace('{name}', m.name || tr.current('room.someone')));
    }
    // An answered hand goes down for everyone.
    if (m.t === 'mod' && (m.a === 'allow' || m.a === 'unmute' || m.a === 'kick')) setHands((l) => l.filter((h) => h !== m.to));
    if (m.t === 'mod' && m.to === idRef.current) {
      if (m.a === 'kick') { beKickedRef.current(); return; }
      if (m.a === 'mute') { setMic(false); setNotice(tr.current('room.n.muted')); }
      if (m.a === 'cam') { setCam(false); setNotice(tr.current('room.n.camOff')); }
      if (m.a === 'allow') setNotice(tr.current('room.n.invited'));
      if (m.a === 'revoke') setNotice(tr.current('room.n.audience'));
      if (m.a === 'unmute' || m.a === 'camon') setHostAsk(m.a);
    }
    if (m.t === 'tx' && m.line?.text) setTxLines((l) => l.some((x) => x.id === m.line.id) ? l : [...l, m.line].slice(-2000));
  }, []); // eslint-disable-line

  const showReaction = (r: typeof REACTIONS[number]) => {
    const key = Date.now() + Math.random();
    setFloats((f) => [...f, { key, icon: r.i, x: 10 + Math.random() * 25 }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 2600);
  };
  const react = (r: typeof REACTIONS[number]) => { showReaction(r); broadcast({ t: 'react', k: r.k }); };
  const canSell = hostPowers || !roomRules.hostProducts;
  const pushToAll = (p: Product) => { setDrop(p); setStageOffer(true); broadcast({ t: 'push', p }); };
  const saveProduct = async (base: Draft) => {
    let p: Product = { id: `lp-${Date.now()}`, ...base };
    if (user?.id) {
      try {
        const { data } = await supabase.from('user_live_products').insert({ user_id: user.id, ...base }).select('id').single();
        if (data?.id) p = { ...p, id: data.id as unknown as string };
      } catch { /* table unavailable — keep the local id */ }
    }
    setCatalog((c) => [...c, p]);
    broadcast({ t: 'product', p });
  };
  const deleteProduct = (pid: string) => {
    setCatalog((c) => c.filter((x) => x.id !== pid));
    if (drop?.id === pid) setDrop(null);
    broadcast({ t: 'remove', id: pid });
    if (user?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(pid)) {
      supabase.from('user_live_products').delete().eq('id', pid).eq('user_id', user.id).then(() => {}, () => {});
    }
  };
  const pkgProduct = (k: Package): Product => ({ id: `pkg-${k.id}`, pkg: k.id, name: k.name, price: k.price, interval: k.interval, tag: k.tag, perks: k.perks, brochure: k.brochure, image: absUrl(k.image) });
  const addPackage = (k: Package, push = false) => {
    const p = pkgProduct(k);
    setCatalog((c) => c.some((x) => x.id === p.id) ? c : [...c, p]);
    broadcast({ t: 'product', p });
    if (push) pushToAll(p);
  };

  // Stage control: who is on stage, who is pinned, audience mode.
  const audience = isHost ? rules.audience : roomRules.audience;
  const hideCount = isHost ? rules.hideCount : roomRules.hideCount;
  const canSpeak = hostPowers || camMode || !audience || allowed.includes(id);
  const pinned = isHost ? spotlight : (localPin !== undefined ? localPin : spotlight);
  const roomState = { host: id, spot: spotlight, audience: rules.audience, allowed, banned, hands, hideCount: rules.hideCount, hostProducts: rules.hostProducts, muteEntry: rules.muteEntry };
  const roomRef = useRef(roomState);
  roomRef.current = roomState;
  const syncRoom = useCallback(() => { if (isHost) sendRef.current({ t: 'room', ...roomRef.current }); }, [isHost]);
  const catRef = useRef(catalog); catRef.current = catalog;
  // Late joiners: host resends the room catalog whenever someone joins.
  useEffect(() => { if (isHost) catRef.current.forEach((p) => sendRef.current({ t: 'product', p })); }, [peerCount, token, isHost]);
  useEffect(() => { syncRoom(); }, [spotlight, rules, allowed, peerCount, token, syncRoom]);
  const onPin = (who: string | null) => { if (isHost) setSpotlight(who); else setLocalPin(who); };
  const onMod: Moderate = (to, a) => {
    if (a === 'unmute' || a === 'camon') { setAllowed((l) => l.includes(to) ? l : [...l, to]); setNotice(t(a === 'unmute' ? 'room.n.askedMic' : 'room.n.askedCam')); }
    if (a === 'allow') setAllowed((l) => l.includes(to) ? l : [...l, to]);
    if (a === 'revoke') setAllowed((l) => l.filter((x) => x !== to));
    if (a === 'kick') {
      // In-app two-step confirm: window.confirm() never surfaces in the app
      // webview, so the first Remove tap arms it and shows the notice; the
      // second tap actually removes them.
      if (armKickId !== to) {
        setArmKickId(to);
        setNotice(t('room.n.removeAgain'));
        return;
      }
      setArmKickId(null);
      setBanned((l) => l.includes(to) ? l : [...l, to]);
      if (spotlight === to) setSpotlight(null);
      setNotice(t('room.n.removed'));
    }
    if (a === 'allow' || a === 'unmute' || a === 'kick') setHands((l) => l.filter((h) => h !== to));
    broadcast({ t: 'mod', to, a });
  };
  useEffect(() => { if (!canSpeak) { setMic(false); setCam(false); } }, [canSpeak]);
  useSpeechTranscriber(txOn && mic && !!token, (text) => {
    const line: TxLine = { id: `${id}-${Date.now()}`, speaker: displayName, text, ts: Date.now() };
    setTxLines((l) => [...l, line].slice(-2000));
    broadcast({ t: 'tx', line });
    saveLiveLog(name, 'transcript', displayName, text, user?.id);
  });
  const toggleTx = () => { setTxOn((v) => { if (!v && !mic) setNotice(t('room.n.txMic')); return !v; }); };
  // Journal: a session notepad. The draft and saved notes persist on this
  // device per room; "Save note to Genius" also drops the note into the
  // user's Genius bubble thread.
  const journalKey = `sfh-journal-${name}`;
  const [journal, setJournal] = useState<string>(() => { try { return localStorage.getItem(`${journalKey}-draft`) || ''; } catch { return ''; } });
  const [savedNotes, setSavedNotes] = useState<{ ts: number; text: string }[]>(() => { try { return JSON.parse(localStorage.getItem(`${journalKey}-saved`) || '[]'); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(`${journalKey}-draft`, journal); } catch { /* private mode */ } }, [journal, journalKey]);
  useEffect(() => { try { localStorage.setItem(`${journalKey}-saved`, JSON.stringify(savedNotes.slice(0, 50))); } catch { /* private mode */ } }, [savedNotes, journalKey]);
  // Append a message to the user's Genius bubble thread: written to the
  // durable thread store (cold start) and dispatched as an event the mounted
  // bubble adopts immediately. Deduped by exact content on both sides.
  const appendToGenius = (content: string) => {
    try {
      const KEY = 'sfh:genius:thread:v1';
      const cur = durableGetSync<{ role: string; content: string }[]>(KEY) || [];
      if (!cur.some((m) => m?.content === content)) durableSet(KEY, [...cur, { role: 'assistant', content }].slice(-80));
    } catch { /* the bubble also adopts via the event below */ }
    window.dispatchEvent(new CustomEvent('sfh:genius:append', { detail: { content } }));
    if (content.startsWith('📓') || content.startsWith('📋')) {
      try {
        const JKEY = 'sfh:genius:journal:v1';
        const entries = durableGetSync<{ ts: number; kind: string; content: string }[]>(JKEY) || [];
        if (!entries.some((e) => e?.content === content)) durableSet(JKEY, [{ ts: Date.now(), kind: content.startsWith('📓') ? 'note' : 'transcript', content }, ...entries].slice(0, 50));
      } catch { /* journal store is best-effort */ }
    }
  };
  const saveNoteToGenius = () => {
    const text = journal.trim(); if (!text) return;
    appendToGenius(`📓 Journal note — live session "${name}" • ${new Date().toLocaleString()}\n\n${text}`);
    setSavedNotes((n) => [{ ts: Date.now(), text }, ...n]);
    setJournal('');
    setNotice(t('room.n.noteSaved'));
  };
  // After the meeting: the full transcript lands in the user's Genius bubble,
  // so they can ask Genius anything about the call ("what did we decide?",
  // "what did Ana say about pricing?") and it answers from the transcript.
  const geniusTxRef = useRef(false);
  useEffect(() => {
    if (!left) { geniusTxRef.current = false; return; }
    if (camMode || geniusTxRef.current || txLines.length === 0) return;
    geniusTxRef.current = true;
    const clock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const body = txLines.slice(-400).map((l) => `[${clock(l.ts)}] ${l.speaker}: ${l.text}`).join('\n');
    const note = txLines.length > 400 ? `\n\n(Showing the last 400 of ${txLines.length} lines — the full record is in your session download/email.)` : '';
    appendToGenius(`📋 Transcript — live session "${name}" • ${new Date().toLocaleString()} • ${txLines.length} lines\nAsk me anything about this meeting.\n\n${body}${note}`);
  }, [left]); // eslint-disable-line
  useEffect(() => { if (!hostPowers && banned.includes(id)) beKicked(); }, [banned, id, hostPowers]); // eslint-disable-line

  // Removed people can knock; the host admits or denies them (works while they're out of the call).
  const [knocks, setKnocks] = useState<{ id: string; name: string }[]>([]);
  const [knockState, setKnockState] = useState<'idle' | 'waiting' | 'denied'>('idle');
  const knockChan = useRef<ReturnType<typeof supabase.channel> | null>(null);
  useEffect(() => {
    if (!isHost && !kicked) return;
    const ch = supabase.channel(`live-knock:${name}`, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'knock' }, ({ payload }) => {
      if (!isHost || !payload?.id) return;
      setKnocks((l) => l.some((k) => k.id === payload.id) ? l : [...l, { id: payload.id, name: payload.name || tr.current('room.someone') }]);
    });
    ch.on('broadcast', { event: 'reply' }, ({ payload }) => {
      if (isHost || payload?.to !== idRef.current) return;
      if (payload.ok) {
        try { localStorage.removeItem(kickKey); } catch { /* ignore */ }
        setKnockState('idle'); setKicked(false); rejoin();
      } else setKnockState('denied');
    });
    ch.subscribe();
    knockChan.current = ch;
    return () => { supabase.removeChannel(ch); knockChan.current = null; };
  }, [isHost, kicked, name, kickKey]);
  const askToJoin = () => {
    setKnockState('waiting');
    knockChan.current?.send({ type: 'broadcast', event: 'knock', payload: { id, name: displayName } });
  };
  const answerKnock = (who: string, ok: boolean) => {
    setKnocks((l) => l.filter((k) => k.id !== who));
    if (ok) setBanned((l) => l.filter((x) => x !== who));
    knockChan.current?.send({ type: 'broadcast', event: 'reply', payload: { to: who, ok } });
  };
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(t); } }, [notice]);

  // Checkout through Startup Factory Hub's Stripe account.
  const returnUrl = () => { const u = new URL(window.location.href); u.searchParams.delete('checkout'); return u.toString(); };
  const pay = async (key: string, body: Record<string, unknown>) => {
    setPaying(key);
    try {
      const { data, error } = await supabase.functions.invoke('live-checkout', { body: { ...body, room: name, returnUrl: returnUrl() } });
      if (error || !data?.url) throw new Error(data?.error || error?.message || 'Checkout failed');
      window.open(data.url, '_blank', 'noopener');
    } catch (e: any) { console.warn('Checkout failed', e); setNotice(t('room.n.checkoutFailed')); }
    setPaying('');
  };
  const buy = (p: Product) => p.pkg ? pay(p.id, { pkg: p.pkg }) : (addToCart(p), undefined);
  useEffect(() => {
    if (/checkout=success/.test(window.location.search)) { localStorage.removeItem('ie-live-cart'); setCartTick((n) => n + 1); setNotice(tr.current('room.n.paid')); }
  }, []);

  const [shareOn, setShareOn] = useState(false);
  const stopShare = () => { setShareOn(false); setScreenStream(null); setSharing(false); };
  const onShareStream = (s: MediaStream) => {
    setScreenStream(s); setSharing(true);
    setTimeout(() => { if (screenRef.current) screenRef.current.srcObject = s; }, 0);
  };
  const toggleShare = async () => {
    if (sharing || shareOn) { if (!token) screenStream?.getTracks().forEach((t) => t.stop()); stopShare(); return; }
    if (presenting) present(null);
    if (token) { setShareOn(true); return; } // LiveKit asks for the screen and sends it to everyone
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: true });
      onShareStream(s);
      s.getVideoTracks()[0].onended = stopShare;
    } catch { /* cancelled */ }
  };
  const presentMine = useRef(false);
  const present = (p: typeof presenting, share = true) => { setPresenting(p); presentMine.current = !!p; if (share) broadcast({ t: 'present', p }); };
  // Re-send what I'm presenting so people who join later see it too.
  useEffect(() => { if (presentMine.current && presenting) broadcast({ t: 'present', p: presenting }); }, [peerCount, token]); // eslint-disable-line
  const onFiles = async (list: FileList | null) => {
    const f = list?.[0];
    if (!f) return;
    setPop(null);
    if (sharing) toggleShare();
    // Files are uploaded so everyone in the call can open the same copy.
    setNotice(t('room.uploading'));
    const path = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error } = await supabase.storage.from('live-shares').upload(path, f, { contentType: f.type || undefined });
    if (error) { setNotice(t('room.uploadFailed').replace('{name}', f.name)); return; }
    const { data } = await supabase.storage.from('live-shares').createSignedUrl(path, 60 * 60 * 24 * 7);
    const url = data?.signedUrl;
    if (!url) { setNotice(t('room.uploadFailed').replace('{name}', f.name)); return; }
    setNotice('');
    const lower = f.name.toLowerCase();
    if (f.type.startsWith('image/')) present({ name: f.name, url, kind: 'image' });
    else if (f.type.startsWith('video/')) present({ name: f.name, url, kind: 'video' });
    else if (f.type === 'application/pdf' || lower.endsWith('.pdf')) present({ name: f.name, url, kind: 'pdf' });
    else if (/\.(pptx?|docx?|xlsx?)$/.test(lower)) present({ name: f.name, url: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`, kind: 'link' });
    else present({ name: f.name, url, kind: 'link' });
  };
  const beginRecording = (stream: MediaStream, cleanup: () => void) => {
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    let mr: MediaRecorder;
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 }) : new MediaRecorder(stream); }
    catch { cleanup(); setNotice(t('room.n.recFailed')); return null; }
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      cleanup();
      const type = mr.mimeType || mime || 'video/webm';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      if (chunks.length) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(chunks, { type }));
        a.download = `Startup-Factory-${name}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${ext}`;
        document.body.appendChild(a); a.click(); a.remove();
        setNotice(t('room.n.recSaved'));
      }
      recRef.current = null; setRec(false);
    };
    mr.start(1000); recRef.current = mr; setRec(true); setRecSecs(0);
    return mr;
  };
  const toggleRec = async () => {
    if (recRef.current) { if (recRef.current.state !== 'inactive') recRef.current.stop(); return; }
    if (typeof MediaRecorder === 'undefined') { setNotice(t('room.n.recUnsupported')); return; }

    // Desktop: capture the tab itself (video + system audio), plus the mic.
    if (navigator.mediaDevices?.getDisplayMedia) {
      let screen: MediaStream;
      try {
        screen = await (navigator.mediaDevices as any).getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
      } catch { setNotice(t('room.n.recCancelled')); return; }
      let mic: MediaStream | null = null;
      try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* no mic */ }
      // Mix tab/system audio and the host microphone into one track so everything is heard.
      let ac: AudioContext | null = null;
      const audioTracks: MediaStreamTrack[] = [];
      try {
        ac = new AudioContext();
        const dest = ac.createMediaStreamDestination();
        let any = false;
        [screen, mic].forEach((s) => { if (s && s.getAudioTracks().length) { ac!.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(dest); any = true; } });
        if (any) audioTracks.push(...dest.stream.getAudioTracks());
      } catch { audioTracks.push(...screen.getAudioTracks(), ...(mic?.getAudioTracks() || []).slice(0, 1)); }
      const stream = new MediaStream([...screen.getVideoTracks(), ...audioTracks]);
      const mr = beginRecording(stream, () => { screen.getTracks().forEach((t) => t.stop()); mic?.getTracks().forEach((t) => t.stop()); ac?.close().catch(() => {}); });
      if (mr) screen.getVideoTracks()[0]?.addEventListener('ended', () => { if (mr.state !== 'inactive') mr.stop(); });
      return;
    }

    // Mobile browsers have no screen capture: composite the room view itself
    // (every video tile and the stage hero, in the layout on screen) onto a
    // canvas and record that, with the mic and everyone's audio mixed in.
    const stage = stageRef.current;
    if (!stage || !('captureStream' in HTMLCanvasElement.prototype)) { setNotice(t('room.n.recUnsupported')); return; }
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setNotice(t('room.n.recUnsupported')); return; }
    let mic: MediaStream | null = null;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* no mic */ }
    let ac: AudioContext | null = null;
    const audioTracks: MediaStreamTrack[] = [];
    try {
      ac = new AudioContext();
      try { await ac.resume(); } catch { /* already running */ }
      const dest = ac.createMediaStreamDestination();
      const sources = new Set<MediaStream>();
      if (mic && mic.getAudioTracks().length) sources.add(new MediaStream(mic.getAudioTracks()));
      document.querySelectorAll('audio').forEach((el) => {
        const s = (el as HTMLAudioElement).srcObject as MediaStream | null;
        if (s && s.getAudioTracks().length) sources.add(new MediaStream(s.getAudioTracks()));
      });
      let any = false;
      sources.forEach((s) => { try { ac!.createMediaStreamSource(s).connect(dest); any = true; } catch { /* one bad source */ } });
      if (any) audioTracks.push(...dest.stream.getAudioTracks());
    } catch { if (mic) audioTracks.push(...mic.getAudioTracks().slice(0, 1)); }
    const vstream = (canvas as any).captureStream(30) as MediaStream;
    const stream = new MediaStream([...vstream.getVideoTracks(), ...audioTracks]);

    // Cross-origin presentation images are reloaded CORS-clean so they can
    // be drawn without blanking the recording.
    const corsImgs = new Map<string, HTMLImageElement>();
    const getCorsImg = (src: string) => {
      let im = corsImgs.get(src);
      if (!im) { im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; corsImgs.set(src, im); }
      return im.complete && im.naturalWidth > 0 ? im : null;
    };
    const drawFit = (src: CanvasImageSource, sw: number, sh: number, x: number, y: number, w: number, h: number, contain: boolean) => {
      try {
        if (!sw || !sh) { ctx.drawImage(src as any, x, y, w, h); return; }
        const s = contain ? Math.min(w / sw, h / sh) : Math.max(w / sw, h / sh);
        const dw = sw * s, dh = sh * s;
        if (contain) { ctx.fillStyle = '#09090b'; ctx.fillRect(x, y, w, h); ctx.drawImage(src as any, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
        else ctx.drawImage(src as any, (sw - w / s) / 2, (sh - h / s) / 2, w / s, h / s, x, y, w, h);
      } catch { /* skip this element */ }
    };
    let raf = 0;
    const paint = () => {
      const sr = stage.getBoundingClientRect();
      ctx.fillStyle = '#09090b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (sr.width > 0 && sr.height > 0) {
        const scale = Math.min(canvas.width / sr.width, canvas.height / sr.height);
        const ox = (canvas.width - sr.width * scale) / 2, oy = (canvas.height - sr.height * scale) / 2;
        const rectOf = (el: Element) => { const r = el.getBoundingClientRect(); return { x: ox + (r.left - sr.left) * scale, y: oy + (r.top - sr.top) * scale, w: r.width * scale, h: r.height * scale }; };
        // Presented documents (iframes) cannot be drawn — hold their place with a labelled card.
        stage.querySelectorAll('iframe, object').forEach((el) => {
          const { x, y, w, h } = rectOf(el);
          if (w < 4 || h < 4) return;
          ctx.fillStyle = '#18181b'; ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#e4e4e7'; ctx.font = '600 28px system-ui, sans-serif'; ctx.textAlign = 'center';
          try { ctx.fillText(presenting?.name || 'Presentation', x + w / 2, y + h / 2, Math.max(60, w - 48)); } catch { /* long names */ }
        });
        stage.querySelectorAll('video, img').forEach((el) => {
          const { x, y, w, h } = rectOf(el);
          if (w < 4 || h < 4) return;
          if (el instanceof HTMLVideoElement) {
            drawFit(el, el.videoWidth, el.videoHeight, x, y, w, h, el.className.includes('object-contain'));
            const label = el.parentElement?.querySelector('[data-name]')?.textContent?.trim();
            if (label && el.videoWidth > 0) {
              const bh = Math.max(18, h * 0.12);
              ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y + h - bh, w, bh);
              ctx.fillStyle = '#ffffff'; ctx.font = `${Math.max(11, Math.round(bh * 0.55))}px ui-monospace, monospace`; ctx.textAlign = 'left';
              try { ctx.fillText(label, x + 8, y + h - bh * 0.32, Math.max(40, w - 12)); } catch { /* skip */ }
            }
          } else if (el instanceof HTMLImageElement) {
            const src = el.currentSrc || el.src;
            const clean = !src || src.startsWith('blob:') || src.startsWith('data:') || src.startsWith(window.location.origin);
            if (clean) drawFit(el, el.naturalWidth, el.naturalHeight, x, y, w, h, el.className.includes('object-contain'));
            else { const ci = getCorsImg(src); if (ci) drawFit(ci, ci.naturalWidth, ci.naturalHeight, x, y, w, h, el.className.includes('object-contain')); }
          }
        });
      }
      raf = requestAnimationFrame(paint);
    };
    paint();
    beginRecording(stream, () => { cancelAnimationFrame(raf); vstream.getTracks().forEach((t) => t.stop()); mic?.getTracks().forEach((t) => t.stop()); ac?.close().catch(() => {}); });
  };
  const openLink = () => {
    if (!link.trim()) return;
    const url = link.startsWith('http') ? link : `https://${link}`;
    present({ name: url, url, kind: 'link' });
    setLink(''); setPop(null);
  };

  const inviteUrl = (() => {
    const host = /lovable\.app$|localhost/.test(window.location.hostname) ? 'https://startupfactoryhub.com' : window.location.origin;
    const u = new URL(`${host}/live-video`);
    u.searchParams.set('room', name);
    if (hostId) u.searchParams.set('host', hostId);
    return u.toString();
  })();
  const copyInvite = () => { navigator.clipboard?.writeText(inviteUrl); setCopied(true); setTimeout(() => setCopied(false), 1200); };
  const cartItems = useMemo(readCart, [cartTick]); // eslint-disable-line
  const totalPeers = token ? peerCount : 1;
  const copyCamLink = async () => {
    const u = new URL(window.location.href);
    u.searchParams.set('room', name);
    u.searchParams.set('cam', '1');
    u.searchParams.delete('host');
    try { await navigator.clipboard.writeText(u.toString()); setNotice(t('room.n.camLink')); }
    catch { setNotice(u.toString()); }
  };
  // ---------- Broadcast to linked social accounts (live-broadcast fn) ----------
  const openBroadcast = async () => {
    setBcBusy(true);
    try {
      const [acc, st] = await Promise.all([
        supabase.functions.invoke('live-broadcast', { body: { action: 'accounts' } }),
        supabase.functions.invoke('live-broadcast', { body: { action: 'status', room: name } }),
      ]);
      if (acc.error) throw new Error(acc.data?.error || acc.error.message || 'Could not load your accounts');
      setBcAccounts(acc.data?.accounts ?? []);
      const liveRows = (st.data?.broadcasts ?? []).filter((b: any) => b.status === 'live');
      if (liveRows.length) {
        setBcLive(true);
        setBcResults(liveRows.map((b: any) => ({ platform: b.platform, ok: true, liveUrl: b.live_url })));
        setBcSel((s) => s.length ? s : liveRows.map((b: any) => b.platform));
      }
    } catch (e: any) { console.warn('Broadcast accounts failed', e); setNotice(t('room.n.castFailed')); }
    setBcBusy(false);
  };
  const startBroadcast = async () => {
    if (!bcSel.length || bcBusy) return;
    setBcBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('live-broadcast', { body: { action: 'start', room: name, title: bcTitle.trim() || 'Live on Startup Factory Hub', platforms: bcSel } });
      if (error) throw new Error(data?.error || error.message || 'Broadcast failed to start');
      setBcResults(data?.results ?? []);
      if (data?.ok) { setBcLive(true); setNotice(t('room.n.castLive')); }
      else setNotice(t('room.n.castFailed'));
    } catch (e: any) { console.warn('Broadcast failed', e); setNotice(t('room.n.castFailed')); }
    setBcBusy(false);
  };
  const stopBroadcast = async () => {
    if (bcBusy) return;
    setBcBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('live-broadcast', { body: { action: 'stop', room: name } });
      if (error) throw new Error(data?.error || error.message || 'Could not stop the broadcast');
      setBcLive(false);
      setBcResults(null);
      setNotice(t('room.n.castStopped'));
    } catch (e: any) { console.warn('Broadcast stop failed', e); setNotice(t('room.n.castFailed')); }
    setBcBusy(false);
  };
  const toggleBcPlatform = (p: string) => setBcSel((s) => s.includes(p) ? s.filter((x) => x !== p) : [...s, p]);
  const checkout = () => { if (cartItems.length) pay('cart', { items: cartItems }); };

  const rejoin = () => { setConnError(''); setLeft(false); setSeconds(0); setToken(''); setMintNonce((n) => n + 1); };
  const fmtClock = (ts: number) => new Date(ts).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  const recordFacts = (): [string, string][] => [
    [t('room.mail.room'), title],
    [t('room.mail.date'), new Date().toLocaleString(language)],
    [t('room.mail.duration'), fmtTime(seconds)],
  ];
  const emailRecord = async () => {
    const to = recEmail.trim();
    if (!to || recState === 'sending') return;
    setRecState('sending');
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const facts = recordFacts().map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join('<br>');
    const lines = txLines.slice(0, 450).map((l) => `<b>${esc(l.speaker)}</b> <span style="color:#9ca3af">${fmtClock(l.ts)}</span> ${esc(l.text)}`).join('<br>');
    const more = txLines.length > 450 ? `<br><br>${esc(t('room.mail.more').replace('{n}', String(txLines.length - 450)))}` : '';
    const { error } = await supabase.functions.invoke('send-notification-email', {
      body: { to, title: t('room.mail.title').replace('{room}', title), message: `${esc(t('room.mail.intro'))}<br><br>${facts}<br><br>${lines}${more}`, type: 'session-record', recipientName: displayName },
    });
    setRecState(error ? 'error' : 'sent');
  };
  const downloadRecord = () => {
    const text = ['Startup Factory Hub', ...recordFacts().map(([k, v]) => `${k}: ${v}`), '', ...txLines.map((l) => `[${fmtClock(l.ts)}] ${l.speaker}: ${l.text}`)].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = `session-record-${name}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  if (kicked) {
    return (
      <RoomEnd title={t('room.kicked')}>
        {knockState === 'waiting' ? <p role="status" className="text-muted-foreground">{t('room.knockSent')}</p> : (
          <>
            {knockState === 'denied' && <p className="text-muted-foreground">{t('room.knockDenied')}</p>}
            <button type="button" onClick={askToJoin} className="room-btn room-btn-main min-h-11">{t('room.knock')}</button>
          </>
        )}
      </RoomEnd>
    );
  }

  if (left) {
    return (
      <RoomEnd title={t('room.left')}>
        {!camMode && txLines.length > 0 && <RecordOffer lines={txLines.length} email={recEmail} onEmail={setRecEmail} state={recState} onSend={emailRecord} onDownload={downloadRecord} />}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={rejoin} className="room-btn room-btn-main min-h-11">{t('room.rejoin')}</button>
          {!portalMode && <a href={user ? '/dashboard' : '/'} className="room-btn min-h-11">{t(user ? 'room.toDashboard' : 'room.toSite')}</a>}
        </div>
      </RoomEnd>
    );
  }

  const leave = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    forgetEntry(name);
    setLeft(true);
  };
  const speak = (turn: () => void) => () => (canSpeak ? turn() : setNotice(t('room.n.needInvite')));
  const handUp = hands.includes(id);
  const toggleHand = () => {
    setHands((l) => (handUp ? l.filter((h) => h !== id) : [...l, id]));
    broadcast({ t: 'hand', id, name: displayName, up: !handUp });
  };
  const open = (which: typeof pop) => () => setPop((p) => (p === which ? null : which));
  const show = (which: Panel) => () => { setPanel((p) => (p === which ? null : which)); setPop(null); };
  const seesPeople = hostPowers || !hideCount;
  const captions = txOn && !camMode && Date.now() - heardAt < 8000 ? txLines.slice(-2) : [];
  const badge = (n: number) => n > 0 && <span className="room-badge">{n > 99 ? '99+' : n}</span>;

  const hero = sharing || presenting ? (
    <div className="relative h-full w-full">
      {sharing ? <video ref={screenRef} autoPlay muted playsInline className="h-full w-full object-contain" />
        : presenting && (presenting.kind === 'image' ? <img src={presenting.url} alt={presenting.name} className="h-full w-full object-contain" />
          : presenting.kind === 'video' ? <video src={presenting.url} controls autoPlay className="h-full w-full object-contain" />
          : presenting.kind === 'pdf' ? <object data={presenting.url} type="application/pdf" className="h-full w-full bg-white"><a href={presenting.url} target="_blank" rel="noreferrer" className="room-link block p-6">{presenting.name}</a></object>
          : <iframe title={presenting.name} src={presenting.url.includes('docs.google.com') ? presenting.url.replace(/\/edit.*$/, '/preview') : presenting.url} className="h-full w-full bg-white" />)}
      <button type="button" onClick={() => (sharing ? toggleShare() : present(null))} className="room-btn absolute left-2 top-2 bg-background">{t(sharing ? 'room.stopShare' : 'room.stopPresent')}</button>
    </div>
  ) : null;

  const side = panel && (
    <>
      {panel === 'people' && (token
        ? <RoomPeople isHost={isHost} hostId={hostId} pinned={pinned} onPin={onPin} audience={audience} allowed={allowed} onMod={onMod} hands={hands} />
        : <p className="text-sm text-muted-foreground">{t('room.connecting')}</p>)}
      {panel === 'text' && <TranscriptPanel room={name} lines={txLines} on={txOn} onToggle={toggleTx} />}
      {panel === 'notes' && (
        <div className="space-y-4 text-sm">
          <textarea value={journal} onChange={(e) => setJournal(e.target.value)} aria-label={t('room.notes')} placeholder={t('room.notesWrite')} rows={10} className="room-field resize-y leading-relaxed" />
          <button type="button" onClick={saveNoteToGenius} disabled={!journal.trim()} className="room-btn room-btn-main">{t('room.notesSave')}</button>
          <p className="text-muted-foreground">{t('room.notesAbout')}</p>
          {savedNotes.length > 0 && (
            <ul className="room-list border-t border-border">
              {savedNotes.map((n) => <li key={n.ts}><p className="text-muted-foreground">{fmtClock(n.ts)}</p><p className="whitespace-pre-wrap">{n.text}</p></li>)}
            </ul>
          )}
        </div>
      )}
      {panel === 'shop' && (
        <RoomShop
          catalog={catalog} drop={drop} canSell={canSell} paying={paying} onBuy={buy} onPush={pushToAll} onDelete={deleteProduct}
          onPackage={addPackage} onSave={saveProduct} cart={cartItems} onRemove={removeFromCart} onCheckout={checkout}
        />
      )}
      {panel === 'host' && hostPowers && (
        <RoomHost
          rules={rules} onRule={(key, on) => setRules((r) => ({ ...r, [key]: on }))} stats={stats}
          broadcast={{ accounts: bcAccounts, picked: bcSel, title: bcTitle, busy: bcBusy, live: bcLive, results: bcResults }}
          onLoad={openBroadcast} onPick={toggleBcPlatform} onTitle={setBcTitle} onStart={startBroadcast} onStop={stopBroadcast}
        />
      )}
    </>
  );

  const body = (
    <div className="room dark">
      <div className="room-main" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
        <header className="room-top">
          <img src={sfhLogo} alt="Startup Factory Hub" className="h-8 shrink-0 object-contain" />
          <h1>{title}</h1>
          {token && !connError ? <ConnBadge /> : <span role="status" className="room-live">{t(connError ? 'room.offline' : 'room.connecting')}</span>}
          {rec && <span data-rec className="room-live">{t('room.recording')} {fmtTime(recSecs)}</span>}
          <span className="ms-auto hidden sm:inline">{fmtTime(seconds)}</span>
          {seesPeople && !camMode && (
            <button type="button" onClick={show('people')} aria-label={t('room.inCall').replace('{n}', String(totalPeers))} className="room-btn ms-auto sm:ms-0"><Users className="h-4 w-4" />{totalPeers}</button>
          )}
          {!camMode && <button type="button" onClick={copyInvite} className="room-btn">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}<span className="hidden sm:inline">{t(copied ? 'room.copied' : 'room.copyInvite')}</span></button>}
        </header>

        <div className="relative min-h-0 flex-1">
          <div ref={stageRef} className="h-full px-1">
            {token ? (
              <LiveStage
                isHost={isHost} hostId={hostId} pinned={pinned} onPin={onPin} autoFollow={rules.autoFollow} audience={audience} allowed={allowed}
                onMod={onMod} hands={hands} hero={hero} localAvatar={profile?.avatar_url} mobile={mobile} portal={portalMode}
              />
            ) : (
              <div className="room-tile">
                {hero || (cam
                  ? <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
                  : <div className="absolute inset-0 flex items-center justify-center">
                      {profile?.avatar_url ? <img src={profile.avatar_url} alt="" data-big className="room-face" /> : <span data-big className="room-face">{initials(displayName)}</span>}
                    </div>)}
                {!hero && <span className="room-name absolute bottom-1.5 left-1.5"><span data-name className="truncate">{displayName} ({t('room.you')})</span></span>}
              </div>
            )}
          </div>

          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
            {floats.map((f) => <span key={f.key} className="room-float" style={{ insetInlineEnd: `${f.x}%` }}><f.icon className="h-10 w-10 fill-current text-accent" /></span>)}
          </div>

          <div className="absolute end-3 top-3 z-50 flex w-[min(22rem,calc(100%-1.5rem))] flex-col gap-2 empty:hidden">
            {connError && (
              <div role="alert" className="room-note">
                <p className="flex gap-2 font-semibold"><AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />{t(connError === 'elsewhere' ? 'room.elsewhere' : 'room.connFailed')}</p>
                <p className="mt-1 text-muted-foreground">{t(connError === 'elsewhere' ? 'room.elsewhereSub' : 'room.connFailedSub')}</p>
                <button type="button" onClick={() => { setConnError(''); setToken(''); setMintNonce((n) => n + 1); }} className="room-btn room-btn-main mt-3">{t(connError === 'elsewhere' ? 'room.useHere' : 'room.retry')}</button>
              </div>
            )}
            {hostAsk && (
              <div role="alert" className="room-note">
                <p className="font-semibold">{t(hostAsk === 'unmute' ? 'room.askedMic' : 'room.askedCam')}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => { if (hostAsk === 'unmute') setMic(true); else setCam(true); setHostAsk(null); }} className="room-btn room-btn-main">{t('room.turnOn')}</button>
                  <button type="button" onClick={() => setHostAsk(null)} className="room-btn">{t('room.notNow')}</button>
                </div>
              </div>
            )}
            {isHost && knocks.map((k) => (
              <div key={k.id} role="alert" className="room-note">
                <p className="font-semibold">{t('room.knocks').replace('{name}', k.name)}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => answerKnock(k.id, true)} className="room-btn room-btn-main">{t('room.letIn')}</button>
                  <button type="button" onClick={() => answerKnock(k.id, false)} className="room-btn">{t('room.decline')}</button>
                </div>
              </div>
            ))}
            {drop && stageOffer && !camMode && (
              <div className="room-note flex gap-3">
                <Thumb p={drop} className="h-14 w-14" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{drop.name}</p>
                  <p className="text-muted-foreground">{priceLabel(drop)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" disabled={paying === drop.id} onClick={() => buy(drop)} className="room-btn room-btn-main">{t(paying === drop.id ? 'room.opening' : drop.pkg ? 'room.subscribe' : 'room.toCart')}</button>
                    {drop.brochure && <a href={drop.brochure} target="_blank" rel="noreferrer" className="room-link">{t('room.brochure')}</a>}
                  </div>
                </div>
                <button type="button" aria-label={t('room.dismiss')} onClick={() => setStageOffer(false)} className="room-icon !h-8 !w-8"><X className="h-4 w-4" /></button>
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex flex-col items-center gap-2">
            {captions.length > 0 && <div className="room-captions max-w-3xl">{captions.map((l) => <p key={l.id}><span className="font-semibold">{l.speaker}</span> {l.text}</p>)}</div>}
            <p role="status" className={notice ? 'room-note' : 'sr-only'}>{notice}</p>
          </div>

          {pop && <div aria-hidden="true" className="absolute inset-0 z-[39]" onClick={() => setPop(null)} />}
          {pop === 'bg' && <BackgroundPicker choice={bg} onChoose={setBg} onClose={() => setPop(null)} />}
          {pop === 'present' && (
            <div data-at="center" className="room-pop space-y-3">
              <h2 className="font-semibold">{t('room.present')}</h2>
              <form onSubmit={(e) => { e.preventDefault(); openLink(); }} className="flex gap-2">
                <input autoFocus value={link} onChange={(e) => setLink(e.target.value)} aria-label={t('room.presentLink')} placeholder={t('room.presentLink')} className="room-field" />
                <button type="submit" disabled={!link.trim()} className="room-btn room-btn-main min-h-10">{t('room.open')}</button>
              </form>
              <button type="button" onClick={() => fileInput.current?.click()} className="room-btn min-h-10 w-full"><Upload className="h-4 w-4" />{t('room.presentFile')}</button>
              <p className="text-xs text-muted-foreground">{t('room.presentAbout')}</p>
            </div>
          )}
          {pop === 'react' && (
            <div data-at="center" className="room-pop !w-fit !p-1.5">
              <div className="flex gap-1">
                {REACTIONS.map((r) => <button key={r.k} type="button" aria-label={t(`room.react.${r.k}`)} title={t(`room.react.${r.k}`)} onClick={() => react(r)} className="room-icon !h-12 !w-12"><r.i className="h-6 w-6" /></button>)}
              </div>
            </div>
          )}
          {pop === 'more' && (
            <div data-at="end" className="room-pop room-menu !w-64 !p-1.5" onClick={(e) => { if ((e.target as HTMLElement).closest('[data-close]')) setPop(null); }}>
              <div className="room-narrow">
                <Item icon={Sparkles} label={t('room.bg')} onClick={() => setPop('bg')} />
                <Item icon={Presentation} label={t('room.present')} onClick={() => setPop('present')} />
                <Item icon={Smile} label={t('room.react')} onClick={() => setPop('react')} />
                <Item close icon={MonitorUp} label={t(sharing ? 'room.stopShare' : 'room.share')} onClick={toggleShare} />
                <Item close icon={Captions} label={t(txOn ? 'room.captionsOff' : 'room.captionsOn')} onClick={toggleTx} />
                {seesPeople && <Item close icon={Users} label={t('room.people')} onClick={() => setPanel('people')} />}
                <Item close icon={FileText} label={t('room.transcript')} onClick={() => setPanel('text')} />
                <Item close icon={NotebookPen} label={t('room.notes')} onClick={() => setPanel('notes')} />
                {hostPowers && <Item close icon={SlidersHorizontal} label={t('room.hostTools')} onClick={() => setPanel('host')} />}
              </div>
              {hostPowers && <Item close icon={Circle} label={t(rec ? 'room.recStop' : 'room.recStart')} onClick={toggleRec} />}
              <Item close icon={SwitchCamera} label={t('room.addCam')} onClick={copyCamLink} />
              {!isHost && canClaimHost && <Item close icon={Crown} label={t('room.claimHost')} onClick={claimHost} />}
            </div>
          )}
        </div>

        <footer className="room-bar">
          {camMode ? (
            <>
              <div>
                <Ctl icon={SwitchCamera} label={t('room.flip')} onClick={() => flipRef.current()} />
                <Ctl icon={cam ? Video : VideoOff} label={t('room.cam')} off={!cam} onClick={() => setCam((v) => !v)} />
              </div>
              <Ctl leave icon={PhoneOff} label={t('room.leave')} onClick={leave} />
            </>
          ) : (
            <>
              <div>
                <Ctl icon={mic ? Mic : MicOff} label={t('room.mic')} off={!mic} onClick={speak(() => setMic((v) => !v))} />
                <Ctl icon={cam ? Video : VideoOff} label={t('room.cam')} off={!cam} onClick={speak(() => setCam((v) => !v))} />
                <Ctl wide icon={Sparkles} label={t('room.bg')} expanded={pop === 'bg'} onClick={open('bg')} />
              </div>
              <div>
                <Ctl wide icon={MonitorUp} label={t('room.share')} on={sharing} onClick={toggleShare} />
                <Ctl wide icon={Presentation} label={t('room.present')} expanded={pop === 'present'} onClick={open('present')} />
                <Ctl wide icon={Captions} label={t('room.captions')} on={txOn} onClick={toggleTx} />
                <Ctl icon={Hand} label={t('room.hand')} on={handUp} onClick={toggleHand} />
                <Ctl wide icon={Smile} label={t('room.react')} expanded={pop === 'react'} onClick={open('react')} />
              </div>
              <div>
                {seesPeople && <Ctl wide icon={Users} label={t('room.people')} on={panel === 'people'} onClick={show('people')}>{badge(hands.length)}</Ctl>}
                <Ctl icon={MessageSquare} label={t('room.chat')} on={panel === 'chat'} onClick={show('chat')}>{badge(unread)}</Ctl>
                <Ctl icon={ShoppingBag} label={t('room.shop')} on={panel === 'shop'} onClick={show('shop')}>{badge(cartItems.length)}</Ctl>
                <Ctl wide icon={FileText} label={t('room.transcript')} on={panel === 'text'} onClick={show('text')} />
                <Ctl wide icon={NotebookPen} label={t('room.notes')} on={panel === 'notes'} onClick={show('notes')} />
                {hostPowers && <Ctl wide icon={SlidersHorizontal} label={t('room.hostTools')} on={panel === 'host'} onClick={show('host')} />}
                <Ctl icon={MoreHorizontal} label={t('room.more')} expanded={pop === 'more'} onClick={open('more')} />
                <Ctl leave icon={PhoneOff} label={t('room.leave')} onClick={leave} />
              </div>
            </>
          )}
          <input ref={fileInput} type="file" hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        </footer>
      </div>

      {!camMode && (
        <>
          {mobile && panel && <div aria-hidden="true" className="fixed inset-0 z-[55] bg-black/60" onClick={() => setPanel(null)} />}
          <aside aria-label={panel ? t(PANEL_NAMES[panel]) : undefined} className="room-side" style={panel ? undefined : { display: 'none' }}>
            <header>
              <h2>{panel && t(PANEL_NAMES[panel])}</h2>
              <button type="button" aria-label={t('room.closePanel')} onClick={() => setPanel(null)} className="room-icon"><X className="h-4 w-4" /></button>
            </header>
            <div className="room-scroll">
              {/* The chat stays mounted so messages keep arriving and counting. */}
              <div className={panel === 'chat' ? 'h-full' : 'hidden'}>
                {token ? <LiveChat room={name} onCount={setChatCount} onSent={(words) => saveLiveLog(name, 'chat', displayName, words, user?.id)} /> : <LocalChat room={name} onCount={setChatCount} />}
              </div>
              {side}
            </div>
          </aside>
        </>
      )}
    </div>
  );

  if (!token) return body;
  return (
    <LiveKitRoom serverUrl={serverUrl} token={token} connect video={false} audio={false} data-lk-theme="default"
      onConnected={() => { hadConnectedRef.current = true; setConnError(''); }}
      onDisconnected={(reason) => {
        /* AUTO-REJOIN (founder report 2026-10-26): a dropped connection
         * — token expiry at the old 2h TTL, a network blip, a server
         * restart — used to end the meeting for that participant. If
         * they were connected and did NOT press Leave, mint a fresh
         * token and reconnect automatically (max 5 times an hour,
         * then surface the error instead of looping). */
        if (leftRef.current || !hadConnectedRef.current) return;
        hadConnectedRef.current = false;
        // Two windows of the same person would keep throwing each other out.
        if (reason === DisconnectReason.DUPLICATE_IDENTITY) { setConnError('elsewhere'); setToken(''); return; }
        const now = Date.now();
        rejoinLogRef.current = rejoinLogRef.current.filter((t) => now - t < 3600_000);
        if (rejoinLogRef.current.length >= 5) { setConnError('lost'); return; }
        rejoinLogRef.current.push(now);
        setNotice(t('room.n.rejoining'));
        setToken('');
        setMintNonce((n) => n + 1);
      }}
      onError={(e) => { if (!hadConnectedRef.current) setConnError(e.message); }} style={{ height: '100dvh' }}>
      <ShopSync onSend={setSend} onMessage={onShopMessage} />
      <LocalPublisher cam={cam} mic={camMode ? false : mic} onBlocked={(what) => { if (what === 'cam') setCam(false); else setMic(false); setNotice(t('room.blocked')); }} />
      {camMode && <CamFlipBridge register={(fn) => { flipRef.current = fn; }} />}
      <ScreenPublisher on={shareOn} onStream={onShareStream} onEnd={stopShare} onFail={() => setNotice(t('room.n.shareFailed'))} />
      <BackgroundApplier choice={bg} cam={cam} onFail={() => { setBg({ kind: 'none' }); setNotice(t('room.n.bgFailed')); }} />
      <PeerCount onCount={setPeerCount} />
      {body}
      <RoomAudioRenderer />
      <StartAudio label={t('room.startAudio')} className="room-hear" />
    </LiveKitRoom>
  );
}

const PANEL_NAMES: Record<Panel, string> = {
  people: 'room.people', chat: 'room.chat', shop: 'room.shop', text: 'room.transcript', notes: 'room.notes', host: 'room.hostTools',
};

/** One button of the control bar. `wide` ones move into the More menu when the room is narrow. */
function Ctl({ icon: Icon, label, on, expanded, off, leave, wide, onClick, children }: {
  icon: LucideIcon; label: string; on?: boolean; expanded?: boolean; off?: boolean; leave?: boolean; wide?: boolean; onClick: () => void; children?: ReactNode;
}) {
  return (
    <button
      type="button" title={label} onClick={onClick} aria-pressed={off === undefined ? on : !off} aria-expanded={expanded}
      data-off={off || undefined} data-leave={leave || undefined} className={`room-ctl${wide ? ' room-wide' : ''}`}
    >
      <Icon aria-hidden="true" /><span className="room-label">{label}</span>{children}
    </button>
  );
}

function Item({ icon: Icon, label, close, onClick }: { icon: LucideIcon; label: string; close?: boolean; onClick: () => void }) {
  return <button type="button" data-close={close || undefined} onClick={onClick}><Icon aria-hidden="true" className="h-4 w-4" />{label}</button>;
}

// Whoever reloads the page in the middle of a call goes straight back in.
const entryKey = (room: string) => `sfh-live-in:${room}`;
const recallEntry = (room: string): Entry | null => { try { return JSON.parse(sessionStorage.getItem(entryKey(room)) || 'null'); } catch { return null; } };
const forgetEntry = (room: string) => { try { sessionStorage.removeItem(entryKey(room)); } catch { /* private mode */ } };

/** Everyone passes the entrance first: how they look and sound, and their name. Visitors without an account also leave their email. */
export default function LiveVideoRoom(props: LiveVideoRoomProps) {
  const { user, loading } = useAuth();
  const name = props.roomName || props.room || 'live-commerce-room';
  const [entry, setEntry] = useState<Entry | null>(() => recallEntry(name));
  if (loading) return <div className="room dark" />;

  const nameKey = user ? `sfh-live-name:${user.id}` : '';
  let known = '';
  try { known = (nameKey && localStorage.getItem(nameKey)) || ''; } catch { /* private mode */ }
  const params = new URL(window.location.href).searchParams;
  // A second camera of someone already in the call needs no entrance.
  const companion: Entry | null = params.get('cam') === '1' && user && known ? { name: known, mic: false, cam: true, checkin: null } : null;
  const current = companion ?? (entry && !!entry.checkin === !user ? entry : null);

  if (!current) {
    const host = params.get('host');
    return (
      <RoomLobby
        room={name}
        member={!!user}
        defaultName={known || (user?.user_metadata?.full_name as string | undefined) || user?.email?.split('@')[0] || ''}
        live={!!user && name !== 'main' && (!host || host === user.id)}
        onJoin={(e) => {
          try {
            if (nameKey) localStorage.setItem(nameKey, e.name);
            sessionStorage.setItem(entryKey(name), JSON.stringify(e));
          } catch { /* private mode */ }
          setEntry(e);
        }}
      />
    );
  }
  return <LiveVideoRoomInner name={name} identity={props.identity} entry={current} />;
}

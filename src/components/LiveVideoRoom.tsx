import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LiveKitRoom, RoomAudioRenderer, VideoTrack, useParticipants, useConnectionState, useDataChannel, useLocalParticipant, useRoomContext } from '@livekit/components-react';
import '@livekit/components-styles';
import { Track, type LocalParticipant, type LocalVideoTrack } from 'livekit-client';
import {
  Users, Timer, Crown, Mic, MicOff, Video, VideoOff, Hand, X, Plus, MonitorUp, Presentation,
  Heart, Flame, ThumbsUp, PhoneOff, Upload, Sliders, DollarSign, ShoppingBag, Copy, Check,
  MessageSquare, Radio, Circle, Trash2, ImagePlus, Link2, Sparkles, Captions,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { durableGetSync, durableSet } from '@/lib/durableStore';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { ShoppingBag as ShopIcon, FileText, MoreHorizontal, PanelRightClose, PanelRightOpen, ChevronDown, BookOpen, PenLine, SwitchCamera } from 'lucide-react';
import { LiveChat, LocalChat } from './LiveChatPanel';
import LiveStage from './live/LiveStage';
import sfhLogo from '@/assets/sfh-logo-emblem.png';
import { SFH_PACKAGES } from './live/sfhPackages';
import { BackgroundApplier, BackgroundPicker, readBgChoice, type BgChoice } from './live/BackgroundEffects';
import { TranscriptPanel, useSpeechTranscriber, saveLiveLog, type TxLine } from './live/Transcript';
import GuestCheckIn, { readCheckin, type Checkin } from './live/GuestCheckIn';

interface LiveVideoRoomProps { roomName?: string; room?: string; identity?: string; onLeave?: () => void }

type Product = { id: string; name: string; price: number; tag: string; image: string; pkg?: string; interval?: 'month' | 'year'; perks?: string[]; brochure?: string };
type CartItem = { id: string; name: string; price: number; qty: number; image?: string };
const absUrl = (u: string) => { try { return u && !u.startsWith('data:') ? new URL(u, window.location.origin).href : u; } catch { return u; } };
const priceLabel = (p: Product) => `$${p.price.toLocaleString()}${p.interval ? (p.interval === 'year' ? '/yr' : '/mo') : ''}`;
// Old demo-account ids that must never be treated as a room host.
const DEMO_HOST_IDS = ['dc29b196-c2c5-46aa-bdac-8bc762b739c1'];

const initials = (n: string) => n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const REACTIONS = [{ k: 'heart', i: Heart, c: 'text-rose-500' }, { k: 'fire', i: Flame, c: 'text-orange-500' }, { k: 'up', i: ThumbsUp, c: 'text-amber-500' }];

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

// Shrinks an uploaded photo so it can be shared live with everyone in the call.
const shrinkImage = (file: File): Promise<string> => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 240 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    resolve(c.toDataURL('image/webp', 0.72));
    URL.revokeObjectURL(img.src);
  };
  img.onerror = reject;
  img.src = URL.createObjectURL(file);
});

// Sends this person's shared screen (and its sound) to everyone in the room using LiveKit's native screen share.
function ScreenPublisher({ on, onStream, onEnd, onFail }: { on: boolean; onStream: (s: MediaStream) => void; onEnd: () => void; onFail: (msg: string) => void }) {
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
          if (!/NotAllowed|Abort|cancel/i.test(msg)) cbs.current.onFail('Screen share failed. Use Chrome or Edge on a computer and allow screen sharing.');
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
function LocalPublisher({ cam, mic }: { cam: boolean; mic: boolean }) {
  const { localParticipant } = useLocalParticipant();
  const state = useConnectionState();
  const camOnRef = useRef(false);
  useEffect(() => { if (state === 'connected') localParticipant.setCameraEnabled(cam).catch(() => {}); }, [cam, state, localParticipant]);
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
  useEffect(() => { if (state === 'connected') localParticipant.setMicrophoneEnabled(mic).catch(() => {}); }, [mic, state, localParticipant]);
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
  const state = useConnectionState();
  return <span className="font-mono text-[11px] text-zinc-500">{state === 'connected' ? 'Live' : 'Connecting'}</span>;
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

function Toggle({ on, onClick, title, sub }: { on: boolean; onClick: () => void; title: string; sub: string }) {
  return (
    <button onClick={onClick} className="w-full flex items-start gap-3 text-left border border-zinc-200 rounded-2xl px-4 py-3 hover:bg-zinc-50">
      <span className={`mt-1 w-4 h-4 rounded border flex items-center justify-center ${on ? 'border-zinc-800' : 'border-zinc-400'}`}>{on && <Check className="w-3 h-3 text-zinc-900" />}</span>
      <span><span className="block text-[15px] text-zinc-900">{title}</span><span className="block text-xs text-zinc-500 mt-0.5">{sub}</span></span>
    </button>
  );
}

function Thumb({ p, className }: { p: Product; className: string }) {
  return p.image
    ? <img src={p.image} alt={p.name} className={`${className} object-cover bg-zinc-100`} />
    : <span className={`${className} bg-zinc-200 text-zinc-600 font-mono text-xs flex items-center justify-center`}>{initials(p.name)}</span>;
}

function LiveVideoRoomInner({ roomName, room, identity, guest, chosenName }: LiveVideoRoomProps & { guest?: Checkin | null; chosenName?: string | null }) {
  const name = roomName || room || 'live-commerce-room';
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
  const displayNameBase = chosenName || profile?.full_name || user?.email?.split('@')[0]
    || (guest ? `${guest.name} (${guest.role === 'investor' ? 'Investor' : 'Startup'})` : 'Guest');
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
  const [recDismissed, setRecDismissed] = useState(false);
  useEffect(() => { if (user?.email) setRecEmail((e) => e || (user.email as string)); }, [user?.email]);

  const [seconds, setSeconds] = useState(0);
  // Hosts start live; guests start muted with camera off.
  const [mic, setMic] = useState(isHost && !camMode);
  const [cam, setCam] = useState(isHost || camMode);
  const [bg, setBg] = useState<BgChoice>(readBgChoice);
  const [bgOpen, setBgOpen] = useState(false);
  const [hand, setHand] = useState(false);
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
  const [roomAudience, setRoomAudience] = useState(false);
  const [notice, setNotice] = useState('');
  const [armKickId, setArmKickId] = useState<string | null>(null);
  const idRef = useRef(id);
  idRef.current = id;
  const [floats, setFloats] = useState<{ key: number; icon: any; c: string; x: number }[]>([]);
  const [peerCount, setPeerCount] = useState(1);
  const recRef = useRef<MediaRecorder | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [presentOpen, setPresentOpen] = useState(false);
  const [link, setLink] = useState('');
  const [presenting, setPresenting] = useState<{ name: string; url: string; kind: 'image' | 'video' | 'pdf' | 'link' } | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [tab, setTab] = useState<'shop' | 'chat' | 'text' | 'journal' | 'money' | 'rules'>('chat');
  const mobile = useIsMobile();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // Portal rooms start with the side panels hidden so the stage takes
  // the whole width; the header's panel button still opens them.
  const [sideHidden, setSideHidden] = useState(portalMode);
  const openSheet = (k: 'shop' | 'chat' | 'text') => { setTab(k); setSheetOpen(true); };
  // Broadcast to the host's linked social accounts (live-broadcast edge fn).
  const [bcOpen, setBcOpen] = useState(false);
  const [bcAccounts, setBcAccounts] = useState<{ platform: string; linked: boolean; liveSupported: boolean }[] | null>(null);
  const [bcSel, setBcSel] = useState<string[]>([]);
  const [bcTitle, setBcTitle] = useState('');
  const [bcBusy, setBcBusy] = useState(false);
  const [bcResults, setBcResults] = useState<{ platform: string; ok: boolean; liveUrl?: string | null; error?: string }[] | null>(null);
  const [bcLive, setBcLive] = useState(false);
  const [txOn, setTxOn] = useState(true);
  const [txLines, setTxLines] = useState<TxLine[]>([]);
  const [txPartial, setTxPartial] = useState('');
  const [hostAsk, setHostAsk] = useState<'unmute' | 'camon' | null>(null);
  const [chatCount, setChatCount] = useState(0);
  const [seenCount, setSeenCount] = useState(0);
  useEffect(() => { if (tab === 'chat') setSeenCount(chatCount); }, [tab, chatCount]);
  const unread = Math.max(0, chatCount - seenCount);
  const [userLimit, setUserLimit] = useState(100);
  const [timeLimit, setTimeLimit] = useState(480);
  /* autoEnd defaults OFF (founder report 2026-10-26: "live video rooms
   * are restarting alone interrupting the meetings"). It used to
   * default ON with a 120-minute limit, so EVERY meeting silently
   * dumped each participant to the Rejoin screen at their own 2-hour
   * mark. A host can still set a limit deliberately in Room settings. */
  const [rules, setRules] = useState({ autoEnd: false, approval: false, muteEntry: true, hideCount: false, hostProducts: true, audience: false, autoFollow: false });
  const [showPkgs, setShowPkgs] = useState(false);
  const [paying, setPaying] = useState('');
  const [copied, setCopied] = useState(false);
  const [cartTick, setCartTick] = useState(0);

  // Shop
  const catalogKey = `ie-live-catalog:${name}`;
  const [catalog, setCatalog] = useState<Product[]>(() => { try { return JSON.parse(localStorage.getItem(catalogKey) || '[]'); } catch { return []; } });
  const [drop, setDrop] = useState<Product | null>(null);
  const [stageOffer, setStageOffer] = useState(true);
  const [adding, setAdding] = useState(false);
  const [pkgPick, setPkgPick] = useState(SFH_PACKAGES[0].id);
  const [pkgOpen, setPkgOpen] = useState(false);
  const [draft, setDraft] = useState({ name: '', price: '', tag: '', image: '' });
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
  const imgInput = useRef<HTMLInputElement>(null);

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
        if (!cancelled) setConnError(err.message || 'Failed to join room');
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
  useEffect(() => { if (rules.autoEnd && seconds >= timeLimit * 60) setLeft(true); }, [seconds, timeLimit, rules.autoEnd]);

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
    if (m.t === 'room') { setSpotlight(m.spot ?? null); setRoomAudience(!!m.audience); setAllowed(Array.isArray(m.allowed) ? m.allowed : []); setBanned(Array.isArray(m.banned) ? m.banned : []); }
    if (m.t === 'hand' && m.up) setNotice(`${m.name || 'Someone'} raised their hand`);
    if (m.t === 'mod' && m.to === idRef.current) {
      if (m.a === 'kick') { beKickedRef.current(); return; }
      if (m.a === 'mute') { setMic(false); setNotice('The host muted your microphone'); }
      if (m.a === 'cam') { setCam(false); setNotice('The host turned your camera off'); }
      if (m.a === 'allow') setNotice('The host invited you to speak. Turn on your mic or camera.');
      if (m.a === 'revoke') setNotice('You were moved to the audience');
      if (m.a === 'unmute' || m.a === 'camon') setHostAsk(m.a);
    }
    if (m.t === 'tx' && m.line?.text) setTxLines((l) => l.some((x) => x.id === m.line.id) ? l : [...l, m.line].slice(-2000));
  }, []); // eslint-disable-line

  const showReaction = (r: typeof REACTIONS[number]) => {
    const key = Date.now() + Math.random();
    setFloats((f) => [...f, { key, icon: r.i, c: r.c, x: 10 + Math.random() * 25 }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 2600);
  };
  const react = (r: typeof REACTIONS[number]) => { showReaction(r); broadcast({ t: 'react', k: r.k }); };
  const canSell = hostPowers || !rules.hostProducts;
  const pushToAll = (p: Product) => { setDrop(p); setStageOffer(true); broadcast({ t: 'push', p }); };
  const saveProduct = async () => {
    const price = parseFloat(draft.price);
    if (!draft.name.trim() || !(price >= 0)) return;
    const base = { name: draft.name.trim(), price, tag: draft.tag.trim().toUpperCase(), image: draft.image };
    let p: Product = { id: `lp-${Date.now()}`, ...base };
    if (user?.id) {
      try {
        const { data } = await supabase.from('user_live_products').insert({ user_id: user.id, ...base }).select('id').single();
        if (data?.id) p = { ...p, id: data.id as unknown as string };
      } catch { /* table unavailable — keep the local id */ }
    }
    setCatalog((c) => [...c, p]);
    broadcast({ t: 'product', p });
    setDraft({ name: '', price: '', tag: '', image: '' });
    setAdding(false);
  };
  const deleteProduct = (pid: string) => {
    setCatalog((c) => c.filter((x) => x.id !== pid));
    if (drop?.id === pid) setDrop(null);
    broadcast({ t: 'remove', id: pid });
    if (user?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(pid)) {
      supabase.from('user_live_products').delete().eq('id', pid).eq('user_id', user.id).then(() => {}, () => {});
    }
  };
  const pkgProduct = (k: typeof SFH_PACKAGES[number]): Product => ({ id: `pkg-${k.id}`, pkg: k.id, name: k.name, price: k.price, interval: k.interval, tag: k.tag, perks: k.perks, brochure: k.brochure, image: absUrl(k.image) });
  const addPackage = (k: typeof SFH_PACKAGES[number], push = false) => {
    const p = pkgProduct(k);
    setCatalog((c) => c.some((x) => x.id === p.id) ? c : [...c, p]);
    broadcast({ t: 'product', p });
    if (push) pushToAll(p);
  };

  // Stage control: who is on stage, who is pinned, audience mode.
  const audience = isHost ? rules.audience : roomAudience;
  const canSpeak = hostPowers || camMode || !audience || allowed.includes(id);
  const pinned = isHost ? spotlight : (localPin !== undefined ? localPin : spotlight);
  const roomRef = useRef({ spot: spotlight, audience: rules.audience, allowed, banned });
  roomRef.current = { spot: spotlight, audience: rules.audience, allowed, banned };
  const syncRoom = useCallback(() => { if (isHost) sendRef.current({ t: 'room', ...roomRef.current }); }, [isHost]);
  const catRef = useRef(catalog); catRef.current = catalog;
  // Late joiners: host resends the room catalog whenever someone joins.
  useEffect(() => { if (isHost) catRef.current.forEach((p) => sendRef.current({ t: 'product', p })); }, [peerCount, token, isHost]);
  useEffect(() => { syncRoom(); }, [spotlight, rules.audience, allowed, peerCount, token, syncRoom]);
  const onPin = (who: string | null) => { if (isHost) setSpotlight(who); else setLocalPin(who); };
  const onMod = (to: string, a: 'mute' | 'cam' | 'unmute' | 'camon' | 'allow' | 'revoke' | 'kick') => {
    if (a === 'unmute' || a === 'camon') { setAllowed((l) => l.includes(to) ? l : [...l, to]); setNotice(a === 'unmute' ? 'Asked them to turn their mic on' : 'Asked them to turn their camera on'); }
    if (a === 'allow') setAllowed((l) => l.includes(to) ? l : [...l, to]);
    if (a === 'revoke') setAllowed((l) => l.filter((x) => x !== to));
    if (a === 'kick') {
      // In-app two-step confirm: window.confirm() never surfaces in the app
      // webview, so the first Remove tap arms it and shows the notice; the
      // second tap actually removes them.
      if (armKickId !== to) {
        setArmKickId(to);
        setNotice('Tap Remove again to confirm — they can ask to rejoin and you decide.');
        return;
      }
      setArmKickId(null);
      setBanned((l) => l.includes(to) ? l : [...l, to]);
      if (spotlight === to) setSpotlight(null);
      setNotice('Participant removed');
    }
    broadcast({ t: 'mod', to, a });
  };
  useEffect(() => { if (!canSpeak) { setMic(false); setCam(false); } }, [canSpeak]);
  useSpeechTranscriber(txOn && mic && !!token, (text) => {
    const line: TxLine = { id: `${id}-${Date.now()}`, speaker: displayName, text, ts: Date.now() };
    setTxLines((l) => [...l, line].slice(-2000));
    broadcast({ t: 'tx', line });
    saveLiveLog(name, 'transcript', displayName, text, user?.id);
  }, setTxPartial);
  const toggleTx = () => { setTxOn((v) => { if (!v && !mic) setNotice('Transcript is on. Turn your mic on so your words are written.'); return !v; }); };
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
    setNotice('Note saved to your Genius bubble');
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
      setKnocks((l) => l.some((k) => k.id === payload.id) ? l : [...l, { id: payload.id, name: payload.name || 'Someone' }]);
    });
    ch.on('broadcast', { event: 'reply' }, ({ payload }) => {
      if (isHost || payload?.to !== idRef.current) return;
      if (payload.ok) {
        try { localStorage.removeItem(kickKey); } catch { /* ignore */ }
        setKnockState('idle'); setKicked(false); setLeft(false); setSeconds(0);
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
    } catch (e: any) { setNotice(e.message || 'Checkout failed'); }
    setPaying('');
  };
  const buy = (p: Product) => p.pkg ? pay(p.id, { pkg: p.pkg }) : (addToCart(p), undefined);
  useEffect(() => {
    if (/checkout=success/.test(window.location.search)) { localStorage.removeItem('ie-live-cart'); setCartTick((n) => n + 1); setNotice('Payment complete. Thank you!'); }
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
    setPresentOpen(false);
    if (sharing) toggleShare();
    // Files are uploaded so everyone in the call can open the same copy.
    setNotice(`Uploading ${f.name}...`);
    const path = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error } = await supabase.storage.from('live-shares').upload(path, f, { contentType: f.type || undefined });
    if (error) { setNotice('Could not upload the file. Please try again.'); return; }
    const { data } = await supabase.storage.from('live-shares').createSignedUrl(path, 60 * 60 * 24 * 7);
    const url = data?.signedUrl;
    if (!url) { setNotice('Could not share the file. Please try again.'); return; }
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
    catch { cleanup(); setNotice('Could not start recording'); return null; }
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
        setNotice('Recording saved to your downloads');
      }
      recRef.current = null; setRec(false);
    };
    mr.start(1000); recRef.current = mr; setRec(true); setRecSecs(0);
    return mr;
  };
  const toggleRec = async () => {
    if (recRef.current) { if (recRef.current.state !== 'inactive') recRef.current.stop(); return; }
    if (typeof MediaRecorder === 'undefined') { setNotice('Recording is not supported in this browser.'); return; }

    // Desktop: capture the tab itself (video + system audio), plus the mic.
    if (navigator.mediaDevices?.getDisplayMedia) {
      let screen: MediaStream;
      try {
        screen = await (navigator.mediaDevices as any).getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
      } catch { setNotice('Recording cancelled'); return; }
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
    if (!stage || !('captureStream' in HTMLCanvasElement.prototype)) { setNotice('Recording is not supported in this browser.'); return; }
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setNotice('Recording is not supported in this browser.'); return; }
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
            const label = el.parentElement?.querySelector('span.font-mono')?.textContent?.trim();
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
    setLink(''); setPresentOpen(false);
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
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const totalPeers = token ? peerCount : 1;
  const copyCamLink = async () => {
    const u = new URL(window.location.href);
    u.searchParams.set('room', name);
    u.searchParams.set('cam', '1');
    u.searchParams.delete('host');
    try { await navigator.clipboard.writeText(u.toString()); setNotice('Camera link copied — open it on your phone or second camera'); }
    catch { setNotice(u.toString()); }
  };
  // ---------- Broadcast to linked social accounts (live-broadcast fn) ----------
  const openBroadcast = async () => {
    setBcOpen(true);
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
    } catch (e: any) { setNotice(e.message || 'Could not load broadcast accounts'); }
  };
  const startBroadcast = async () => {
    if (!bcSel.length || bcBusy) return;
    setBcBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('live-broadcast', { body: { action: 'start', room: name, title: bcTitle.trim() || 'Live on Startup Factory Hub', platforms: bcSel } });
      if (error) throw new Error(data?.error || error.message || 'Broadcast failed to start');
      setBcResults(data?.results ?? []);
      if (data?.ok) { setBcLive(true); setNotice('You are live on the selected accounts'); }
      else setNotice(data?.error || 'Broadcast could not start on the selected accounts');
    } catch (e: any) { setNotice(e.message || 'Broadcast failed to start'); }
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
      setNotice('Broadcast stopped');
    } catch (e: any) { setNotice(e.message || 'Could not stop the broadcast'); }
    setBcBusy(false);
  };
  const toggleBcPlatform = (p: string) => setBcSel((s) => s.includes(p) ? s.filter((x) => x !== p) : [...s, p]);
  const timeLabel = `${Math.floor(timeLimit / 60)}h ${timeLimit % 60}m`;
  const checkout = () => { if (cartItems.length) pay('cart', { items: cartItems }); };

  if (kicked) {
    return (
      <div className="w-full h-screen bg-zinc-950 flex items-center justify-center p-6">
        <div className="bg-white/[0.06] backdrop-blur-2xl border border-white/[0.08] rounded-[2rem] p-10 max-w-sm w-full text-center">
          <p className="text-white font-medium">You were removed from this call by the host</p>
          {knockState === 'waiting'
            ? <p className="mt-6 text-sm text-zinc-300">Request sent. Waiting for the host to let you in…</p>
            : <>
                {knockState === 'denied' && <p className="mt-4 text-sm text-zinc-400">The host declined your request.</p>}
                <button onClick={askToJoin} className="mt-6 px-5 py-2 rounded-full bg-white text-zinc-900 text-sm">Ask to join again</button>
              </>}
        </div>
      </div>
    );
  }
  const fmtClock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const recordText = () => {
    const mins = Math.floor(seconds / 60); const dur = mins >= 60 ? `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m` : `${mins}m`;
    const head = ['Startup Factory Hub — live session record', `Room: ${name}`, `Date: ${new Date().toLocaleString()}`, `Duration: ${dur}`, `Transcript lines: ${txLines.length}`, ''];
    return [...head, ...txLines.map((l) => `[${fmtClock(l.ts)}] ${l.speaker}: ${l.text}`)].join('\n');
  };
  const emailRecord = async () => {
    const to = recEmail.trim(); if (!to || recState === 'sending') return;
    setRecState('sending');
    const lines = txLines.slice(0, 450).map((l) => `<b>${escHtml(l.speaker)}</b> <span style="color:#9ca3af">[${fmtClock(l.ts)}]</span> ${escHtml(l.text)}`).join('<br>');
    const more = txLines.length > 450 ? `<br><br>…and ${txLines.length - 450} more lines. The complete record is saved in Startup Factory Hub.` : '';
    const message = `Here is the full transcript record of your live session.<br><br><b>Room:</b> ${escHtml(name)}<br><b>Date:</b> ${escHtml(new Date().toLocaleString())}<br><b>Lines:</b> ${txLines.length}<br><br>${lines}${more}`;
    const { error } = await supabase.functions.invoke('send-notification-email', { body: { to, title: `Your live session record — ${name}`, message, type: 'session-record', recipientName: displayName } });
    setRecState(error ? 'error' : 'sent');
  };
  const downloadRecord = () => {
    const blob = new Blob([recordText()], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `session-record-${name}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  if (left) {
    return (
      <div className="w-full h-screen bg-zinc-950 flex items-center justify-center p-6">
        <div className="bg-white/[0.06] backdrop-blur-2xl border border-white/[0.08] rounded-[2rem] p-10 max-w-sm w-full text-center">
          <p className="text-white font-medium">You left the call</p>
          {!camMode && txLines.length > 0 && !recDismissed && (
            <div className="mt-6 text-left rounded-2xl bg-white/[0.05] border border-white/[0.08] p-4">
              <p className="text-white text-sm font-medium">Your session record is ready</p>
              <p className="text-zinc-400 text-xs mt-1">{txLines.length} transcript lines from this call. Want it in your inbox?</p>
              {recState === 'sent' ? (
                <p className="mt-3 text-emerald-400 text-sm">Sent. Check your email.</p>
              ) : (
                <>
                  <input value={recEmail} onChange={(e) => setRecEmail(e.target.value)} placeholder="you@email.com" inputMode="email" className="mt-3 w-full text-sm px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-zinc-500 outline-none" />
                  {recState === 'error' && <p className="mt-2 text-xs text-red-400">Sending failed. Try again, or download the record instead.</p>}
                  <div className="mt-3 flex gap-2">
                    <button onClick={emailRecord} disabled={recState === 'sending' || !recEmail.trim()} className="flex-1 py-2 rounded-full bg-emerald-600 text-white text-sm disabled:opacity-50">{recState === 'sending' ? 'Sending…' : 'Email it to me'}</button>
                    <button onClick={downloadRecord} className="px-4 py-2 rounded-full border border-white/15 text-white text-sm">Download</button>
                  </div>
                  <button onClick={() => setRecDismissed(true)} className="mt-2 w-full text-center text-xs text-zinc-500 underline underline-offset-2">No thanks</button>
                </>
              )}
            </div>
          )}
          <button onClick={() => { setLeft(false); setSeconds(0); if (!kicked) { setToken(''); setMintNonce((n) => n + 1); } }} className="mt-6 px-5 py-2 rounded-full bg-white text-zinc-900 text-sm">Rejoin</button>
        </div>
      </div>
    );
  }

  const tileBase = 'relative aspect-video rounded-2xl overflow-hidden bg-gradient-to-b from-zinc-800 to-zinc-900 border border-white/[0.06]';

  const stage = (
    <div className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-zinc-950 ${mobile ? '' : 'rounded-2xl border border-zinc-200'}`}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
      <div className={`bg-white flex items-center font-mono text-zinc-800 border-b border-zinc-200 shrink-0 ${mobile ? 'h-11 gap-2 pl-1 pr-2 text-[11px] pt-[env(safe-area-inset-top)]' : 'h-14 gap-4 pl-2 pr-5 text-[13px]'}`}>
        <img src={sfhLogo} alt="Startup Factory Hub" className={mobile ? 'h-10 w-14 object-contain' : 'h-[52px] w-24 object-contain'} />
        <span className="w-px h-4 bg-zinc-200" />
        <span className="flex items-center gap-1.5"><Timer className="w-3.5 h-3.5" />{fmtTime(seconds)}</span>
        <span className="w-px h-4 bg-zinc-200" />
        <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />{rules.hideCount ? 'hidden' : mobile ? totalPeers : `${totalPeers} in call`}</span>
        <div className="ml-auto flex items-center gap-2">
          {!isHost && canClaimHost && !mobile && <button onClick={claimHost} className="flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-amber-300 text-amber-700"><Crown className="w-3.5 h-3.5" />Claim host</button>}
          {hostPowers && <button onClick={toggleRec} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full border ${rec ? 'border-red-300 text-red-600' : 'border-zinc-200'}`}><Circle className={`w-3.5 h-3.5 ${rec ? 'fill-red-500 text-red-500 animate-pulse' : ''}`} />{rec ? `REC ${fmtTime(recSecs)}` : 'REC OFF'}</button>}
          {mobile && <span className="text-[10px] px-2 py-1 rounded-full bg-zinc-100 text-zinc-700">{hostPowers ? 'HOST' : 'GUEST'}</span>}
          {!mobile && !sideHidden && <button aria-label="Hide side menu" title="Hide side menu" onClick={() => setSideHidden(true)} className="lg:hidden w-8 h-8 rounded-full border border-zinc-200 flex items-center justify-center"><PanelRightClose className="w-4 h-4" /></button>}
          {!mobile && sideHidden && <button aria-label="Show side menu" title="Show side menu" onClick={() => setSideHidden(false)} className="w-8 h-8 rounded-full border border-zinc-200 flex items-center justify-center"><PanelRightOpen className="w-4 h-4" /></button>}
          <span className={`flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 ${mobile ? 'px-2 py-1' : 'px-4 py-1.5'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${token ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
            {mobile ? null : token ? <ConnBadge /> : <span className="font-mono text-[11px] text-zinc-500" title={connError}>{connError ? 'Offline' : 'Connecting'}</span>}
          </span>
        </div>
      </div>

      <div className="relative flex-1 min-h-0">
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {floats.map((f) => <span key={f.key} className="absolute bottom-4 animate-[ie-float_2.6s_ease-out_forwards]" style={{ right: `${f.x}%` }}><f.icon className={`w-10 h-10 fill-current ${f.c}`} /></span>)}
      </div>
      <style>{`@keyframes ie-float{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:1;transform:translateY(-40px) scale(1.1)}100%{transform:translateY(-420px) scale(1);opacity:0}}`}</style>
      {hostAsk && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1rem)] max-w-xs rounded-2xl bg-white text-zinc-900 shadow-2xl p-3">
          <p className="text-sm font-medium">The host asks you to turn your {hostAsk === 'unmute' ? 'microphone' : 'camera'} on</p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => { if (hostAsk === 'unmute') setMic(true); else setCam(true); setHostAsk(null); }} className="flex-1 px-3 py-1.5 rounded-full bg-zinc-900 text-white text-xs">Turn on</button>
            <button onClick={() => setHostAsk(null)} className="flex-1 px-3 py-1.5 rounded-full border border-zinc-300 text-xs">Not now</button>
          </div>
        </div>
      )}
      {txOn && (txPartial || txLines.length > 0) && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[92%] sm:max-w-[80%] px-4 py-2 rounded-xl bg-black/75 text-white text-sm text-center">
          {txLines.slice(-2).map((l) => <p key={l.id}><span className="text-zinc-400">{l.speaker}:</span> {l.text}</p>)}
          {txPartial && <p className="text-zinc-300">{txPartial}</p>}
        </div>
      )}
      {notice && <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[92%] text-center px-4 py-2 rounded-full bg-white text-zinc-900 text-sm shadow-2xl">{notice}</div>}
      {isHost && knocks.length > 0 && (
        <div className="absolute top-3 right-2 sm:right-4 z-50 w-[calc(100%-1rem)] max-w-xs space-y-2">
          {knocks.map((k) => (
            <div key={k.id} className="rounded-2xl bg-white text-zinc-900 shadow-2xl p-3">
              <p className="text-sm font-medium">{k.name} asks to join again</p>
              <div className="mt-2 flex gap-2">
                <button onClick={() => answerKnock(k.id, true)} className="flex-1 px-3 py-1.5 rounded-full bg-zinc-900 text-white text-xs">Let in</button>
                <button onClick={() => answerKnock(k.id, false)} className="flex-1 px-3 py-1.5 rounded-full border border-zinc-300 text-xs">Deny</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {drop && stageOffer && (
        <div className="absolute top-3 right-3 z-20 w-[calc(100%-1.5rem)] max-w-md bg-white rounded-2xl p-3 flex items-center gap-3 shadow-2xl">
          <Thumb p={drop} className="w-14 h-14 rounded-xl shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-600"><Radio className="w-3 h-3" />LIVE DROP</span>
            <span className="block text-[15px] text-zinc-900 truncate">{drop.name}</span>
            <span className="block font-mono text-xs text-zinc-500">{priceLabel(drop)}</span>
          </span>
          <button disabled={paying === drop.id} onClick={() => buy(drop)} className="px-3.5 py-2 rounded-full bg-zinc-900 text-white text-sm disabled:opacity-60">{drop.pkg ? (paying === drop.id ? 'Opening…' : 'Subscribe') : 'Add to cart'}</button>
          {drop.brochure && <a aria-label="View the brochure" title="View the brochure" href={drop.brochure} target="_blank" rel="noreferrer" className="w-8 h-8 shrink-0 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center"><BookOpen className="w-4 h-4 text-emerald-700" /></a>}
          <button aria-label="Hide offer" onClick={() => setStageOffer(false)} className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center"><X className="w-4 h-4 text-zinc-700" /></button>
        </div>
      )}
      <div ref={stageRef} className={`h-full ${mobile || portalMode ? 'p-1.5' : 'p-3'}`}>
        {(() => {
          const hero = (sharing || presenting) ? (
            <div className="relative w-full h-full">
              {sharing ? <video ref={screenRef} autoPlay muted playsInline className="w-full h-full object-contain" />
                : presenting && (presenting.kind === 'image'
                  ? <img src={presenting.url} alt={presenting.name} className="w-full h-full object-contain" />
                  : presenting.kind === 'video' ? <video src={presenting.url} controls autoPlay className="w-full h-full object-contain" />
                  : presenting.kind === 'pdf' ? <object data={presenting.url} type="application/pdf" className="w-full h-full bg-white"><a href={presenting.url} target="_blank" rel="noreferrer" className="block p-6 text-white underline">Open {presenting.name}</a></object>
                  : <iframe title="presentation" src={presenting.url.includes('docs.google.com') ? presenting.url.replace(/\/edit.*$/, '/preview') : presenting.url} className="w-full h-full bg-white" />)}
              <button aria-label="Stop presenting" onClick={() => { if (sharing) toggleShare(); else present(null); }} className="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
          ) : null;
          if (token) return <LiveStage isHost={isHost} hostId={hostId} pinned={pinned} onPin={onPin} autoFollow={rules.autoFollow} audience={audience} allowed={allowed} onMod={onMod} hero={hero} localAvatar={profile?.avatar_url} mobile={mobile} portal={portalMode} />;
          return (
            <div className="relative w-full h-full rounded-2xl overflow-hidden bg-gradient-to-b from-zinc-800 to-zinc-900 border border-white/[0.06]">
              {hero || (cam ? <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 w-full h-full object-cover -scale-x-100" />
                : <div className="absolute inset-0 flex items-center justify-center">
                    {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="w-24 h-24 rounded-full object-cover" />
                      : <span className="w-20 h-20 rounded-full bg-white/10 text-zinc-200 text-2xl flex items-center justify-center">{initials(displayName)}</span>}
                  </div>)}
              {!hero && <span className="absolute left-3 bottom-3 font-mono text-xs text-white flex items-center gap-1.5">{displayName} (You){isHost && <Crown className="w-3.5 h-3.5 text-amber-400" />}</span>}
            </div>
          );
        })()}
      </div>
      </div>

      {catalog.length > 0 && (
        <div className={`flex gap-2 overflow-x-auto shrink-0 ${mobile ? 'px-2 pb-2' : 'px-4 pb-3'}`}>
          {catalog.map((p) => (
            <button key={p.id} onClick={() => buy(p)} className="shrink-0 flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-white font-mono text-xs text-zinc-800 hover:bg-zinc-100">
              <Thumb p={p} className="w-8 h-8 rounded-full" />{p.name} • {priceLabel(p)}<Plus className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      <div className={`relative flex justify-center shrink-0 ${mobile ? 'mx-1 mb-1 pb-[env(safe-area-inset-bottom)]' : 'mx-4 mb-4'}`}>
        {bgOpen && <BackgroundPicker choice={bg} onChoose={setBg} onClose={() => setBgOpen(false)} />}
        {presentOpen && (
          <div className="absolute bottom-14 z-30 w-[calc(100vw-1rem)] max-w-[360px] rounded-2xl bg-zinc-900 border border-white/10 p-3 space-y-2 shadow-2xl">
            <div className="flex items-center gap-2 px-3 py-2 rounded-full border border-white/10">
              <Link2 className="w-4 h-4 text-zinc-500 shrink-0" />
              <input autoFocus value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && openLink()} placeholder="Paste a Google Drive / Slides link"
                className="flex-1 min-w-0 bg-transparent font-mono text-sm text-zinc-200 placeholder:text-zinc-500 outline-none" />
              <button onClick={openLink} className="px-3 py-1 rounded-full bg-white text-zinc-900 text-xs">Open</button>
            </div>
            <button onClick={() => fileInput.current?.click()} className="w-full flex items-center justify-center gap-2 py-2 rounded-full border border-white/10 text-zinc-200 text-sm"><Upload className="w-4 h-4" />Upload a file (or drop it on the call)</button>
          </div>
        )}
        <div className={`flex items-center gap-1.5 px-2 py-1.5 bg-zinc-900 border border-white/10 ${mobile ? 'w-full rounded-2xl justify-between' : 'rounded-full'}`}>
          {(() => { const all = camMode ? [
            { on: true, icon: SwitchCamera, fn: () => flipRef.current(), label: 'Flip camera', danger: false },
            { on: cam, icon: cam ? Video : VideoOff, fn: () => setCam((v) => !v), label: 'Camera', danger: true },
          ] : [
            { on: mic, icon: mic ? Mic : MicOff, fn: () => canSpeak ? setMic((v) => !v) : setNotice('Raise your hand. The host can invite you to speak.'), label: canSpeak ? 'Microphone' : 'Microphone (host invite needed)', danger: true },
            { on: cam, icon: cam ? Video : VideoOff, fn: () => canSpeak ? setCam((v) => !v) : setNotice('Raise your hand. The host can invite you to speak.'), label: canSpeak ? 'Camera' : 'Camera (host invite needed)', danger: true },
            { on: bgOpen || bg.kind !== 'none', icon: Sparkles, fn: () => { setBgOpen((v) => !v); setPresentOpen(false); }, label: 'Background' },
            { on: txOn, icon: Captions, fn: toggleTx, label: 'Transcript' },
            { on: sharing, icon: MonitorUp, fn: toggleShare, label: 'Share screen' },
            { on: presentOpen || !!presenting, icon: Presentation, fn: () => setPresentOpen((v) => !v), label: 'Present' },
            { on: hand, icon: Hand, fn: () => { const up = !hand; setHand(up); broadcast({ t: 'hand', id, name: displayName, up }); }, label: 'Raise hand' },
          ];
          const cls = (b: typeof all[number]) => `${mobile ? 'w-11 h-11' : 'w-10 h-10'} shrink-0 rounded-full flex items-center justify-center ${b.danger ? (b.on ? 'bg-zinc-800 text-white' : 'bg-red-500 text-white') : b.on ? 'bg-white text-zinc-900' : 'bg-zinc-800 text-white'}`;
          const btn = (b: typeof all[number]) => <button key={b.label} aria-label={b.label} title={b.label} onClick={() => { b.fn(); setMoreOpen(false); }} className={cls(b)}><b.icon className="w-4 h-4" /></button>;
          if (!mobile) return all.map(btn);
          const main = all.filter((b) => ['Microphone', 'Camera', 'Transcript', 'Flip camera'].some((k) => b.label.startsWith(k)));
          const rest = all.filter((b) => !main.includes(b));
          return <>
            {main.map(btn)}
            <button aria-label="Chat" onClick={() => openSheet('chat')} className="relative w-11 h-11 shrink-0 rounded-full bg-zinc-800 text-white flex items-center justify-center"><MessageSquare className="w-4 h-4" />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[9px] flex items-center justify-center">{unread}</span>}</button>
            <button aria-label="Shop" onClick={() => openSheet('shop')} className="w-11 h-11 shrink-0 rounded-full bg-zinc-800 text-white flex items-center justify-center"><ShopIcon className="w-4 h-4" /></button>
            <span className="relative">
              <button aria-label="More" onClick={() => setMoreOpen((v) => !v)} className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center ${moreOpen ? 'bg-white text-zinc-900' : 'bg-zinc-800 text-white'}`}><MoreHorizontal className="w-4 h-4" /></button>
              {moreOpen && <div className="absolute bottom-14 right-0 z-40 w-56 rounded-2xl bg-zinc-900 border border-white/10 p-2 shadow-2xl space-y-1">
                {rest.map((b) => <button key={b.label} onClick={() => { b.fn(); setMoreOpen(false); }} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${b.on ? 'bg-white text-zinc-900' : 'text-zinc-100'}`}><b.icon className="w-4 h-4" />{b.label}</button>)}
                <button onClick={() => { setTab('text'); setSheetOpen(true); setMoreOpen(false); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-100"><FileText className="w-4 h-4" />Transcript text</button>
                {hostPowers && <button onClick={() => { setTab('rules'); setSheetOpen(true); setMoreOpen(false); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-100"><Sliders className="w-4 h-4" />Host rules</button>}
                {hostPowers && <button onClick={() => { toggleRec(); setMoreOpen(false); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-100"><Circle className="w-4 h-4" />{rec ? 'Stop recording' : 'Record'}</button>}
                {!isHost && canClaimHost && <button onClick={() => { claimHost(); setMoreOpen(false); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-amber-300"><Crown className="w-4 h-4" />Claim host</button>}
              </div>}
            </span>
          </>; })()}
          <button aria-label="Leave" onClick={() => { streamRef.current?.getTracks().forEach((t) => t.stop()); setLeft(true); }} className={`ml-1 shrink-0 flex items-center gap-2 h-10 rounded-full bg-red-500 text-white text-sm font-medium ${mobile ? 'w-11 h-11 justify-center' : 'px-5'}`}><PhoneOff className="w-4 h-4" />{!mobile && 'Leave'}</button>
        </div>
        <input ref={fileInput} type="file" hidden onChange={(e) => onFiles(e.target.files)} />
      </div>
    </div>
  );

  const pills = [
    { k: 'chat', label: `CHAT • ${chatCount}` },
    { k: 'shop', label: `SHOP • ${catalog.length}` },
    { k: 'text', label: 'TEXT' },
    { k: 'journal', label: 'JOURNAL' },
    ...(hostPowers ? [{ k: 'money', label: '$' }, { k: 'rules', label: 'RULES' }] : []),
  ] as const;

  const shop = (
    <div className="space-y-4">
      {drop ? (
        <div className="rounded-3xl bg-zinc-900 p-4 text-white">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-wider">
            <span className="flex items-center gap-1.5 text-zinc-400"><Radio className="w-3.5 h-3.5 text-emerald-400" />LIVE NOW • HOST PUSH</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-zinc-900">LIVE DROP</span>
          </div>
          <div className="mt-3 flex gap-4">
            <Thumb p={drop} className="w-24 h-24 rounded-2xl shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{drop.name}</p>
              <p className="font-mono text-sm text-zinc-300 mt-1">{priceLabel(drop)}</p>
              <button disabled={paying === drop.id} onClick={() => buy(drop)} className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-white text-zinc-900 font-mono text-sm disabled:opacity-60"><ShoppingBag className="w-4 h-4" />{drop.pkg ? (paying === drop.id ? 'Opening checkout…' : 'Subscribe now') : 'Add to Cart'}</button>
              {drop.brochure && <a href={drop.brochure} target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-1.5 text-xs text-emerald-400 underline underline-offset-2"><BookOpen className="w-3.5 h-3.5" />View the brochure</a>}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-zinc-300 p-4 font-mono text-xs text-zinc-500">No live drop yet. {canSell ? 'Use "Push to All" on a product.' : 'The host will push products here.'}</div>
      )}

      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)]"><ShopIcon className="h-4 w-4" /></span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-zinc-900 leading-tight">Catalog</p>
          <p className="font-mono text-[10px] text-zinc-500">{catalog.length} product{catalog.length === 1 ? '' : 's'} in this room</p>
        </div>
        {canSell && !adding && <span className="flex gap-1.5">
          <button onClick={() => setShowPkgs((v) => !v)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-medium shadow-sm hover:from-emerald-600 hover:to-teal-600 transition"><Crown className="w-3.5 h-3.5" />{showPkgs ? 'Hide packages' : 'SFH packages'}</button>
          <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-300 text-xs text-zinc-800 hover:bg-zinc-50 transition"><Plus className="w-3.5 h-3.5" />Add product</button>
        </span>}
      </div>

      {canSell && showPkgs && (() => {
        const k = SFH_PACKAGES.find((x) => x.id === pkgPick) || SFH_PACKAGES[0];
        const inCat = catalog.some((x) => x.id === `pkg-${k.id}`);
        return (
          <div className="rounded-3xl border-2 border-zinc-900 overflow-hidden shadow-lg">
            <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900 text-white">
              <span className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center shrink-0"><Crown className="w-4 h-4 text-white" /></span>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-[10px] tracking-[0.18em] text-emerald-400">STARTUP FACTORY HUB</p>
                <p className="text-sm font-semibold leading-tight">Memberships & Packages</p>
              </div>
              <span className="flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />SELL LIVE</span>
            </div>
            <div className="relative">
              <button onClick={() => setPkgOpen((v) => !v)} className="w-full flex items-center gap-3 px-4 py-3 bg-white hover:bg-zinc-50 text-left">
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-medium text-zinc-900 truncate">{k.name}</span>
                  <span className="block font-mono text-[11px] text-zinc-500">${k.price.toLocaleString()}/{k.interval === 'year' ? 'yr' : 'mo'} • {k.tag}</span>
                </span>
                <ChevronDown className={`w-5 h-5 text-zinc-500 transition-transform ${pkgOpen ? 'rotate-180' : ''}`} />
              </button>
              {pkgOpen && (
                <div className="border-t border-zinc-100 max-h-64 overflow-y-auto">
                  {SFH_PACKAGES.map((x) => (
                    <button key={x.id} onClick={() => { setPkgPick(x.id); setPkgOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-zinc-50 ${x.id === k.id ? 'bg-emerald-50' : ''}`}>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm text-zinc-900 truncate">{x.name}</span>
                        <span className="block font-mono text-[10px] text-zinc-500">{x.tag}</span>
                      </span>
                      {catalog.some((c) => c.id === `pkg-${x.id}`) && <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-zinc-900 text-white">ADDED</span>}
                      <span className="font-mono text-xs text-zinc-900">${x.price.toLocaleString()}/{x.interval === 'year' ? 'yr' : 'mo'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="relative h-32">
              <img src={k.image} alt={k.name} className="w-full h-full object-cover" />
              <span className="absolute left-2 top-2 font-mono text-[9px] px-2 py-0.5 rounded-full bg-black/60 text-white">{k.tag}</span>
            </div>
            <div className="p-3">
              <p className="text-[14px] text-zinc-900">{k.name}</p>
              <p className="font-mono text-[11px] text-zinc-500">${k.price.toLocaleString()}/{k.interval === 'year' ? 'yr' : 'mo'}</p>
              <ul className="mt-1 text-[11px] text-zinc-500">{k.perks.map((x) => <li key={x}>{x}</li>)}</ul>
              {k.brochure && <a href={k.brochure} target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-1.5 py-2 rounded-full border border-emerald-600/30 bg-emerald-50 text-emerald-700 text-xs font-medium"><BookOpen className="w-3.5 h-3.5" />View the brochure</a>}
              <div className="mt-2 flex gap-2">
                <button onClick={() => addPackage(k)} disabled={inCat} className="flex-1 py-2 rounded-full border border-zinc-200 text-xs text-zinc-800 disabled:opacity-50">{inCat ? 'In catalog' : 'Add to catalog'}</button>
                <button onClick={() => addPackage(k, true)} className="flex-1 py-2 rounded-full bg-zinc-900 text-white text-xs">Drop live now</button>
              </div>
            </div>
          </div>
        );
      })()}
      <div className="hidden">
      </div>

      {adding && (
        <div className="rounded-2xl border border-zinc-200 p-3 space-y-2">
          <div className="flex gap-3">
            <button onClick={() => imgInput.current?.click()} className="w-20 h-20 shrink-0 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 overflow-hidden flex items-center justify-center">
              {draft.image ? <img src={draft.image} alt="" className="w-full h-full object-cover" /> : <ImagePlus className="w-5 h-5 text-zinc-400" />}
            </button>
            <div className="flex-1 space-y-2">
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Product name" className="w-full text-sm px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900" />
              <div className="flex gap-2">
                <input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="Price" inputMode="decimal" className="w-24 text-sm px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900" />
                <input value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })} placeholder="Tag (optional)" className="flex-1 min-w-0 text-sm px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900" />
              </div>
            </div>
          </div>
          <input value={draft.image.startsWith('data:') ? '' : draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} placeholder="…or paste a photo link" className="w-full text-xs px-3 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-900" />
          <div className="flex gap-2 justify-end">
            <button onClick={() => { setAdding(false); setDraft({ name: '', price: '', tag: '', image: '' }); }} className="px-4 py-1.5 rounded-full border border-zinc-200 text-sm text-zinc-700">Cancel</button>
            <button onClick={saveProduct} className="px-4 py-1.5 rounded-full bg-zinc-900 text-white text-sm">Save</button>
          </div>
          <input ref={imgInput} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) shrinkImage(f).then((img) => setDraft((d) => ({ ...d, image: img }))); e.target.value = ''; }} />
        </div>
      )}

      {catalog.length === 0 && !adding && <p className="rounded-2xl border border-dashed border-zinc-300 p-4 font-mono text-xs text-zinc-500">No products yet.{canSell ? ' Add one with a photo and price.' : ''}</p>}
      {catalog.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {catalog.map((p) => (
            <div key={p.id} className="relative flex flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white">
              <Thumb p={p} className="w-full h-24" />
              {p.tag && <span className="absolute left-2 top-2 font-mono text-[9px] px-2 py-0.5 rounded-full bg-black/60 text-white">{p.tag}</span>}
              {canSell && <button aria-label="Delete product" onClick={() => deleteProduct(p.id)} className="absolute right-2 top-2 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-red-500"><Trash2 className="w-3 h-3" /></button>}
              <div className="flex flex-1 flex-col p-3">
                <p className="text-[13px] font-medium text-zinc-900 leading-snug line-clamp-2">{p.name}</p>
                <p className="font-mono text-xs text-zinc-500 mt-0.5">{priceLabel(p)}</p>
                {p.perks && <p className="mt-1 text-[11px] leading-snug text-zinc-500 line-clamp-2">{p.perks.join(' • ')}</p>}
                <div className="flex-1" />
                <button disabled={paying === p.id} onClick={() => buy(p)} className="mt-2 w-full py-2 rounded-full bg-zinc-900 text-white text-xs font-medium disabled:opacity-60">{p.pkg ? (paying === p.id ? 'Opening…' : 'Subscribe') : 'Add to cart'}</button>
                {(p.brochure || canSell) && (
                  <div className="mt-1.5 flex gap-1.5">
                    {p.brochure && <a href={p.brochure} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-full border border-emerald-600/30 bg-emerald-50 text-emerald-700 text-[11px] font-medium"><BookOpen className="w-3 h-3" />Brochure</a>}
                    {canSell && <button onClick={() => pushToAll(p)} className="flex-1 py-1.5 rounded-full border border-zinc-200 font-mono text-[11px] text-zinc-800">Push to All</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[1.75rem] bg-zinc-900 text-white p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white"><ShoppingBag className="h-4 w-4" /></span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold leading-tight">Universal Cart</p>
            <p className="font-mono text-[10px] text-zinc-400">{cartCount} item{cartCount === 1 ? '' : 's'}</p>
          </div>
          <button onClick={checkout} className="font-mono text-xs text-emerald-400 underline underline-offset-2">View</button>
        </div>
        {cartItems.length === 0
          ? <p className="mt-3 rounded-2xl border border-dashed border-white/15 p-4 font-mono text-xs text-zinc-400">No items yet. Add from the catalog or a live push.</p>
          : (
            <div className="mt-3 space-y-1">
              {cartItems.map((i) => (
                <div key={i.id} className="flex items-center gap-2 text-sm text-zinc-100 py-1.5">
                  <span className="flex-1 truncate">{i.name} x{i.qty}</span>
                  <span className="font-mono">${(i.price * i.qty).toFixed(2)}</span>
                  <button aria-label="Remove" onClick={() => removeFromCart(i.id)} className="text-zinc-500 hover:text-red-400"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
              <button onClick={checkout} className="w-full mt-2 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-medium">Checkout • ${cartTotal.toFixed(2)}</button>
            </div>
          )}
      </div>
    </div>
  );

  const sidebar = (
    <aside className={mobile ? `fixed inset-x-0 bottom-0 z-[60] h-[78dvh] rounded-t-3xl bg-white flex flex-col overflow-hidden shadow-2xl transition-transform duration-300 ${sheetOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'}` : `${sideHidden ? 'hidden' : 'flex'} w-[320px] lg:w-[400px] shrink-0 rounded-2xl border border-zinc-200 bg-white flex-col overflow-hidden`}>
      {mobile && <div className="flex items-center justify-center pt-2 relative"><span className="w-10 h-1.5 rounded-full bg-zinc-300" /><button aria-label="Close menu" onClick={() => setSheetOpen(false)} className="absolute right-3 top-2 w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center"><X className="w-4 h-4 text-zinc-700" /></button></div>}
      <div className={`border-b border-zinc-100 ${mobile ? 'px-4 pt-2 pb-3' : 'px-5 pt-5 pb-4'}`}>
        <div className="flex items-center gap-2 pr-8 lg:pr-0">
          <span className="font-mono text-xs px-3 py-1.5 rounded-full border border-zinc-200 text-zinc-500 truncate max-w-[150px]">ROOM {name}</span>
          <button onClick={copyInvite} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 font-mono text-xs text-white shadow-sm hover:bg-zinc-700 transition">{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy Invite'}</button>
          <button onClick={copyCamLink} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 font-mono text-xs text-zinc-700 hover:bg-zinc-50 transition"><SwitchCamera className="w-3.5 h-3.5" />Add camera</button>
          {hostPowers && !camMode && <button onClick={openBroadcast} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 font-mono text-xs text-white shadow-sm hover:opacity-90 transition"><Radio className="w-3.5 h-3.5" />Broadcast{bcLive ? ' • LIVE' : ''}</button>}
          <span className={`ml-auto font-mono text-[10px] px-2.5 py-1 rounded-full ${hostPowers ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-700'}`}>{hostPowers ? 'HOST' : 'GUEST'}</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 rounded-2xl bg-zinc-100 font-mono text-[11px] max-w-full overflow-x-auto">
            {pills.map((t) => (
              <button key={t.k} onClick={() => setTab(t.k as any)} className={`relative flex-1 flex items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-xl transition ${tab === t.k ? 'bg-zinc-900 text-white shadow' : 'text-zinc-500 hover:text-zinc-900'}`}>
                {t.k === 'money' ? <DollarSign className="w-3.5 h-3.5" /> : t.k === 'rules' ? <Sliders className="w-3.5 h-3.5" /> : t.k === 'chat' ? <><MessageSquare className="w-3.5 h-3.5" />{t.label}</> : t.k === 'shop' ? <><ShopIcon className="w-3.5 h-3.5" />{t.label}</> : t.k === 'journal' ? <><PenLine className="w-3.5 h-3.5" />{t.label}</> : <><FileText className="w-3.5 h-3.5" />{t.label}</>}
                {t.k === 'chat' && unread > 0 && <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center">{unread}</span>}
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-1.5">
            {REACTIONS.map((r) => (
              <button key={r.k} aria-label={`React ${r.k}`} onClick={() => react(r)} className="w-8 h-8 rounded-full border border-zinc-200 flex items-center justify-center hover:scale-110 hover:border-zinc-300 transition"><r.i className={`w-4 h-4 ${r.c}`} /></button>
            ))}
          </div>
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto space-y-3 ${mobile ? 'px-4 py-4' : 'px-5 py-5'}`}>
        <div className={tab === 'chat' ? 'h-full' : 'hidden'}>
          {token ? <LiveChat room={name} onCount={setChatCount} onSent={(t) => saveLiveLog(name, 'chat', displayName, t, user?.id)} /> : <LocalChat room={name} onCount={setChatCount} />}
        </div>
        {tab === 'text' && <TranscriptPanel room={name} lines={txLines} on={txOn} onToggle={toggleTx} />}
        {tab === 'journal' && (
          <div className="space-y-3">
            <div className="rounded-3xl overflow-hidden border border-amber-200 shadow-sm">
              <div className="flex items-center gap-2.5 px-4 py-3 bg-amber-50 border-b border-amber-100">
                <span className="w-8 h-8 rounded-xl bg-amber-400 flex items-center justify-center shrink-0"><PenLine className="w-4 h-4 text-amber-900" /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 leading-tight">Journal</p>
                  <p className="font-mono text-[10px] text-zinc-500">Session notes • saved to your Genius bubble</p>
                </div>
              </div>
              <div style={{ backgroundColor: '#fffdf4', backgroundImage: 'repeating-linear-gradient(transparent, transparent 27px, rgba(120,90,0,0.10) 28px)' }}>
                <textarea value={journal} onChange={(e) => setJournal(e.target.value)} placeholder="Write your notes for this session…" className="w-full min-h-[240px] bg-transparent resize-y px-4 py-1 text-[15px] leading-[28px] text-zinc-800 outline-none placeholder:text-zinc-400" />
              </div>
              <div className="px-4 py-3 bg-amber-50 border-t border-amber-100">
                <button onClick={saveNoteToGenius} disabled={!journal.trim()} className="w-full py-2.5 rounded-full bg-zinc-900 text-white text-sm disabled:opacity-40">Save note to Genius</button>
              </div>
            </div>
            {savedNotes.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-[10px] tracking-[0.2em] text-zinc-500">SAVED THIS SESSION</p>
                {savedNotes.map((n) => (
                  <div key={n.ts} className="border-l-2 border-amber-400 bg-white rounded-r-2xl border border-zinc-100 px-3 py-2">
                    <p className="font-mono text-[10px] text-zinc-400">{new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    <p className="text-sm text-zinc-700 line-clamp-3">{n.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === 'shop' && shop}
        {tab === 'money' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-zinc-200 p-4"><p className="font-mono text-[10px] text-zinc-500">ADDED TO CART THIS CALL</p><p className="text-2xl font-semibold text-zinc-900 mt-1">{stats.adds}</p></div>
              <div className="rounded-2xl border border-zinc-200 p-4"><p className="font-mono text-[10px] text-zinc-500">VALUE ADDED</p><p className="text-2xl font-semibold text-zinc-900 mt-1">${stats.value.toFixed(2)}</p></div>
            </div>
            <div className="rounded-2xl border border-zinc-200 p-4"><p className="font-mono text-[10px] text-zinc-500">YOUR CART NOW</p><p className="text-2xl font-semibold text-zinc-900 mt-1">${cartTotal.toFixed(2)}</p></div>
            <p className="text-xs text-zinc-500">Counts what was added from this screen. Payments go through the project's shared cart and checkout.</p>
          </div>
        )}
        {tab === 'rules' && (
          <>
            <div className="flex items-center justify-between"><span className="text-[15px] text-zinc-900">User limit</span><span className="font-mono text-sm px-3 py-1 rounded-full bg-zinc-900 text-white">{userLimit}</span></div>
            <input type="range" min={2} max={1000} value={userLimit} onChange={(e) => setUserLimit(+e.target.value)} className="w-full accent-zinc-900" />
            <div className="flex items-center justify-between pt-2"><span className="text-[15px] text-zinc-900">Time limit</span><span className="font-mono text-sm px-3 py-1 rounded-full bg-zinc-100 text-zinc-800">{timeLabel}</span></div>
            <input type="range" min={5} max={720} step={5} value={timeLimit} onChange={(e) => setTimeLimit(+e.target.value)} className="w-full accent-zinc-900" />
            <div className="pt-2 space-y-3">
              <Toggle on={rules.approval} onClick={() => setRules((r) => ({ ...r, approval: !r.approval }))} title="Require approval to join" sub="Host approves lobby" />
              <Toggle on={rules.muteEntry} onClick={() => setRules((r) => ({ ...r, muteEntry: !r.muteEntry }))} title="Mute on entry" sub="New people start muted" />
              <Toggle on={rules.hideCount} onClick={() => setRules((r) => ({ ...r, hideCount: !r.hideCount }))} title="Hide participant count" sub="Privacy for large rooms" />
              <Toggle on={rules.hostProducts} onClick={() => setRules((r) => ({ ...r, hostProducts: !r.hostProducts }))} title="Only host can share products" sub="Commerce control" />
              <Toggle on={rules.audience} onClick={() => setRules((r) => ({ ...r, audience: !r.audience }))} title="Audience mode" sub="Guests watch only until you invite them to speak" />
              <Toggle on={rules.autoFollow} onClick={() => setRules((r) => ({ ...r, autoFollow: !r.autoFollow }))} title="Auto-follow speaker" sub="Pins whoever is talking for everyone" />
            </div>
          </>
        )}
      </div>
    </aside>
  );

  const body = (
    <div className={`w-full h-[100dvh] overflow-hidden ${mobile ? 'bg-zinc-950 flex flex-col' : 'bg-zinc-100 p-3 flex gap-3'}`}>
      {stage}
      {!camMode && mobile && sheetOpen && <div className="fixed inset-0 z-[55] bg-black/50" onClick={() => setSheetOpen(false)} />}
      {!camMode && sidebar}
      {bcOpen && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4" onClick={() => setBcOpen(false)}>
          <div className="w-full max-w-md bg-zinc-900 text-white rounded-3xl border border-white/10 shadow-2xl p-5 space-y-4 max-h-[88dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shrink-0"><Radio className="w-5 h-5 text-white" /></span>
              <div className="min-w-0">
                <h3 className="font-semibold text-base leading-tight">Broadcast live</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Stream this room to your linked accounts</p>
              </div>
              <button aria-label="Close broadcast panel" onClick={() => setBcOpen(false)} className="ml-auto w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition shrink-0"><X className="w-4 h-4" /></button>
            </div>
            {bcAccounts === null ? (
              <p className="text-sm text-zinc-400">Loading your accounts…</p>
            ) : (
              <div className="space-y-2">
                {bcAccounts.map((a) => (
                  <div key={a.platform} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                    <span className="font-mono text-xs capitalize">{a.platform}</span>
                    {!a.linked ? (
                      <span className="ml-auto text-[11px] text-zinc-500 text-right">Not linked — add it in the Marketing tab</span>
                    ) : !a.liveSupported ? (
                      <span className="ml-auto text-[11px] text-zinc-500 text-right">Live via API not available for this platform yet</span>
                    ) : (
                      <label className="ml-auto flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                        {bcLive && bcResults?.some((r) => r.platform === a.platform && r.ok) && <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">ON AIR</span>}
                        <input type="checkbox" checked={bcSel.includes(a.platform)} onChange={() => toggleBcPlatform(a.platform)} disabled={bcLive || bcBusy} className="w-4 h-4 accent-emerald-500" />
                      </label>
                    )}
                  </div>
                ))}
              </div>
            )}
            <input value={bcTitle} onChange={(e) => setBcTitle(e.target.value)} maxLength={120} placeholder="Stream title"
              className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400/60" />
            {bcResults && (
              <div className="space-y-1.5">
                {bcResults.map((r) => (
                  <div key={r.platform} className="flex items-center gap-2 text-xs">
                    <span className="font-mono capitalize">{r.platform}</span>
                    {r.ok ? (
                      <>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">LIVE</span>
                        {r.liveUrl && <a href={r.liveUrl} target="_blank" rel="noreferrer" className="text-teal-300 underline truncate">Watch</a>}
                      </>
                    ) : (
                      <span className="text-red-300">{r.error || 'Failed to start'}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              {!bcLive ? (
                <button onClick={startBroadcast} disabled={bcBusy || !bcSel.length} className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 font-mono text-xs text-white shadow hover:opacity-90 transition disabled:opacity-40">{bcBusy ? 'Working…' : 'Go live'}</button>
              ) : (
                <button onClick={stopBroadcast} disabled={bcBusy} className="flex-1 py-2.5 rounded-full border border-red-400/60 text-red-300 font-mono text-xs hover:bg-red-500/10 transition disabled:opacity-40">{bcBusy ? 'Working…' : 'Stop broadcast'}</button>
              )}
              <button onClick={() => setBcOpen(false)} className="px-4 py-2.5 rounded-full border border-white/15 font-mono text-xs text-zinc-300 hover:bg-white/5 transition">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (!token) return body;
  return (
    <LiveKitRoom serverUrl={serverUrl} token={token} connect video={false} audio={false} data-lk-theme="default"
      onConnected={() => { hadConnectedRef.current = true; }}
      onDisconnected={() => {
        /* AUTO-REJOIN (founder report 2026-10-26): a dropped connection
         * — token expiry at the old 2h TTL, a network blip, a server
         * restart — used to end the meeting for that participant. If
         * they were connected and did NOT press Leave, mint a fresh
         * token and reconnect automatically (max 5 times an hour,
         * then surface the error instead of looping). */
        if (leftRef.current || !hadConnectedRef.current) return;
        hadConnectedRef.current = false;
        const now = Date.now();
        rejoinLogRef.current = rejoinLogRef.current.filter((t) => now - t < 3600_000);
        if (rejoinLogRef.current.length >= 5) { setConnError('Connection lost — please rejoin the meeting.'); return; }
        rejoinLogRef.current.push(now);
        setNotice('Connection dropped — rejoining…');
        setToken('');
        setMintNonce((n) => n + 1);
      }}
      onError={(e) => setConnError(e.message)} style={{ height: '100dvh' }}>
      <ShopSync onSend={setSend} onMessage={onShopMessage} />
      <LocalPublisher cam={cam} mic={camMode ? false : mic} />
      {camMode && <CamFlipBridge register={(fn) => { flipRef.current = fn; }} />}
      <ScreenPublisher on={shareOn} onStream={onShareStream} onEnd={stopShare} onFail={setNotice} />
      <BackgroundApplier choice={bg} cam={cam} />
      <PeerCount onCount={setPeerCount} />
      {body}
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

// Guests without an account check in with name, email and startup/investor before joining.
export default function LiveVideoRoom(props: LiveVideoRoomProps) {
  const { user, loading } = useAuth();
  const [checkin, setCheckin] = useState<Checkin | null>(readCheckin);
  const name = props.roomName || props.room || 'live-commerce-room';
  const nameKey = user ? `sfh-live-name:${user.id}` : '';
  const [chosen, setChosen] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    if (!user) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(nameKey); } catch { /* ignore */ }
    setDraft(saved || (user.user_metadata as any)?.full_name || user.email?.split('@')[0] || '');
  }, [user, nameKey]);
  if (loading) return <div className="w-full h-screen bg-zinc-950" />;
  if (!user && !checkin) return <GuestCheckIn room={name} onDone={setCheckin} />;
  if (user && !chosen) {
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      const v = draft.trim().slice(0, 60);
      if (!v) return;
      try { localStorage.setItem(nameKey, v); } catch { /* ignore */ }
      setChosen(v);
    };
    return (
      <div className="w-full h-screen bg-zinc-950 flex items-center justify-center p-4">
        <form onSubmit={submit} className="tech-card border-0 w-full max-w-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Choose your display name</h2>
          <p className="text-sm text-muted-foreground">This is how others will see you in the call.</p>
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground"
            placeholder="Your name" />
          <button type="submit" disabled={!draft.trim()}
            className="w-full rounded-md bg-primary text-primary-foreground py-2 font-medium disabled:opacity-50">Join call</button>
        </form>
      </div>
    );
  }
  return <LiveVideoRoomInner {...props} guest={user ? null : checkin} chosenName={chosen} />;
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalParticipant } from '@livekit/components-react';
import { LocalVideoTrack, Track } from 'livekit-client';
import { BackgroundProcessor, ProcessorWrapper, type BackgroundProcessorWrapper } from '@livekit/track-processors';
import { Ban, Droplets, ImagePlus, Trash2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import office from '@/assets/live-bg/office.jpg';
import loft from '@/assets/live-bg/loft.jpg';
import tech from '@/assets/live-bg/tech.jpg';
import library from '@/assets/live-bg/library.jpg';

export type BgChoice = { kind: 'none' } | { kind: 'blur'; radius: number } | { kind: 'image'; src: string; flip?: boolean };

const SAMPLES = [
  { name: 'office', src: office },
  { name: 'loft', src: loft },
  { name: 'tech', src: tech },
  { name: 'library', src: library },
];
const CUSTOM_KEY = 'sfh-live-bg-custom';
const CHOICE_KEY = 'sfh-live-bg-choice';

const readCustom = (): string[] => { try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; } };
export const readBgChoice = (): BgChoice => { try { return JSON.parse(localStorage.getItem(CHOICE_KEY) || '') || { kind: 'none' }; } catch { return { kind: 'none' }; } };

// Shrinks an uploaded photo to 1280px wide so it stays light to process.
const toBackground = (file: File): Promise<string> => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 1280 / img.width);
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    resolve(c.toDataURL('image/jpeg', 0.82));
  };
  img.onerror = reject;
  img.src = URL.createObjectURL(file);
});

// Mirrors a background left-to-right (never upside down).
const mirrored = (src: string): Promise<string> => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d')!;
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0);
    resolve(c.toDataURL('image/jpeg', 0.85));
  };
  img.onerror = reject;
  img.src = src;
});

const sameSrc = (a: BgChoice, b: BgChoice) => a.kind === 'image' && b.kind === 'image' ? a.src === b.src : JSON.stringify(a) === JSON.stringify(b);

// A browser keeps only about 16 WebGL contexts alive and drops the oldest, so each one is given back as soon as it is not needed.
const freeContext = (canvas?: OffscreenCanvas | HTMLCanvasElement) => {
  try { (canvas?.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ }
};

// Asked once per visit: the library's own check opens a new WebGL context on every call, and the picker redraws every second.
let supported: boolean | undefined;
const canUseBackgrounds = () => {
  if (supported === undefined) {
    const probe = document.createElement('canvas');
    supported = typeof OffscreenCanvas !== 'undefined' && typeof VideoFrame !== 'undefined' && typeof createImageBitmap !== 'undefined'
      && ProcessorWrapper.isSupported && !!probe.getContext('webgl2');
    if (supported) freeContext(probe);
  }
  return supported;
};

const toOptions = async (c: Exclude<BgChoice, { kind: 'none' }>) => c.kind === 'blur'
  ? { mode: 'background-blur' as const, blurRadius: c.radius }
  : { mode: 'virtual-background' as const, imagePath: c.flip ? await mirrored(c.src) : c.src };

// Each frame is worked on the page's own thread. After one that took N ms the next N * REST ms of frames are skipped,
// so a slow computer shows a less fluid camera instead of a room that no longer answers to clicks.
const REST = 1.5;
// The first frame loads the engine and can take seconds: the picture must not wait that long again.
const LONGEST_REST = 400;

// A processor that leaves time for the page, frees its old context when the camera restarts, and says so if the browser takes the context away.
const makeProcessor = (opts: Awaited<ReturnType<typeof toOptions>>, onLost: (p: BackgroundProcessorWrapper) => void) => {
  const p = BackgroundProcessor(opts);
  const work = p.transformer.transform.bind(p.transformer);
  let resumeAt = 0;
  p.transformer.transform = async (frame, controller) => {
    const start = performance.now();
    if (start < resumeAt) { frame.close(); return; }
    await work(frame, controller);
    const end = performance.now();
    resumeAt = end + Math.min((end - start) * REST, LONGEST_REST);
  };
  const init = p.init.bind(p);
  p.init = async (o) => {
    const old = p.canvas;
    await init(o);
    const canvas = p.canvas;
    if (old !== canvas) freeContext(old);
    canvas?.addEventListener('webglcontextlost', () => { if (p.canvas === canvas) onLost(p); });
  };
  return p;
};

// Applies the chosen background to this person's camera, so everyone in the call sees it.
// Changes run one at a time and only the latest choice counts. If the effect fails, the plain camera comes back.
export function BackgroundApplier({ choice, cam, onFail }: { choice: BgChoice; cam: boolean; onFail: () => void }) {
  const { localParticipant } = useLocalParticipant();
  const want = useRef<BgChoice | null>(null);
  want.current = cam ? choice : null;
  const failed = useRef(onFail);
  failed.current = onFail;
  const done = useRef<{ track: LocalVideoTrack; choice: BgChoice } | null>(null);
  const proc = useRef<BackgroundProcessorWrapper | null>(null);
  const busy = useRef(false);
  const dead = useRef(false);

  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const lost = (p: BackgroundProcessorWrapper) => {
      if (proc.current !== p) return;
      dead.current = true;
      done.current = null;
      failed.current();
    };
    try {
      for (;;) {
        const track = localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined;
        const next = want.current;
        if (!track || track.isMuted || !next) return;
        if (done.current?.track === track && done.current.choice === next) return;
        // A new camera track arrives without the effect: the old one went away with its track.
        if (proc.current && track.getProcessor() !== proc.current) { const old = proc.current; proc.current = null; freeContext(old.canvas); }
        const drop = async () => {
          const old = proc.current;
          proc.current = null;
          if (!old) return;
          const canvas = old.canvas;
          try { await track.stopProcessor(); } finally { freeContext(canvas); }
        };
        try {
          if (dead.current) { dead.current = false; await drop(); }
          // The engine stays loaded, idle: starting it again takes seconds on a slow computer.
          // Not switchTo('disabled'): it keeps the blur radius, and with one the library goes on blurring.
          if (next.kind === 'none') await proc.current?.updateTransformerOptions({ blurRadius: undefined, imagePath: undefined, backgroundDisabled: true });
          else if (!canUseBackgrounds()) { /* the picker explains it */ }
          else {
            const opts = await toOptions(next);
            if (proc.current) await proc.current.switchTo(opts);
            else {
              const p = makeProcessor(opts, lost);
              try { await track.setProcessor(p); } catch (e) { freeContext(p.canvas); throw e; }
              proc.current = p;
            }
          }
        } catch (e) {
          console.warn('Background effect failed', e);
          await drop().catch(() => {});
          if (want.current === next) failed.current();
        }
        done.current = { track, choice: next };
      }
    } finally { busy.current = false; }
  }, [localParticipant]);

  useEffect(() => { sync(); }, [choice, cam, sync]);
  // The camera track is replaced when the call reconnects.
  useEffect(() => { const t = setInterval(sync, 800); return () => clearInterval(t); }, [sync]);
  useEffect(() => () => {
    const p = proc.current;
    proc.current = null;
    done.current = null;
    if (p) { const canvas = p.canvas; p.destroy().catch(() => {}).then(() => freeContext(canvas)); }
  }, []);
  return null;
}

export function BackgroundPicker({ choice, onChoose, onClose }: { choice: BgChoice; onChoose: (c: BgChoice) => void; onClose: () => void }) {
  const { t } = useLanguage();
  const [custom, setCustom] = useState<string[]>(readCustom);
  const fileRef = useRef<HTMLInputElement>(null);
  const supported = canUseBackgrounds();
  const pick = (c: BgChoice) => { onChoose(c); try { localStorage.setItem(CHOICE_KEY, JSON.stringify(c)); } catch { /* storage full */ } };

  const upload = async (f?: File) => {
    if (!f || !f.type.startsWith('image/')) return;
    const src = await toBackground(f);
    const next = [src, ...custom].slice(0, 6);
    setCustom(next);
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(next)); } catch { /* storage full */ }
    pick({ kind: 'image', src });
  };
  const remove = (src: string) => {
    const next = custom.filter((s) => s !== src);
    setCustom(next);
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    if (choice.kind === 'image' && choice.src === src) pick({ kind: 'none' });
  };

  const on = (c: BgChoice) => sameSrc(choice, c);
  const tile = 'relative flex aspect-video flex-col items-center justify-center gap-1 overflow-hidden rounded-md bg-secondary text-xs outline-offset-2 aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-primary';

  return (
    <div className="room-pop">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{t('room.bg')}</h2>
        <div className="flex items-center gap-4">
          {choice.kind === 'image' && <button type="button" aria-pressed={!!choice.flip} onClick={() => pick({ ...choice, flip: !choice.flip })} className="room-link">{t('room.bgFlip')}</button>}
          <button type="button" onClick={onClose} className="room-link">{t('room.done')}</button>
        </div>
      </div>
      {!supported && <p className="mb-3 text-muted-foreground">{t('room.bgUnsupported')}</p>}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" aria-pressed={on({ kind: 'none' })} onClick={() => pick({ kind: 'none' })} className={tile}><Ban className="h-4 w-4" />{t('room.bgNone')}</button>
        <button type="button" aria-pressed={on({ kind: 'blur', radius: 6 })} onClick={() => pick({ kind: 'blur', radius: 6 })} className={tile}><Droplets className="h-4 w-4" />{t('room.bgSoft')}</button>
        <button type="button" aria-pressed={on({ kind: 'blur', radius: 18 })} onClick={() => pick({ kind: 'blur', radius: 18 })} className={tile}><Droplets className="h-5 w-5" />{t('room.bgStrong')}</button>
        {SAMPLES.map((s) => (
          <button key={s.name} type="button" aria-label={t(`room.bg.${s.name}`)} title={t(`room.bg.${s.name}`)} aria-pressed={on({ kind: 'image', src: s.src })} onClick={() => pick({ kind: 'image', src: s.src, flip: choice.kind === 'image' && choice.src === s.src ? choice.flip : false })} className={tile}>
            <img src={s.src} alt="" loading="lazy" width={1280} height={720} className="absolute inset-0 h-full w-full object-cover" />
          </button>
        ))}
        {custom.map((src) => (
          <div key={src.slice(-40)} className="relative">
            <button type="button" aria-label={t('room.bgYours')} aria-pressed={on({ kind: 'image', src })} onClick={() => pick({ kind: 'image', src })} className={`${tile} w-full`}><img src={src} alt="" className="h-full w-full object-cover" /></button>
            <button type="button" aria-label={t('room.bgRemove')} onClick={() => remove(src)} className="room-tool absolute right-1 top-1 !h-7 !w-7"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        <button type="button" onClick={() => fileRef.current?.click()} className={tile}><ImagePlus className="h-4 w-4" />{t('room.bgUpload')}</button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      <p className="mt-3 text-xs text-muted-foreground">{t('room.bgAbout')}</p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useLocalParticipant } from '@livekit/components-react';
import { LocalVideoTrack, Track } from 'livekit-client';
import { BackgroundProcessor, supportsBackgroundProcessors, type BackgroundProcessorWrapper } from '@livekit/track-processors';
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

// Applies the chosen background to this person's camera, so everyone in the call sees it.
export function BackgroundApplier({ choice, cam }: { choice: BgChoice; cam: boolean }) {
  const { localParticipant } = useLocalParticipant();
  const procRef = useRef<BackgroundProcessorWrapper | null>(null);
  const trackRef = useRef<LocalVideoTrack | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      const track = localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined;
      if ((track || null) !== trackRef.current) setTick((n) => n + 1);
    }, 800);
    return () => clearInterval(t);
  }, [localParticipant]);

  useEffect(() => {
    const track = localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined;
    if (!track || !cam || !supportsBackgroundProcessors()) { trackRef.current = track || null; return; }
    (async () => {
      try {
        if (trackRef.current !== track) { procRef.current = null; trackRef.current = track; }
        if (choice.kind === 'none') {
          if (procRef.current) { await track.stopProcessor(); procRef.current = null; }
          return;
        }
        const opts = choice.kind === 'blur'
          ? { mode: 'background-blur' as const, blurRadius: choice.radius }
          : { mode: 'virtual-background' as const, imagePath: choice.flip ? await mirrored(choice.src) : choice.src };
        if (procRef.current) await procRef.current.switchTo(opts);
        else { const p = BackgroundProcessor(opts); procRef.current = p; await track.setProcessor(p); }
      } catch (e) { console.warn('Background effect failed', e); }
    })();
  }, [choice, cam, tick, localParticipant]);
  return null;
}

export function BackgroundPicker({ choice, onChoose, onClose }: { choice: BgChoice; onChoose: (c: BgChoice) => void; onClose: () => void }) {
  const { t } = useLanguage();
  const [custom, setCustom] = useState<string[]>(readCustom);
  const fileRef = useRef<HTMLInputElement>(null);
  const supported = supportsBackgroundProcessors();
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

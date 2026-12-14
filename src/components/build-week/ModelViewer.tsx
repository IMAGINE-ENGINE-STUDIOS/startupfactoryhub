import React, { useEffect, useRef, useState } from 'react';
import { Box, Loader2, ScanLine, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { BW_GLASS_BUTTON, BW_GLASS_PANEL } from '@/components/build-week/glass';

/**
 * Step 5 — the portal's 3D model viewer, on the platform's established
 * stack: Google <model-viewer>, exactly as Brochure Studio's ModelAR and
 * the AR world already use it (dynamic import, ar-modes
 * "webxr scene-viewer quick-look", floor placement, canActivateAR with a
 * QR fallback on desktop, an honest error state). Glass chrome comes from
 * the one shared recipe in glass.ts.
 *
 * AR honesty: iPhone AR (Quick Look) needs a USDZ (ios-src). A model
 * without one gets a plain spoken note on iOS instead of a button that
 * fails silently; Android AR works straight from the GLB.
 */

let mvLoaded = false;
const loadModelViewer = () => {
  if (!mvLoaded) {
    mvLoaded = true;
    import('@google/model-viewer').catch(() => {
      mvLoaded = false;
    });
  }
};

type MVElement = HTMLElement & {
  canActivateAR?: boolean;
  activateAR?: () => Promise<void>;
};

const isIOS = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
};

export function ModelStage({
  src,
  iosSrc,
  title,
  className = '',
}: {
  src: string;
  iosSrc?: string;
  title: string;
  className?: string;
}) {
  const ref = useRef<MVElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [qr, setQr] = useState(false);
  const [iosNote, setIosNote] = useState(false);

  useEffect(loadModelViewer, []);
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setIosNote(false);
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onLoad = () => setLoaded(true);
    const onError = () => setFailed(true);
    el.addEventListener('load', onLoad);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('load', onLoad);
      el.removeEventListener('error', onError);
    };
  }, [src]);

  const openAR = async () => {
    // iOS Quick Look speaks USDZ only. Without one, say so — never let
    // the button fail silently.
    if (isIOS() && !iosSrc) {
      setIosNote(true);
      return;
    }
    const el = ref.current;
    if (el?.canActivateAR && el.activateAR) {
      try {
        await el.activateAR();
        return;
      } catch {
        // fall through to the QR — a phone can still open it from there
      }
    }
    setQr(true);
  };

  return (
    <div className={`relative min-w-0 ${className}`}>
      {React.createElement('model-viewer', {
        ref,
        src,
        'ios-src': iosSrc || undefined,
        alt: title,
        'camera-controls': true,
        'touch-action': 'pan-y',
        'auto-rotate': true,
        ar: true,
        'ar-modes': 'webxr scene-viewer quick-look',
        'ar-placement': 'floor',
        'shadow-intensity': '1',
        exposure: '1.1',
        'interaction-prompt': 'none',
        loading: 'eager',
        style: {
          width: '100%',
          height: '100%',
          minHeight: 260,
          background: 'transparent',
        },
      })}

      {!loaded && !failed && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
            Loading the model…
          </p>
        </div>
      )}

      {failed && (
        <div className="absolute inset-0 grid place-items-center p-4">
          <p className="max-w-sm text-center text-sm text-red-300 break-words">
            This 3D model could not be loaded. The link may be down, or the
            file is not a .glb model. Try another model from the library.
          </p>
        </div>
      )}

      {!failed && (
        <button
          type="button"
          onClick={openAR}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[2px] border border-white/50 bg-[linear-gradient(135deg,rgba(45,212,191,0.85),rgba(8,145,178,0.85))] px-4 py-2 text-xs font-bold text-white shadow-[0_0_18px_rgba(45,212,191,0.45)] backdrop-blur-md"
        >
          <ScanLine className="h-4 w-4" />
          View in your room (AR)
        </button>
      )}

      {iosNote && (
        <div
          className={`absolute inset-x-3 bottom-14 rounded-[2px] border p-3 text-xs leading-relaxed text-slate-100 ${BW_GLASS_PANEL}`}
          role="note"
        >
          <p className="break-words">
            AR on iPhone needs a USDZ version of this model, and this one
            doesn&apos;t have one yet — so AR can&apos;t open for it here.
            You can still spin and zoom it in 3D on this page, and AR works
            for it on Android phones.
          </p>
          <button
            type="button"
            onClick={() => setIosNote(false)}
            className="mt-2 font-semibold text-cyan-300"
          >
            Got it
          </button>
        </div>
      )}

      {qr && (
        <div
          className="fixed inset-0 z-[110] grid place-items-center bg-[#02060f]/80 p-4"
          onClick={() => setQr(false)}
        >
          <div
            className={`relative w-[300px] max-w-full rounded-[2px] border p-5 text-center ${BW_GLASS_PANEL}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setQr(false)}
              className="absolute right-3 top-3 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-sm font-semibold text-slate-50">
              See it in your room
            </p>
            <p className="mt-1 text-xs text-muted-foreground break-words">
              Point your phone camera at this code to open this page on your
              phone, then tap “View in your room (AR)”.
            </p>
            <div className="mx-auto mt-2 w-fit rounded-[2px] bg-white p-3">
              <QRCodeSVG
                value={
                  typeof window !== 'undefined' ? window.location.href : ''
                }
                size={168}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Full-screen glass viewer — the RoomViewer chrome pattern, for models. */
export function ModelViewerOverlay({
  title,
  src,
  iosSrc,
  onClose,
}: {
  title: string;
  src: string;
  iosSrc?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#02060f]/95 backdrop-blur-xl">
      <div className="flex items-center gap-3 border-b border-white/15 bg-white/[0.04] px-3 py-2.5 sm:px-5">
        <Box className="h-5 w-5 shrink-0 text-teal-300" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium sm:text-base">
          {title}
        </p>
        <Button
          onClick={onClose}
          variant="secondary"
          className={`shrink-0 ${BW_GLASS_BUTTON}`}
        >
          <X className="mr-2 h-4 w-4" /> Close
        </Button>
      </div>
      <div className="min-h-0 flex-1 p-2 sm:p-4">
        <ModelStage src={src} iosSrc={iosSrc} title={title} className="h-full" />
      </div>
      <p className="px-4 pb-3 text-center text-xs text-muted-foreground">
        Drag to spin · pinch or scroll to zoom · on a phone, “View in your
        room” places it in front of you with AR.
      </p>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Expand } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BW_MODEL_CATEGORIES,
  BW_MODEL_LIBRARY,
  type BWModelEntry,
} from '@/lib/modelLibrary';
import { ModelViewerOverlay } from '@/components/build-week/ModelViewer';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

/**
 * Step 5 — the 3D Model Library, in every city lobby. The catalog is
 * data (src/lib/modelLibrary.ts): the platform's own plaza models, the
 * NASA Artemis pack and Khronos samples — every file verified real.
 * Anyone can browse and spin the models; nothing here needs an account.
 * A card's live preview only mounts when the card scrolls into view, so
 * a phone never downloads a 15 MB model it didn't ask for — the full
 * viewer (with AR) opens on tap.
 */

const TRON_CARD = BW_GLASS_CARD;

function useInView<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    const ob = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          ob.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [inView]);
  return { ref, inView };
}

function ModelCard({
  model,
  onOpen,
}: {
  model: BWModelEntry;
  onOpen: (m: BWModelEntry) => void;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const [previewFailed, setPreviewFailed] = useState(false);

  return (
    <div
      ref={ref}
      className={`flex min-w-0 flex-col rounded-[2px] border ${BW_GLASS_PANEL} p-3`}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[2px] bg-[#04101f]/40">
        {inView && !previewFailed ? (
          React.createElement('model-viewer', {
            src: model.src,
            'ios-src': model.iosSrc || undefined,
            alt: model.name,
            loading: 'lazy',
            'interaction-prompt': 'none',
            'auto-rotate': true,
            exposure: '1.1',
            onError: () => setPreviewFailed(true),
            style: {
              width: '100%',
              height: '100%',
              background: 'transparent',
              pointerEvents: 'none',
            },
          })
        ) : (
          <div className="grid h-full w-full place-items-center">
            <Box className="h-10 w-10 text-cyan-300/50" />
          </div>
        )}
        <Badge
          variant="secondary"
          className="absolute left-2 top-2 border border-teal-300/30 bg-[#02060f]/70 text-[10px] text-teal-200"
        >
          {model.category}
        </Badge>
        <span className="absolute bottom-2 right-2 rounded-[2px] bg-[#02060f]/70 px-2 py-0.5 text-[10px] tabular-nums text-slate-300">
          {model.sizeLabel}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-50 break-words">
        {model.name}
      </p>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground break-words">
        {model.description}
      </p>
      <Button
        onClick={() => onOpen(model)}
        variant="outline"
        className={`mt-3 w-full ${BW_GLASS_BUTTON}`}
      >
        <Expand className="mr-2 h-4 w-4" /> View in 3D &amp; AR
      </Button>
    </div>
  );
}

export default function ModelsSection() {
  const [cat, setCat] = useState<'All' | BWModelEntry['category']>('All');
  const [open, setOpen] = useState<BWModelEntry | null>(null);

  const list = useMemo(
    () =>
      cat === 'All'
        ? BW_MODEL_LIBRARY
        : BW_MODEL_LIBRARY.filter((m) => m.category === cat),
    [cat],
  );

  return (
    <Card className={`${TRON_CARD} md:col-span-2`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Box className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">3D Model Library</span>
        </CardTitle>
        <p className="text-sm text-muted-foreground break-words">
          {BW_MODEL_LIBRARY.length} starter models from the platform&apos;s
          own library — the SFH plaza set, NASA&apos;s Artemis pack and the
          Khronos samples. Spin any of them in 3D; on your phone, tap “View
          in your room” inside the viewer to drop it into AR. Building
          something of your own? Your team can attach its own model on its
          project page.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...BW_MODEL_CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-[2px] border px-3 py-1 text-[11px] font-medium transition ${
                cat === c
                  ? 'border-cyan-200/60 bg-cyan-400/20 text-cyan-100'
                  : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 min-w-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((m) => (
            <ModelCard key={m.id} model={m} onOpen={setOpen} />
          ))}
        </div>
        <p className="text-xs text-muted-foreground break-words">
          AR note: Android phones open AR straight from these models.
          iPhone AR needs a USDZ version of a model — none of the library
          models has one yet, so on iPhone the viewer says so plainly
          instead of failing.
        </p>
      </CardContent>
      {open && (
        <ModelViewerOverlay
          title={open.name}
          src={open.src}
          iosSrc={open.iosSrc}
          onClose={() => setOpen(null)}
        />
      )}
    </Card>
  );
}

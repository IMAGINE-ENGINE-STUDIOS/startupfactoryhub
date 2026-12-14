import React, { useEffect, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Expand, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BW_MODEL_LIBRARY, type BWModelEntry } from '@/lib/modelLibrary';
import { ModelViewerOverlay } from '@/components/build-week/ModelViewer';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

/**
 * Step 5 — the 3D Model Library, in every city lobby, as a CAROUSEL
 * (founder order 2026-12-14: "make it a carrousel"). One row of square
 * cards, scroll-snap, arrow buttons — swipe or click through the fleet.
 *
 * The catalog is data (src/lib/modelLibrary.ts), cut by founder order to
 * Genius + space only: two Genius agents and six NASA machines, each
 * stationed in a home city (the globe stands them on their cities; each
 * card is tagged with its post). Anyone can browse and spin the models;
 * nothing here needs an account. A card's live preview only mounts when
 * the card scrolls into view, so a phone never downloads a 15 MB model
 * it didn't ask for — the full viewer (with AR) opens on tap.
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
      className={`flex w-[248px] shrink-0 snap-start flex-col rounded-[2px] border sm:w-[264px] ${BW_GLASS_PANEL} p-2`}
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
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-[2px] border border-teal-300/30 bg-[#02060f]/70 px-2 py-0.5 text-[10px] font-medium text-teal-200">
          <MapPin className="h-3 w-3" />
          {model.city}
        </span>
        <span className="absolute bottom-2 right-2 rounded-[2px] bg-[#02060f]/70 px-2 py-0.5 text-[10px] tabular-nums text-slate-300">
          {model.sizeLabel}
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-50 break-words">
        {model.name}
      </p>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground break-words">
        {model.description}
      </p>
      <Button
        onClick={() => onOpen(model)}
        variant="outline"
        className={`mt-2 w-full ${BW_GLASS_BUTTON}`}
      >
        <Expand className="mr-2 h-4 w-4" /> View in 3D &amp; AR
      </Button>
    </div>
  );
}

export default function ModelsSection() {
  const [open, setOpen] = useState<BWModelEntry | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const nudge = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    // One card (248) + gap (8) per click.
    el.scrollBy({ left: dir * 256, behavior: 'smooth' });
  };

  return (
    <Card className={`${TRON_CARD} md:col-span-2`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Box className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">3D Model Vault</span>
          <span className="ml-auto flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label="Scroll the model carousel back"
              className={`grid h-8 w-8 place-items-center border ${BW_GLASS_BUTTON}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label="Scroll the model carousel forward"
              className={`grid h-8 w-8 place-items-center border ${BW_GLASS_BUTTON}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </span>
        </CardTitle>
        <p className="text-sm text-muted-foreground break-words">
          Eight machines in the vault — Genius twice, the rest is NASA
          iron, each one posted to a home city on the globe. Ride the
          carousel, spin one in 3D, and on your phone drop it into your
          room with AR. Building your own? Your team bolts its own model
          onto its project page.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {BW_MODEL_LIBRARY.map((m) => (
            <ModelCard key={m.id} model={m} onOpen={setOpen} />
          ))}
        </div>
        <p className="text-xs text-muted-foreground break-words">
          AR note: Android phones open AR straight from these models.
          iPhone AR needs a USDZ version of a model — none of the vault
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

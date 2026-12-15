import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Hammer,
  Loader2,
  MapPin,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import PortalBackdrop from '@/components/build-week/PortalBackdrop';
import CityLightBanner from '@/components/build-week/CityLightBanner';
import { ClosedTag } from '@/components/build-week/ClosedTag';
import { BW_MODEL_LIBRARY } from '@/lib/modelLibrary';
import ParticipantGlobe from '@/components/build-week/ParticipantGlobe';
import PrizeSection from '@/components/build-week/PrizeSection';
import LivePulse from '@/components/build-week/LivePulse';
import { useHackathonLive } from '@/lib/useHackathonLive';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_FRAME,
  BW_GLASS_HERO,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import {
  MERCH_PRODUCTS,
  SFH_LOGO_URL,
  formatUsd,
  type MerchProduct,
} from '@/data/merchProducts';
import { useCountUp } from '@/lib/useCountUp';
import {
  CITY_COORDS,
  eventDisplayName,
  formatEventDate,
  getBuildWeekState,
  type HackathonEvent,
} from '@/lib/buildWeek';

// The hackathon tables are new (migration 20261214000000) and not yet in the
// generated types, so these calls go through an untyped handle. If the
// migration has not been applied yet, the page renders an honest "being set
// up" state instead of crashing.
const db = supabase as any;

const NAVY_BG = 'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';
// Liquid Glass surface (founder order 2026-12-14) — the one shared recipe
// in components/build-week/glass.ts, applied to every portal surface.
const TRON_CARD = BW_GLASS_CARD;

function LiveDot() {
  return (
    <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-[2px] bg-teal-300 opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-[2px] bg-teal-300" />
    </span>
  );
}

/** One event card — its builder count animates up when it appears. */
function EventCard({
  ev,
  count,
  joined,
  now,
}: {
  ev: HackathonEvent;
  count: number | undefined;
  joined: boolean;
  now: Date;
}) {
  const animated = useCountUp(count ?? null);
  const state = getBuildWeekState(ev, now);
  const live = state.phase === 'building' || state.phase === 'voting';
  return (
    <Card className={TRON_CARD}>
      <CardHeader>
        <CardTitle className="flex items-start justify-between gap-3 min-w-0">
          <span className="flex items-center gap-2 min-w-0">
            <MapPin className="h-5 w-5 shrink-0 text-teal-300" />
            <span className="min-w-0 break-words">
              {eventDisplayName(ev)}
            </span>
          </span>
          {ev.is_closed ? (
            <ClosedTag />
          ) : (
            <Badge
              variant="secondary"
              className="shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
            >
              {live && <LiveDot />}
              {PHASE_BADGE[state.phase]}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4 shrink-0" />
          <span>
            {formatEventDate(ev.starts_at, ev.timezone)} —{' '}
            {formatEventDate(ev.voting_closes_at, ev.timezone)}
          </span>
        </p>
        {count !== undefined && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold text-foreground tabular-nums">
                {animated}
              </span>{' '}
              {count === 1 ? 'builder' : 'builders'} in the arena
            </span>
          </p>
        )}
        {joined && (
          <p className="flex items-center gap-2 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            You&apos;re in — this city is yours
          </p>
        )}
        <Button
          asChild
          className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
        >
          <Link to={`/build-week/${ev.slug}`}>
            Enter {ev.city ?? 'event'}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
const TRON_GRID =
  'linear-gradient(rgba(45,212,191,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.05) 1px, transparent 1px)';

const PHASE_BADGE: Record<string, string> = {
  before: 'Boots up soon',
  building: 'Building now',
  voting: 'Demo & voting',
  finished: 'Finished',
};

/**
 * The one reusable Build Week portal home. Events are data: every
 * hackathon_events record gets a card here and its own lobby at
 * /build-week/<slug> — a new hackathon is a new record, never a rebuild.
 */
/**
 * One product tile in the merch carousel: the exact product (its
 * Printful mockup) dominating the tile, short name below, price. The
 * tinted logo panel remains ONLY as the image-failure fallback.
 */
function MerchCarouselCard({ product }: { product: MerchProduct }) {
  const colorHex = product.colors[0].hex;
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <Link
      to={`/merch?product=${product.id}`}
      className={`group block w-[248px] shrink-0 snap-start border p-2 ${BW_GLASS_PANEL}`}
    >
      <div
        className="relative flex h-36 items-center justify-center overflow-hidden rounded-[2px] border border-white/15"
        style={{
          background: `linear-gradient(155deg, ${colorHex} 0%, rgba(4,16,31,0.85) 78%)`,
        }}
      >
        <div className="absolute inset-0 bg-[linear-gradient(155deg,rgba(165,243,252,0.10),transparent_55%)]" />
        {!imageFailed ? (
          <img
            src={product.image}
            alt={product.name}
            className="relative z-10 h-full w-full object-contain p-1.5 drop-shadow-[0_0_18px_rgba(45,212,191,0.25)]"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <>
            <img
              src={SFH_LOGO_URL}
              alt={`Startup Factory Hub logo on the ${product.name}`}
              className="relative z-10 max-h-[62%] w-auto max-w-[72%] object-contain drop-shadow-[0_0_18px_rgba(45,212,191,0.35)]"
              loading="lazy"
            />
            <span className="absolute bottom-2 right-2 font-mono text-[10px] uppercase tracking-[0.25em] text-white/50">
              SFH
            </span>
          </>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium text-slate-100">
        {product.name}
      </p>
      <p className="flex items-center justify-between gap-2">
        <span className="font-bold tabular-nums">
          {formatUsd(product.priceCents)}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200 opacity-0 transition-opacity group-hover:opacity-100">
          View →
        </span>
      </p>
    </Link>
  );
}

/**
 * SFH Merch — the marketplace as a left-right scroll row on the
 * portal home, directly under the cities (founder order 2026-12-15).
 * Same snap carousel as the 3D Model Vault; every tile opens its
 * product at /merch. This section is the ONE merch entry point on
 * this page.
 */
function MerchScrollSection() {
  const trackRef = useRef<HTMLDivElement>(null);

  const nudge = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    // One card (248) + gap (8) per click — the Model Vault's step.
    el.scrollBy({ left: dir * 256, behavior: 'smooth' });
  };

  return (
    <Card className={TRON_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <ShoppingBag className="h-5 w-5 shrink-0 text-teal-300" />
          <span className="min-w-0 break-words">SFH Merch</span>
          <span className="ml-auto flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label="Scroll the merch row back"
              className={`grid h-8 w-8 place-items-center border ${BW_GLASS_BUTTON}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label="Scroll the merch row forward"
              className={`grid h-8 w-8 place-items-center border ${BW_GLASS_BUTTON}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </span>
        </CardTitle>
        <p className="text-sm text-muted-foreground break-words">
          Hoodies, tees, caps, mugs and more — every piece carries the
          SFH mark and is made to order. Anybody can buy, no sign-in
          needed. Ride the row, tap a piece, it opens in the store.
        </p>
      </CardHeader>
      <CardContent>
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {MERCH_PRODUCTS.map((p) => (
            <MerchCarouselCard key={p.id} product={p} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const BuildWeek = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<HackathonEvent[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [now] = useState(() => new Date());
  const globeRef = useRef<HTMLDivElement>(null);
  const [globeVisible, setGlobeVisible] = useState(false);

  // Step 9 — live layer: realtime pokes + a 30-second poll across ALL
  // events (null = the whole grid). When the live layer has a builders
  // total for an event it wins over the one-shot count fetched at load;
  // until then the load-time count stands. Nothing ever blanks out.
  const live = useHackathonLive(null);
  const liveCount = (ev: HackathonEvent): number | undefined =>
    live.counts[ev.id]?.builders ?? counts[ev.id];

  const totalBuilders = events.reduce(
    (sum, ev) => sum + (liveCount(ev) ?? 0),
    0,
  );
  const animatedTotal = useCountUp(totalBuilders);
  const globePoints = events
    .filter((ev) => ev.city && CITY_COORDS[ev.city])
    .map((ev) => ({
      city: ev.city as string,
      lat: CITY_COORDS[ev.city as string].lat,
      lon: CITY_COORDS[ev.city as string].lon,
      count: liveCount(ev) ?? 0,
    }));

  // Lazy-mount the globe only when its section nears the viewport.
  useEffect(() => {
    const el = globeRef.current;
    if (!el || globeVisible) return;
    const ob = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setGlobeVisible(true);
          ob.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [loading, globeVisible]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await db
        .from('hackathon_events')
        .select('*')
        .order('starts_at', { ascending: true });
      if (cancelled) return;
      if (error || !data) {
        setUnavailable(true);
        setLoading(false);
        return;
      }
      const list = data as HackathonEvent[];
      setEvents(list);

      // Step 9 — autonomy: poke every event's clock on load. Any phase
      // boundary that has passed gets its official announcement (and,
      // at the reveal, the winners' prize claims) from the database
      // itself — exactly once per boundary. Fire-and-forget; the
      // pg_cron tick runs the same core every minute regardless.
      for (const ev of list) {
        void (async () => {
          try {
            await db.rpc('hackathon_maybe_announce', { p_event_id: ev.id });
          } catch {
            /* announcements are automatic — never a page failure */
          }
        })();
      }

      // Real participant counts (rows themselves stay private behind RLS).
      const entries = await Promise.all(
        list.map(async (ev) => {
          const { data: count, error: rpcError } = await db.rpc(
            'hackathon_participant_count',
            { p_event_id: ev.id },
          );
          return [ev.id, !rpcError && typeof count === 'number' ? count : null] as const;
        }),
      );
      if (!cancelled) {
        const map: Record<string, number> = {};
        entries.forEach(([id, count]) => {
          if (count !== null) map[id] = count;
        });
        setCounts(map);
      }

      if (user) {
        const { data: mine } = await db
          .from('hackathon_participants')
          .select('event_id')
          .eq('user_id', user.id);
        if (!cancelled && mine) {
          setJoinedIds(new Set(mine.map((r: any) => r.event_id)));
        }
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // The shared build-week span for the banner: earliest kickoff to the
  // latest voting close across the live events (all cities run the same
  // week; the label is computed from the records, never hard-coded).
  const weekLabel =
    events.length > 0
      ? `${formatEventDate(
          events.reduce((a, b) => (a.starts_at < b.starts_at ? a : b))
            .starts_at,
          events[0].timezone,
        )} — ${formatEventDate(
          events.reduce((a, b) =>
            a.voting_closes_at > b.voting_closes_at ? a : b,
          ).voting_closes_at,
          events[0].timezone,
        )}`
      : undefined;

  return (
    <div
      className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-36 lg:pb-32"
      style={{ background: NAVY_BG }}
    >
      {/* Founder's cyberpunk cityscape + scrim + full-page Matrix rain,
          fixed behind everything on this page. */}
      <PortalBackdrop />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-500" />
      {/* Edge to edge (founder order): full viewport width, only a few px
          of gutter so text never touches the physical screen edge. The
          generous bottom padding keeps the platform's floating Genius AI
          button from ever sitting on portal content. Dense grid (founder
          order 2026-12-14): sections sit ~8px apart, panels nearly touch. */}
      <div className="relative z-10 w-full px-2 py-2 sm:px-3 sm:py-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>

        {/* The cyberpunk banner — cycles the cities of the live events */}
        <div className="mt-2">
          <CityLightBanner
            cities={events.map((ev) => ({
              name: ev.city ?? ev.name,
              closed: !!ev.is_closed,
            }))}
            datesLabel={weekLabel}
          />
        </div>

        {/* Hero — the Matrix rain is the page-wide fixed layer now
            (PortalBackdrop); the hero keeps only its Tron grid. */}
        <div className={`relative mt-2 min-w-0 overflow-hidden rounded-[2px] border ${BW_GLASS_HERO} px-3 py-4 sm:px-5 sm:py-5`}>
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: TRON_GRID, backgroundSize: '50px 50px' }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#04101f]/55" />
          <div className="relative z-10 min-w-0">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.35em] text-teal-300">
              Hackathon Portal — Zero Gatekeepers
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-wide min-w-0 break-words [text-shadow:0_0_24px_rgba(45,212,191,0.35)]">
              Build Week
            </h1>
            <p className="mt-2 max-w-2xl text-muted-foreground break-words">
              Pick a city. Jack in. One click and you&apos;re in — no
              application, no approval, nobody guarding the door. Every
              city runs itself off its own clock: build rooms, Demo Day,
              voting, winners. All week. All neon.
            </p>
          </div>
        </div>

        {/* Event list */}
        {loading ? (
          <div className="mt-2 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
          </div>
        ) : unavailable || events.length === 0 ? (
          <Card className={`mt-2 ${TRON_CARD}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Hammer className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">
                  Nothing on the grid — yet
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground break-words">
                The portal is warming up. The second the city events drop,
                they land right here — one click joins. No approval. No
                line.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {events.map((ev) => (
                <EventCard
                  key={ev.id}
                  ev={ev}
                  count={liveCount(ev)}
                  joined={joinedIds.has(ev.id)}
                  now={now}
                />
              ))}
            </div>

            {/* SFH Merch — the marketplace scroll row, directly under
                the cities (founder order 2026-12-15): products ride a
                left-right snap carousel, each tile opening its product
                at /merch. The one merch entry point on this page. */}
            <div className="mt-2">
              <MerchScrollSection />
            </div>

            {/* Live pulse — Step 9: every city's heartbeat in one feed
                (joins, teams, projects, scores, vote pulses), live via
                realtime pokes + a 30-second poll. Vote rows are bare
                pulses — no names, no projects — secrecy holds. */}
            <div className="mt-2">
              <LivePulse
                items={live.activity}
                showCity
                title="Live pulse — every city"
              />
            </div>

            {/* Live globe — a city lights up as its builders join */}
            <div ref={globeRef} className="mt-2">
              <Card className={TRON_CARD}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 min-w-0">
                    <Globe2 className="h-5 w-5 shrink-0 text-teal-300" />
                    <span className="min-w-0 break-words">
                      Around the World, Live
                    </span>
                    {totalBuilders > 0 && (
                      <Badge
                        variant="secondary"
                        className="ml-auto shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
                      >
                        <LiveDot />
                        {animatedTotal} building
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {globeVisible ? (
                    <div className={`min-w-0 overflow-hidden rounded-[2px] border ${BW_GLASS_FRAME}`}>
                      <ParticipantGlobe
                        key={globePoints.map((p) => p.count).join(',')}
                        points={globePoints}
                      />
                    </div>
                  ) : (
                    <div className="flex h-[420px] sm:h-[560px] lg:h-[600px] items-center justify-center">
                      <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground break-words">
                    City points only — nobody&apos;s exact location, ever. A
                    city lights up with its first builder and grows with
                    every one after. And standing on their home cities:
                    the 3D fleet — Genius and NASA iron, posted where they
                    belong.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* 3D Model Library — Step 5: the full library lives in every
                city lobby (the cards above lead there). */}
            <Card className={`mt-2 ${TRON_CARD}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 min-w-0">
                  <Box className="h-5 w-5 shrink-0 text-teal-300" />
                  <span className="min-w-0 break-words">
                    3D Model Vault — in every city lobby
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground break-words">
                  {BW_MODEL_LIBRARY.length} machines wait in every
                  city&apos;s lobby — Genius twice, the rest NASA iron,
                  each one posted to a home city on the globe above. Spin
                  them in 3D. On your phone, drop them into your room with
                  AR. Pick a city and go look.
                </p>
              </CardContent>
            </Card>

            {/* Winner's Prize — the same block every city lobby carries:
                a Members Club year + all partner perks, $19,495 total,
                itemized inside. */}
            <div className="mt-2">
              <PrizeSection />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BuildWeek;

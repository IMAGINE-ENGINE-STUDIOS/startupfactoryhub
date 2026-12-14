import { useEffect, useRef, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import ParticipantGlobe, {
  type GlobePoint,
} from '@/components/build-week/ParticipantGlobe';
import {
  BW_GLASS_CARD,
  BW_GLASS_FRAME,
} from '@/components/build-week/glass';
import { CITY_COORDS, type HackathonEvent } from '@/lib/buildWeek';

// The hackathon tables are new (migration 20261214000000) and not yet in
// the generated types, so these calls go through an untyped handle — the
// same pattern as the Build Week portal pages.
const db = supabase as any;

const NAVY_BG = 'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';

function LiveDot() {
  return (
    <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-[2px] bg-teal-300 opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-[2px] bg-teal-300" />
    </span>
  );
}

/**
 * The Build Week globe as a self-contained panel — founder order
 * 2026-12-14 08:56 ET: this globe (the Cesium ParticipantGlobe with the
 * 3D fleet standing on its home cities) REPLACES the old Mapbox globe in
 * the Resources tab. It reads the same data the portal reads —
 * hackathon_events for the cities, the hackathon_participant_count RPC
 * for the live builder counts — and renders the shared ParticipantGlobe,
 * so the Resources tab and the portal home can never drift apart.
 *
 * Mounted by: every dashboard's Resources tab, the public /resources
 * page, and the landing page's Resource Map section. The old
 * GlobalResourcesMap component is untouched and still serves its other
 * surfaces (Emergency, 4D Map, Earth Intel).
 */
export default function BuildWeekGlobePanel() {
  const [points, setPoints] = useState<GlobePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const globeRef = useRef<HTMLDivElement>(null);
  const [globeVisible, setGlobeVisible] = useState(false);

  const totalBuilders = points.reduce((sum, p) => sum + p.count, 0);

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

      // Real participant counts (rows themselves stay private behind RLS).
      const entries = await Promise.all(
        list.map(async (ev) => {
          const { data: count, error: rpcError } = await db.rpc(
            'hackathon_participant_count',
            { p_event_id: ev.id },
          );
          return [ev.id, !rpcError && typeof count === 'number' ? count : 0] as const;
        }),
      );
      if (cancelled) return;
      const counts: Record<string, number> = {};
      entries.forEach(([id, count]) => {
        counts[id] = count;
      });
      setPoints(
        list
          .filter((ev) => ev.city && CITY_COORDS[ev.city])
          .map((ev) => ({
            city: ev.city as string,
            lat: CITY_COORDS[ev.city as string].lat,
            lon: CITY_COORDS[ev.city as string].lon,
            count: counts[ev.id] ?? 0,
          })),
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Lazy-mount the globe only when the panel nears the viewport (Cesium
  // loads from its CDN at mount — never pay for it off-screen).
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

  return (
    <div
      className="h-full w-full min-w-0 overflow-y-auto p-2"
      style={{ background: NAVY_BG }}
    >
      <Card className={`${BW_GLASS_CARD} text-slate-100`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 min-w-0">
            <Globe2 className="h-5 w-5 shrink-0 text-teal-300" />
            <span className="min-w-0 break-words">Around the World, Live</span>
            {totalBuilders > 0 && (
              <Badge
                variant="secondary"
                className="ml-auto shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
              >
                <LiveDot />
                {totalBuilders} building
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-[420px] sm:h-[560px] lg:h-[600px] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
            </div>
          ) : unavailable || points.length === 0 ? (
            <div className="flex h-[420px] sm:h-[560px] lg:h-[600px] flex-col items-center justify-center gap-3 p-6 text-center">
              <Globe2 className="h-8 w-8 text-teal-300" />
              <p className="text-sm text-slate-300/80 break-words">
                Nothing on the grid — yet. The second the city events drop,
                the globe lights up right here.
              </p>
            </div>
          ) : (
            <div ref={globeRef}>
              {globeVisible ? (
                <div
                  className={`min-w-0 overflow-hidden rounded-[2px] border ${BW_GLASS_FRAME}`}
                >
                  <ParticipantGlobe
                    key={points.map((p) => p.count).join(',')}
                    points={points}
                  />
                </div>
              ) : (
                <div className="flex h-[420px] sm:h-[560px] lg:h-[600px] items-center justify-center">
                  <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
                </div>
              )}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-300/70 break-words">
            City points only — nobody&apos;s exact location, ever. A city
            lights up with its first builder and grows with every one after.
            And standing on their home cities: the 3D fleet — Genius and
            NASA iron, posted where they belong.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

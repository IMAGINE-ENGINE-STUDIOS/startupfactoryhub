import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type {
  HackathonLiveActivity,
  HackathonLiveCounts,
} from './buildWeek';

/**
 * Step 9 — the portal's live layer (migration 20261214080000).
 *
 * One hook feeds both the portal home (eventId = null → every event)
 * and a city lobby (eventId = that event). Data comes from the two
 * board-safe RPCs (hackathon_live_counts / hackathon_live_activity);
 * freshness comes from two drivers:
 *
 *   - Realtime pokes: the participants/teams/projects/scores tables
 *     are in the realtime publication. A subscription hears only rows
 *     the viewer's RLS lets them read — an event's participants hear
 *     their event live; an anonymous visitor hears nothing. Either way
 *     a poke just schedules a refetch: the RPC answer is the truth.
 *   - A 30-second poll that runs regardless, so counts and the pulse
 *     are never stale and never depend on the socket. On any failure
 *     the last good data stays on screen — the UI never blanks to
 *     zeros.
 *
 * Pass undefined to disable the hook entirely (a lobby whose event has
 * not loaded yet).
 */

const db = supabase as any;

export interface HackathonLive {
  /** Live totals keyed by event id. */
  counts: Record<string, HackathonLiveCounts>;
  /** The Live pulse, newest first. */
  activity: HackathonLiveActivity[];
  /** True after the first successful fetch. */
  loaded: boolean;
}

const POLL_MS = 30000;
const POKE_DEBOUNCE_MS = 700;

export function useHackathonLive(
  eventId: string | null | undefined,
): HackathonLive {
  const [counts, setCounts] = useState<Record<string, HackathonLiveCounts>>({});
  const [activity, setActivity] = useState<HackathonLiveActivity[]>([]);
  const [loaded, setLoaded] = useState(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    if (eventId === undefined) {
      setCounts({});
      setActivity([]);
      setLoaded(false);
      return;
    }
    aliveRef.current = true;
    let pokeTimer: number | undefined;
    let channel: any = null;

    const refresh = async () => {
      try {
        const [countsRes, activityRes] = await Promise.all([
          db.rpc('hackathon_live_counts', { p_event_id: eventId }),
          db.rpc('hackathon_live_activity', {
            p_event_id: eventId,
            p_limit: 20,
          }),
        ]);
        if (!aliveRef.current) return;
        if (!countsRes.error && Array.isArray(countsRes.data)) {
          const map: Record<string, HackathonLiveCounts> = {};
          for (const row of countsRes.data) {
            map[row.event_id] = {
              builders: row.builders,
              teams: row.teams,
              projects: row.projects,
            };
          }
          setCounts(map);
        }
        if (!activityRes.error && Array.isArray(activityRes.data)) {
          setActivity(activityRes.data as HackathonLiveActivity[]);
        }
        // Only a fully answered round counts as loaded; a failed round
        // keeps whatever is already on screen (never stale zeros).
        if (!countsRes.error && !activityRes.error) setLoaded(true);
      } catch {
        /* keep the last good data — the next poll retries */
      }
    };

    const scheduleRefresh = () => {
      if (pokeTimer) window.clearTimeout(pokeTimer);
      pokeTimer = window.setTimeout(() => void refresh(), POKE_DEBOUNCE_MS);
    };

    void refresh();
    const poll = window.setInterval(() => void refresh(), POLL_MS);

    // Realtime pokes (best-effort — the poll above is the guarantee).
    // hackathon_votes is deliberately NOT subscribed: realtime honors
    // RLS, so it could only ever deliver a voter their own rows; vote
    // pulses arrive through the activity RPC on the poll cycle.
    try {
      channel = (supabase as any).channel(
        `hackathon-live-${eventId ?? 'all'}`,
      );
      const filteredTables = [
        'hackathon_participants',
        'hackathon_teams',
        'hackathon_scores',
      ];
      for (const table of filteredTables) {
        const config: Record<string, unknown> = {
          event: '*',
          schema: 'public',
          table,
        };
        if (eventId) config.filter = `event_id=eq.${eventId}`;
        channel = channel.on('postgres_changes', config, scheduleRefresh);
      }
      // Projects carry no event_id column, so no filter — RLS still
      // scopes delivery, and a stray poke only costs one refetch.
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hackathon_projects' },
        scheduleRefresh,
      );
      channel.subscribe();
    } catch {
      /* no socket — the 30-second poll still keeps everything fresh */
    }

    return () => {
      aliveRef.current = false;
      if (pokeTimer) window.clearTimeout(pokeTimer);
      window.clearInterval(poll);
      if (channel) {
        try {
          void (supabase as any).removeChannel(channel);
        } catch {
          /* already gone */
        }
      }
    };
  }, [eventId]);

  return { counts, activity, loaded };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  Github,
  Hammer,
  Loader2,
  Lock,
  LogOut,
  Sparkles,
  Unlink,
  Users,
  Video,
} from 'lucide-react';
import type { UserIdentity } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import PortalBackdrop from '@/components/build-week/PortalBackdrop';
import { ClosedBanner, ClosedTag } from '@/components/build-week/ClosedTag';
import TeamsSection from '@/components/build-week/TeamsSection';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_CHIP,
  BW_GLASS_DASHED,
  BW_GLASS_HERO,
  BW_GLASS_INPUT,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import RoomsSection from '@/components/build-week/RoomsSection';
import ModelsSection from '@/components/build-week/ModelsSection';
import VotingSection from '@/components/build-week/VotingSection';
import PrizeSection from '@/components/build-week/PrizeSection';
import LivePulse from '@/components/build-week/LivePulse';
import { useHackathonLive } from '@/lib/useHackathonLive';
import ArcadeSection from '@/components/build-week/ArcadeSection';
import MusicSection from '@/components/build-week/MusicSection';
import { GitHubHandleLink } from '@/components/build-week/RepoActivity';
import { checkGitHubUser, isValidGitHubUsername } from '@/lib/github';
import { useCountUp } from '@/lib/useCountUp';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  PORTAL_TOOL_PERKS,
  eventDisplayName,
  formatEventDate,
  formatEventDateTime,
  getBuildWeekState,
  getSchedule,
  splitCountdown,
  type HackathonEvent,
} from '@/lib/buildWeek';

// The hackathon tables are new (migration 20261214000000) and not yet in the
// generated types, so these calls go through an untyped handle. If the
// migration has not been applied yet, every call fails and the page renders
// an honest "being set up" state instead of crashing.
const db = supabase as any;

/**
 * Liquid Glass treatment, scoped to this portal (founder order
 * 2026-12-14): every surface is glass — the one shared recipe in
 * components/build-week/glass.ts — layered over the deep-navy backdrop
 * (the platform's Accelerated Fundraising gradient), the tech grid and
 * the platform's own Matrix rain in the hero.
 */
const NAVY_BG =
  'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';
const TRON_CARD = BW_GLASS_CARD;
const TRON_GRID =
  'linear-gradient(rgba(45,212,191,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.05) 1px, transparent 1px)';

const PHASE_COPY: Record<string, { badge: string; headline: string }> = {
  before: { badge: 'Boots up soon', headline: 'Suit up. The build starts soon.' },
  building: { badge: 'Building now', headline: 'The week is LIVE. Build it. Ship it. Show it.' },
  voting: { badge: 'Demo & voting', headline: 'Demo Day. Lights up — the community votes.' },
  finished: { badge: 'Wrapped', headline: 'Game over — this Build Week is in the books.' },
};

function CountdownBoxes({ target, now }: { target: string; now: Date }) {
  const { days, hours, minutes, seconds } = splitCountdown(target, now);
  const cells = [
    { value: days, label: 'days' },
    { value: hours, label: 'hrs' },
    { value: minutes, label: 'min' },
    { value: seconds, label: 'sec' },
  ];
  return (
    <div className="grid grid-cols-4 gap-2 w-full max-w-md">
      {cells.map((c) => (
        <div
          key={c.label}
          className={`min-w-0 rounded-[2px] border ${BW_GLASS_CHIP} px-2 py-3 text-center`}
        >
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums leading-none text-cyan-200 [text-shadow:0_0_12px_rgba(34,211,238,0.65)]">
            {String(c.value).padStart(2, '0')}
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {c.label}
          </div>
        </div>
      ))}
    </div>
  );
}

const BuildWeekEvent = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState<HackathonEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveArmed, setLeaveArmed] = useState(false);
  // Step 3 — my GitHub handle (hackathon_participants.github_username).
  const [myHandle, setMyHandle] = useState<string | null>(null);
  const [handleDraft, setHandleDraft] = useState('');
  const [savingHandle, setSavingHandle] = useState(false);
  // OAuth upgrade — my linked GitHub identity (Supabase Auth) and whether
  // the stored handle is verified by it (github_verified on my row).
  const [ghIdentity, setGhIdentity] = useState<UserIdentity | null>(null);
  const [ghChecked, setGhChecked] = useState(false);
  const [myVerified, setMyVerified] = useState(false);
  const [ghBusy, setGhBusy] = useState(false);
  const [participantCount, setParticipantCount] = useState<number | null>(null);
  const animatedCount = useCountUp(participantCount);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Warm the project-page chunk while the lobby idles. Clicking "Project
  // page" into a cold lazy chunk inside a route transition could leave
  // the lobby on screen until a manual reload (founder's live test,
  // 2026-12-14) — with the chunk already loaded, navigation is instant.
  useEffect(() => {
    const warm = () => {
      void import('./BuildWeekProject').catch(() => {
        /* a failed warm-up is harmless — the click retries the load */
      });
    };
    const ric = (
      window as any
    ).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;
    if (ric) {
      const id = ric(warm, { timeout: 2500 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const t = setTimeout(warm, 1500);
    return () => clearTimeout(t);
  }, []);

  const fetchCount = useCallback(async (eventId: string) => {
    const { data, error } = await db.rpc('hackathon_participant_count', {
      p_event_id: eventId,
    });
    if (!error && typeof data === 'number') setParticipantCount(data);
  }, []);

  // Step 9 — live layer: realtime pokes + a 30-second poll keep this
  // event's totals and Live pulse current with no manual refresh. The
  // hook is disabled (undefined) until the event record lands.
  const live = useHackathonLive(event?.id);

  // The live builders total is the same number fetchCount serves; when
  // the live layer reports it, it wins (it reconciles joins/leaves made
  // in other tabs and by other builders, live).
  useEffect(() => {
    if (!event) return;
    const builders = live.counts[event.id]?.builders;
    if (typeof builders === 'number') setParticipantCount(builders);
  }, [live.counts, event]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await db
        .from('hackathon_events')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (cancelled) return;
      if (error || !data) {
        // Table missing (migration not applied yet) or no event seeded:
        // degrade honestly, never crash.
        setUnavailable(true);
        setLoading(false);
        return;
      }
      setEvent(data as HackathonEvent);
      fetchCount(data.id);
      // Step 9 — autonomy: the portal pokes the event's clock on every
      // load. If a phase boundary (submissions close, Demo Day, voting
      // close/reveal) has passed since the last check, the database
      // publishes the official announcement itself — exactly once —
      // and records the winners' prize claims. Fire-and-forget: a
      // missing migration or a quiet clock changes nothing here (the
      // pg_cron tick runs the same core every minute regardless).
      void (async () => {
        try {
          await db.rpc('hackathon_maybe_announce', { p_event_id: data.id });
        } catch {
          /* announcements are automatic — never a lobby failure */
        }
      })();
      if (user) {
        const { data: mine } = await db
          .from('hackathon_participants')
          .select('id')
          .eq('event_id', data.id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (!cancelled && mine) setJoined(true);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, fetchCount]);

  const state = useMemo(
    () => (event ? getBuildWeekState(event, now) : null),
    [event, now],
  );
  const schedule = useMemo(
    () => (event ? getSchedule(event, now) : []),
    [event, now],
  );

  const handleCopyCode = async () => {
    if (!event?.lovable_code) return;
    try {
      await navigator.clipboard.writeText(event.lovable_code);
      toast({ title: 'Code copied', description: 'Paste it at Lovable checkout.' });
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Select the code and copy it manually.',
        variant: 'destructive',
      });
    }
  };

  /** Join the event — also the first half of the team-invite flow (Step 2),
   *  so it returns whether the caller is on the roster when it resolves.
   *  Optimistic: the joined state, the Lovable code reveal and the builder
   *  count flip immediately (the founder's test saw seconds of lag behind
   *  the toast); the server count reconciles on refetch, and a failed
   *  write rolls the UI back honestly. */
  const ensureParticipant = async (): Promise<boolean> => {
    if (!user) {
      navigate('/auth');
      return false;
    }
    if (!event) return false;
    if (joined) return true;
    // Closed event (is_closed on the record): new joins are refused —
    // the Join button is already replaced by the CLOSED tag, and this
    // is the same refusal on the shared join path (team create/join
    // flows enter through here too). Members already in are untouched:
    // the joined check above returns first.
    if (event.is_closed) {
      toast({
        title: 'This event is closed',
        description: `${eventDisplayName(event)} is not taking new builders.`,
      });
      return false;
    }
    const prevCount = participantCount;
    setJoined(true);
    setParticipantCount((c) => (c === null ? c : c + 1));
    setJoining(true);
    try {
      const { error } = await db.from('hackathon_participants').insert({
        event_id: event.id,
        user_id: user.id,
      });
      // 23505 = already joined (double tap / second tab) — that is success.
      if (error && error.code !== '23505') throw error;
      fetchCount(event.id);
      toast({
        title: "You're in!",
        description: `${eventDisplayName(event)} — see you at kickoff.`,
      });
      return true;
    } catch (err: any) {
      setJoined(false);
      setParticipantCount(prevCount);
      toast({
        title: 'Could not join just now',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setJoining(false);
    }
  };

  const handleJoin = () => {
    void ensureParticipant();
  };

  /** Leave the event (two-step confirm, the platform's pattern). If I am
   *  on a team in this event I leave that too — deleting the team when I
   *  am its last member and may — so no roster row or empty team is ever
   *  orphaned by a leave. */
  const handleLeaveEvent = async () => {
    if (!user || !event) return;
    if (!leaveArmed) {
      setLeaveArmed(true);
      return;
    }
    setLeaveArmed(false);
    setLeaving(true);
    try {
      const { data: evTeams } = await db
        .from('hackathon_teams')
        .select('id, created_by')
        .eq('event_id', event.id);
      const teamList = (evTeams ?? []) as { id: string; created_by: string }[];
      if (teamList.length > 0) {
        const { data: myRows } = await db
          .from('hackathon_team_members')
          .select('id, team_id, role')
          .eq('user_id', user.id)
          .in(
            'team_id',
            teamList.map((t) => t.id),
          );
        for (const row of (myRows ?? []) as {
          id: string;
          team_id: string;
          role: string;
        }[]) {
          const { count } = await db
            .from('hackathon_team_members')
            .select('id', { count: 'exact', head: true })
            .eq('team_id', row.team_id);
          const teamRow = teamList.find((t) => t.id === row.team_id);
          const canDelete =
            row.role === 'owner' || teamRow?.created_by === user.id;
          if (count === 1 && canDelete) {
            await db.from('hackathon_teams').delete().eq('id', row.team_id);
          } else {
            await db
              .from('hackathon_team_members')
              .delete()
              .eq('id', row.id);
          }
        }
      }
      const { error } = await db
        .from('hackathon_participants')
        .delete()
        .eq('event_id', event.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setJoined(false);
      setParticipantCount((c) => (c === null ? c : Math.max(0, c - 1)));
      fetchCount(event.id);
      toast({
        title: 'You left the event',
        description: 'You can rejoin any time with one click.',
      });
    } catch (err: any) {
      toast({
        title: 'Could not leave just now',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setLeaving(false);
    }
  };

  /** Write my GitHub handle + verified flag to my own participant row
   *  (the Step 3 own-row UPDATE policy covers it). Returns true when the
   *  verified flag was written too; if the flag's migration has not
   *  landed yet, the write degrades to the handle alone instead of
   *  failing. Throws only when even the handle write fails. */
  const writeMyGitHub = async (
    handle: string | null,
    verified: boolean,
  ): Promise<boolean> => {
    if (!user || !event) return false;
    const full = await db
      .from('hackathon_participants')
      .update({ github_username: handle, github_verified: verified })
      .eq('event_id', event.id)
      .eq('user_id', user.id);
    if (!full.error) return true;
    const basic = await db
      .from('hackathon_participants')
      .update({ github_username: handle })
      .eq('event_id', event.id)
      .eq('user_id', user.id);
    if (basic.error) throw basic.error;
    return false;
  };

  // Step 3 + OAuth upgrade — once I am on the roster, load my stored
  // handle AND check my auth identities. The GitHub identity is the
  // truth: this same effect is what lands the verified handle after the
  // Connect GitHub redirect returns to this lobby (the page reloads with
  // the identity linked, getUser() reports it, and the login GitHub
  // reports is persisted here with github_verified = true — no extra
  // page or callback screen). Best-effort throughout: a missing
  // migration degrades to the typed-handle flow, never a crash.
  useEffect(() => {
    if (!user || !event || !joined) return;
    let cancelled = false;
    (async () => {
      let storedHandle: string | null = null;
      let storedVerified = false;
      const full = await db
        .from('hackathon_participants')
        .select('github_username, github_verified')
        .eq('event_id', event.id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (full.data) {
        storedHandle = full.data.github_username ?? null;
        storedVerified = !!full.data.github_verified;
      } else {
        const basic = await db
          .from('hackathon_participants')
          .select('github_username')
          .eq('event_id', event.id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (basic.data) storedHandle = basic.data.github_username ?? null;
      }
      if (cancelled) return;

      let identity: UserIdentity | null = null;
      let login: string | null = null;
      try {
        const { data } = await supabase.auth.getUser();
        const found = data.user?.identities?.find(
          (i) => i.provider === 'github',
        );
        if (found) {
          identity = found;
          login =
            found.identity_data?.user_name ??
            found.identity_data?.preferred_username ??
            null;
        }
      } catch {
        /* identity read is best-effort — the typed fallback still works */
      }
      if (cancelled) return;

      setGhIdentity(identity);
      setGhChecked(true);

      if (identity && login) {
        setMyHandle(login);
        setHandleDraft(login);
        if (storedHandle !== login || !storedVerified) {
          try {
            const wroteFlag = await writeMyGitHub(login, true);
            if (!cancelled) setMyVerified(wroteFlag);
          } catch {
            if (!cancelled) setMyVerified(false);
          }
        } else {
          setMyVerified(true);
        }
      } else {
        setMyHandle(storedHandle);
        setHandleDraft(storedHandle ?? '');
        setMyVerified(storedVerified);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, event, joined]);

  /** Connect GitHub — Supabase Auth identity linking. The browser leaves
   *  for github.com and returns to this exact lobby URL; the effect
   *  above then finds the new identity and lands the verified handle on
   *  its own. Any error (e.g. manual identity linking disabled on the
   *  project) is shown plainly. */
  const handleConnectGitHub = async () => {
    setGhBusy(true);
    try {
      const { error } = await supabase.auth.linkIdentity({
        provider: 'github',
        options: {
          redirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      });
      if (error) throw error;
      // Success means the browser is navigating to GitHub — keep the
      // button busy so a second tap cannot start a second flow.
    } catch (err: any) {
      toast({
        title: 'Could not connect GitHub',
        description:
          err?.message ||
          'GitHub connect is not available right now — you can type your handle instead.',
        variant: 'destructive',
      });
      setGhBusy(false);
    }
  };

  /** Disconnect GitHub — unlink the identity, then clear the stored
   *  handle + flag on this event's row. When GitHub is the account's
   *  ONLY sign-in identity Supabase refuses the unlink; in that case the
   *  event-level disconnect still happens (handle cleared here) and the
   *  user is told plainly that the account link itself stays. */
  const handleDisconnectGitHub = async () => {
    if (!user || !event || !ghIdentity) return;
    setGhBusy(true);
    try {
      const { error } = await supabase.auth.unlinkIdentity(ghIdentity);
      if (error) {
        // Last-identity case (found in live testing 2026-12-14): GitHub
        // is this account's ONLY sign-in identity, so Supabase refuses
        // the unlink — "User must have at least 1 identity after
        // unlinking" — and the user is stuck connected. The account
        // link has to stay, but the disconnect the user actually wants
        // is event-level: clear the handle off this event's roster and
        // say plainly what happened.
        const msg = (error.message || '').toLowerCase();
        if (
          msg.includes('at least 1 identity') ||
          msg.includes('at least one identity')
        ) {
          try {
            await writeMyGitHub(null, false);
            setMyHandle(null);
            setMyVerified(false);
            setHandleDraft('');
            toast({
              title: 'Handle removed from this event',
              description:
                'Your GitHub handle no longer shows for this event. The GitHub link itself stays — it is how this account signs in, so it cannot be unlinked.',
            });
          } catch {
            toast({
              title: 'Could not remove your handle',
              description:
                'The GitHub link stays (it is how this account signs in), and your saved handle could not be cleared just now — please try again.',
              variant: 'destructive',
            });
          }
          return;
        }
        throw error;
      }
      setGhIdentity(null);
      try {
        await writeMyGitHub(null, false);
        setMyHandle(null);
        setMyVerified(false);
        setHandleDraft('');
        toast({
          title: 'GitHub disconnected',
          description:
            'Your handle was removed from this event. You can reconnect, or type a handle instead.',
        });
      } catch {
        toast({
          title: 'GitHub disconnected',
          description:
            'The connection is gone, but your saved handle could not be cleared — it may still show until you remove it.',
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Could not disconnect GitHub',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setGhBusy(false);
    }
  };

  /** Save (or clear) a TYPED GitHub handle — the unverified fallback
   *  under the Connect button. The handle is checked live against
   *  GitHub: a name GitHub says does not exist is refused; if GitHub is
   *  unreachable/rate-limited the handle saves anyway rather than
   *  blocking the builder. Always stored with github_verified = false. */
  const handleSaveGitHub = async () => {
    if (!user || !event) return;
    const handle = handleDraft.trim().replace(/^@/, '');
    if (handle && !isValidGitHubUsername(handle)) {
      toast({
        title: 'That is not a valid GitHub username',
        description: 'Letters, numbers and hyphens only — no spaces, no leading or trailing hyphen.',
        variant: 'destructive',
      });
      return;
    }
    setSavingHandle(true);
    try {
      if (handle) {
        const check = await checkGitHubUser(handle);
        if (check === 'not-found') {
          toast({
            title: 'That GitHub account was not found',
            description: `GitHub has no user named ${handle} — check the spelling and try again.`,
            variant: 'destructive',
          });
          return;
        }
      }
      await writeMyGitHub(handle || null, false);
      setMyHandle(handle || null);
      setMyVerified(false);
      toast({
        title: handle ? `GitHub handle saved: @${handle}` : 'GitHub handle removed',
        description: handle
          ? 'Saved as an unverified handle — connect GitHub above to verify it. It shows next to your name on team rosters and project pages.'
          : 'Your handle no longer shows on rosters and project pages.',
      });
    } catch (err: any) {
      toast({
        title: 'Could not save your GitHub handle',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setSavingHandle(false);
    }
  };

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: NAVY_BG }}
      >
        <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
      </div>
    );
  }

  if (unavailable || !event || !state) {
    return (
      <div
        className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-36 lg:pb-32"
        style={{ background: NAVY_BG }}
      >
        <PortalBackdrop />
        <div className="relative z-10 w-full px-2 py-3 sm:px-3">
          <Link
            to="/build-week"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> All Build Week events
          </Link>
          <Card className={`mt-2 ${TRON_CARD}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Hammer className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Build Week</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground break-words">
                This portal is still being wired up. Check back in a little
                while — when it opens, joining takes one click. No
                approval. No line.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const phaseCopy = PHASE_COPY[state.phase];

  return (
    <div
      className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-36 lg:pb-32"
      style={{ background: NAVY_BG }}
    >
      {/* Founder's cyberpunk cityscape + scrim + full-page Matrix rain,
          fixed behind everything on this page. */}
      <PortalBackdrop />
      {/* teal→cyan→indigo accent line, as on the Accelerated Fundraising hero */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-500" />
      {/* Edge to edge (founder order): full viewport width, a few px of
          gutter only; deep bottom padding so the floating Genius AI
          button never covers card content. */}
      <div className="relative z-10 w-full px-2 py-2 sm:px-3 sm:py-3">
        <Link
          to="/build-week"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> All Build Week events
        </Link>

        {/* Closed event — the VERY neon banner sits at the very top of
            the lobby (founder order 2026-12-15), driven by the record's
            is_closed flag. The rest of the lobby renders as always. */}
        {event.is_closed && <ClosedBanner />}

        {/* Hero + countdown — tech grid behind; the Matrix rain is the
            page-wide fixed layer (PortalBackdrop), text on top */}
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
          <Badge
            variant="secondary"
            className="mb-3 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
          >
            {(state.phase === 'building' || state.phase === 'voting') && (
              <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-[2px] bg-teal-300 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-[2px] bg-teal-300" />
              </span>
            )}
            {phaseCopy.badge}
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-wide min-w-0 break-words [text-shadow:0_0_24px_rgba(45,212,191,0.35)]">
            {eventDisplayName(event)}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm sm:text-base text-muted-foreground">
            <CalendarDays className="h-4 w-4 shrink-0" />
            <span>
              {formatEventDate(event.starts_at, event.timezone)} —{' '}
              {formatEventDate(event.voting_closes_at, event.timezone)}
            </span>
          </p>
          {event.description && (
            <p className="mt-2 max-w-2xl text-muted-foreground break-words">
              {event.description}
            </p>
          )}
          <p className="mt-2 text-lg font-medium">{phaseCopy.headline}</p>
          {state.phase !== 'finished' ? (
            <div className="mt-3 min-w-0">
              <p className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Clock3 className="h-4 w-4 shrink-0" />
                {state.nextLabel}
              </p>
              <CountdownBoxes target={state.nextAt} now={now} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Winners were revealed{' '}
              {formatEventDate(event.voting_closes_at, event.timezone)}.
            </p>
          )}
          </div>
        </div>

        {/* Step 2 — Teams & Projects: create/join teams, invite links,
            project pages. Fully self-serve; locks at submissions close.
            Founder order (2026-12-14): directly under the banner, first
            section on the page — not at the end. */}
        <TeamsSection
          event={event}
          user={user}
          joined={joined}
          ensureParticipant={ensureParticipant}
          now={now}
        />

        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
          {/* Lovable — participants-only tool perk; the code is per-event
              data (event.lovable_code). No code on the record = no card. */}
          {event.lovable_code && (
          <Card className={`${TRON_CARD} md:col-span-2`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-5 w-5 shrink-0 text-cyan-300" />
                <span className="min-w-0 break-words">
                  Lovable — your build weapon
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {joined ? (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    Your event perk: a free{' '}
                    <span className="font-medium text-foreground">
                      {PORTAL_TOOL_PERKS.lovable.plan}
                    </span>
                    . Grab it before the event ends —{' '}
                    {formatEventDate(event.voting_closes_at, event.timezone)} —
                    and keep the code inside the event. Participants only.
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                    <code className={`min-w-0 flex-1 rounded-[2px] border ${BW_GLASS_CHIP} px-4 py-3 text-center font-mono text-lg sm:text-xl font-bold tracking-[0.2em] text-cyan-200 break-all`}>
                      {event.lovable_code}
                    </code>
                    <Button
                      onClick={handleCopyCode}
                      className="shrink-0 shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                    >
                      <Copy className="mr-2 h-4 w-4" /> Copy code
                    </Button>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    How to apply the code
                  </p>
                  <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                    <li className="break-words">
                      Go to{' '}
                      <a
                        href={PORTAL_TOOL_PERKS.lovable.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-300 underline underline-offset-2"
                      >
                        lovable.dev
                      </a>
                    </li>
                    <li className="break-words">
                      If you don't have an account, click{' '}
                      <strong>“Get started”</strong> → Create an account.
                    </li>
                    <li className="break-words">
                      If you have an account, go to{' '}
                      <strong>Settings → Plans &amp; Credits</strong>.
                    </li>
                    <li className="break-words">
                      Select <strong>Pro Plan 1 (100 credits)</strong>. Make
                      sure to choose the monthly plan.
                    </li>
                    <li className="break-words">
                      At checkout, enter your discount code:{' '}
                      <span className="font-mono font-semibold text-cyan-200 break-all">
                        {event.lovable_code}
                      </span>
                    </li>
                  </ol>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                    <li className="break-words">
                      The code gives access to Pro Plan 1 (100 credits) at no
                      cost, and unlocks all Pro Plan 1 features for the
                      duration of the plan.
                    </li>
                    <li className="break-words">
                      The code must be redeemed by the end of the event, and
                      should not be shared with anyone outside of the event.
                    </li>
                    <li className="break-words">
                      Valid only for purchases billed in USD. Check your
                      checkout currency before redeeming. If it does not
                      match, contact community@lovable.dev.
                    </li>
                    <li className="break-words">
                      If you already have a paid account, create a new
                      workspace to redeem the code.
                    </li>
                    <li className="break-words">
                      You may be asked to enter payment details, but you will
                      have one month to cancel, and you can cancel the
                      account as soon as it is activated.
                    </li>
                  </ul>
                </>
              ) : (
                <div className="flex items-start gap-3 min-w-0">
                  <Lock className="h-5 w-5 mt-0.5 shrink-0 text-cyan-300" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      Join to unlock your Lovable code
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      Builders in this event get a free{' '}
                      {PORTAL_TOOL_PERKS.lovable.plan} code for the week. Join{' '}
                      {eventDisplayName(event)} and your code appears right
                      here — no approval, no waiting.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )}

          {/* Join / You're in */}
          <Card className={TRON_CARD}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Users className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">
                  {joined
                    ? "You're in"
                    : event.is_closed
                      ? 'This event is closed'
                      : 'Join the Build Week'}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {participantCount !== null && (
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">
                    {animatedCount}
                  </span>{' '}
                  {participantCount === 1 ? 'builder' : 'builders'} already
                  in the arena
                </p>
              )}
              {joined ? (
                <>
                  <p className="flex items-start gap-2 text-sm text-muted-foreground break-words">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
                    You&apos;re on the roster for {eventDisplayName(event)}.
                    No approval. No waiting. You&apos;re live.
                  </p>
                  <div className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}>
                    <p className="text-sm font-medium">Next move: your team</p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      Teams &amp; Projects is open below — start a team in
                      one click, or join one that&apos;s hunting for
                      members. Every team gets its own project page.
                    </p>
                  </div>
                  {/* Step 3 + OAuth upgrade — my GitHub: one-click Connect
                      GitHub (Supabase Auth identity linking; the verified
                      handle lands on its own when GitHub sends the
                      browser back here), with the typed handle kept as an
                      unverified fallback below it. */}
                  <div className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 space-y-3`}>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <Github className="h-4 w-4 shrink-0 text-cyan-300" />
                      Your GitHub
                    </p>
                    {ghIdentity ? (
                      <>
                        <p className="text-sm text-muted-foreground break-words">
                          Your GitHub account is connected. Your verified
                          handle shows next to your name on team rosters and
                          project pages, linking to your profile.
                        </p>
                        {myHandle && (
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                            <GitHubHandleLink handle={myHandle} verified />
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                              <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
                              verified by GitHub
                            </span>
                          </p>
                        )}
                        <Button
                          onClick={handleDisconnectGitHub}
                          disabled={ghBusy}
                          variant="secondary"
                          className={`shrink-0 ${BW_GLASS_BUTTON}`}
                        >
                          {ghBusy ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Unlink className="mr-2 h-4 w-4" />
                          )}
                          Disconnect GitHub
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-muted-foreground break-words">
                          Plug in your GitHub — your verified handle rides
                          next to your name on team rosters and project
                          pages, linked straight to your profile.
                        </p>
                        <Button
                          onClick={handleConnectGitHub}
                          disabled={!ghChecked || ghBusy}
                          className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                        >
                          {ghBusy ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Github className="mr-2 h-4 w-4" />
                          )}
                          Connect GitHub
                        </Button>
                        <div className="space-y-2 border-t border-white/10 pt-3">
                          <p className="text-xs text-muted-foreground">
                            or type it instead — unverified
                          </p>
                          {myHandle && (
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <span className="text-muted-foreground">
                                Saved as
                              </span>
                              <GitHubHandleLink
                                handle={myHandle}
                                verified={myVerified}
                              />
                              {myVerified ? (
                                <span className="text-xs text-emerald-300">
                                  verified by GitHub
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  (unverified)
                                </span>
                              )}
                            </p>
                          )}
                          <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                            <Input
                              value={handleDraft}
                              onChange={(e) => setHandleDraft(e.target.value)}
                              placeholder="your-github-username"
                              maxLength={39}
                              className={`min-w-0 flex-1 ${BW_GLASS_INPUT}`}
                              aria-label="Your GitHub username"
                            />
                            <Button
                              onClick={handleSaveGitHub}
                              disabled={
                                savingHandle ||
                                handleDraft.trim().replace(/^@/, '') === (myHandle ?? '')
                              }
                              variant="secondary"
                              className={`shrink-0 ${BW_GLASS_BUTTON}`}
                            >
                              {savingHandle && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              )}
                              {myHandle ? 'Update' : 'Save GitHub'}
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="min-w-0">
                    <Button
                      onClick={handleLeaveEvent}
                      disabled={leaving}
                      variant={leaveArmed ? 'destructive' : 'ghost'}
                      className={
                        leaveArmed
                          ? 'shrink-0'
                          : 'text-muted-foreground hover:text-foreground'
                      }
                    >
                      {leaving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <LogOut className="mr-2 h-4 w-4" />
                      )}
                      {leaveArmed
                        ? 'Confirm — leave the event'
                        : 'Leave event'}
                    </Button>
                    <p className="mt-1 text-xs text-muted-foreground break-words">
                      Leaving also takes you off your team in this event —
                      and deletes the team if you are its last member.
                    </p>
                  </div>
                </>
              ) : event.is_closed ? (
                <>
                  <div>
                    <ClosedTag size="lg" />
                  </div>
                  <p className="text-sm text-muted-foreground break-words">
                    This event is closed.
                  </p>
                </>
              ) : user ? (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    One click and you&apos;re in. No application. No
                    approval. The portal runs itself.
                  </p>
                  <Button
                    onClick={handleJoin}
                    disabled={joining}
                    className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                  >
                    {joining ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Hammer className="mr-2 h-4 w-4" />
                    )}
                    Join the Build Week
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    Sign in with your member account and join in one click.
                  </p>
                  <Button
                    onClick={handleJoin}
                    className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                  >
                    Sign in to join
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Schedule — every row comes from the event record */}
          <Card className={TRON_CARD}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Run of show</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {schedule.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-start justify-between gap-3 min-w-0"
                  >
                    <span
                      className={`flex items-center gap-2 min-w-0 text-sm ${
                        row.done ? 'text-muted-foreground' : ''
                      }`}
                    >
                      {row.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 break-words">
                        {row.label}
                        {row.isNext && (
                          <Badge variant="secondary" className="ml-2">
                            Next
                          </Badge>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {formatEventDateTime(row.at, event.timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Live pulse — Step 9: this event's heartbeat (joins, teams,
              projects, scores, vote pulses), live from the activity RPC
              with realtime pokes + a 30-second poll. Vote rows are bare
              pulses — no names, no projects — secrecy holds. */}
          <LivePulse items={live.activity} />

          {/* Build Rooms — Step 4: the Networking Room (seeded on first need),
              team rooms and open build rooms, all live video on the
              platform's own LiveKit rooms, embedded in the portal. */}
          <RoomsSection
            event={event}
            user={user}
            joined={joined}
            ensureParticipant={ensureParticipant}
          />

          {/* 3D Model Vault — Step 5: the cut-down fleet (Genius +
              NASA space models) as a carousel, in 3D + AR. Catalog data
              only — open to every visitor. */}
          <ModelsSection />

          {/* Voting — Step 8 core, pulled forward (founder order
              2026-12-14: voting opens NOW). Replaces the old Leaderboard
              placeholder: while voting is open it is the ballot (counts
              stay dark — the database serves none); at the close it
              becomes the reveal, final standings with the winner
              marked. */}
          <VotingSection
            event={event}
            user={user}
            joined={joined}
            ensureParticipant={ensureParticipant}
            now={now}
          />

          {/* Winner's Prize — Members Club year + every partner perk,
              $19,495 total, itemized in the block itself. */}
          <PrizeSection />

          {/* Games Arcade — Step 6: the platform's own Artemis
              cabinets (Pac-Man, Moon Lander) plus Neon Snake, with
              this event's high-score board. */}
          <ArcadeSection
            event={event}
            user={user}
            joined={joined}
            ensureParticipant={ensureParticipant}
          />

          {/* Music — Step 7: Build Week Radio, the platform's own
              DJ-deck stations (SomaFM streams from useDJBroadcast);
              the Spotify playlist is a labeled drops-soon state, not
              an invented embed. */}
          <MusicSection />
        </div>
      </div>
    </div>
  );
};

export default BuildWeekEvent;

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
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
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import MatrixBackground from '@/components/MatrixBackground';
import TeamsSection from '@/components/build-week/TeamsSection';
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
 * Tron treatment, scoped to this portal: deep-navy backdrop (the platform's
 * Accelerated Fundraising gradient), neon teal/cyan card edges with a soft
 * glow, a tech grid in the hero, and the platform's own Matrix rain behind
 * the hero. Cards sit on a dimmed navy plate so text stays readable.
 */
const NAVY_BG =
  'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';
const TRON_CARD =
  'min-w-0 border-teal-300/25 bg-[#04101f]/85 backdrop-blur-md shadow-[0_0_28px_rgba(45,212,191,0.10)] transition-shadow duration-300 hover:shadow-[0_0_42px_rgba(45,212,191,0.22)]';
const TRON_GRID =
  'linear-gradient(rgba(45,212,191,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.05) 1px, transparent 1px)';

const PHASE_COPY: Record<string, { badge: string; headline: string }> = {
  before: { badge: 'Coming up', headline: 'Get ready — the build starts soon.' },
  building: { badge: 'Building now', headline: 'The week is on. Build, ship, share.' },
  voting: { badge: 'Demo & voting', headline: 'Demo Day is here — the community votes.' },
  finished: { badge: 'Finished', headline: 'This Build Week has wrapped up.' },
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
          className="min-w-0 rounded-xl border border-cyan-300/30 bg-[#020a18]/80 px-2 py-3 text-center shadow-[0_0_18px_rgba(34,211,238,0.15)]"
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

  // Step 3 — load my saved GitHub handle once I am on the roster.
  // Best-effort: if the Step 3 migration has not landed yet, the select
  // errors quietly and the editor below simply starts empty.
  useEffect(() => {
    if (!user || !event || !joined) return;
    let cancelled = false;
    (async () => {
      const { data } = await db
        .from('hackathon_participants')
        .select('github_username')
        .eq('event_id', event.id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!cancelled && data) {
        setMyHandle(data.github_username ?? null);
        setHandleDraft(data.github_username ?? '');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, event, joined]);

  /** Save (or clear) my GitHub handle. The handle is checked live against
   *  GitHub: a name GitHub says does not exist is refused; if GitHub is
   *  unreachable/rate-limited the handle saves unverified rather than
   *  blocking the builder. */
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
      const { error } = await db
        .from('hackathon_participants')
        .update({ github_username: handle || null })
        .eq('event_id', event.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setMyHandle(handle || null);
      toast({
        title: handle ? `GitHub linked: @${handle}` : 'GitHub handle removed',
        description: 'Your handle shows next to your name on team rosters and project pages.',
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
        <div className="relative z-10 w-full px-2 py-10 sm:px-3">
          <Link
            to="/build-week"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> All Build Week events
          </Link>
          <Card className={`mt-8 ${TRON_CARD}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Hammer className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Build Week</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground break-words">
                The Build Week portal is being set up right now. Check back in a
                little while — joining will take one click, no approval needed.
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
      {/* teal→cyan→indigo accent line, as on the Accelerated Fundraising hero */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-500" />
      {/* Edge to edge (founder order): full viewport width, a few px of
          gutter only; deep bottom padding so the floating Genius AI
          button never covers card content. */}
      <div className="relative z-10 w-full px-2 py-6 sm:px-3 sm:py-10">
        <Link
          to="/build-week"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> All Build Week events
        </Link>

        {/* Hero + countdown — Matrix rain + tech grid behind, text on top */}
        <div className="relative mt-6 min-w-0 overflow-hidden rounded-3xl border border-teal-300/20 px-4 py-6 sm:px-8 sm:py-10">
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: TRON_GRID, backgroundSize: '50px 50px' }}
          />
          <MatrixBackground />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#04101f]/85" />
          <div className="relative z-10 min-w-0">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.35em] text-teal-300">
            Hackathon Portal
          </p>
          <Badge
            variant="secondary"
            className="mb-3 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
          >
            {(state.phase === 'building' || state.phase === 'voting') && (
              <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-300" />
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
            <p className="mt-4 max-w-2xl text-muted-foreground break-words">
              {event.description}
            </p>
          )}
          <p className="mt-6 text-lg font-medium">{phaseCopy.headline}</p>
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

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Lovable — participants-only tool perk; the code is per-event
              data (event.lovable_code). No code on the record = no card. */}
          {event.lovable_code && (
          <Card className={`${TRON_CARD} md:col-span-2`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-5 w-5 shrink-0 text-cyan-300" />
                <span className="min-w-0 break-words">
                  Lovable — your build tool
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {joined ? (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    Your event perk: free{' '}
                    <span className="font-medium text-foreground">
                      {PORTAL_TOOL_PERKS.lovable.plan}
                    </span>
                    . Redeem it before the event ends —{' '}
                    {formatEventDate(event.voting_closes_at, event.timezone)} —
                    and please keep the code inside the event; it is for
                    participants only.
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                    <code className="min-w-0 flex-1 rounded-lg border border-cyan-300/40 bg-[#020a18]/80 px-4 py-3 text-center font-mono text-lg sm:text-xl font-bold tracking-[0.2em] text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.15)] break-all">
                      {event.lovable_code}
                    </code>
                    <Button
                      onClick={handleCopyCode}
                      className="shrink-0 shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                    >
                      <Copy className="mr-2 h-4 w-4" /> Copy code
                    </Button>
                  </div>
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
                      .
                    </li>
                    <li className="break-words">
                      New account: tap <strong>“Get started”</strong> and create
                      your account. Existing account: go to{' '}
                      <strong>Settings → Plans &amp; Credits</strong>.
                    </li>
                    <li className="break-words">
                      Select <strong>Pro Plan 1 (100 credits)</strong>, the
                      monthly plan.
                    </li>
                    <li className="break-words">
                      At checkout, enter the discount code above.
                    </li>
                  </ol>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                    <li className="break-words">
                      Valid only for purchases billed in USD — check your
                      checkout currency before redeeming; if it does not
                      match, contact community@lovable.dev.
                    </li>
                    <li className="break-words">
                      Already on a paid Lovable plan? You need a new workspace
                      to redeem this code.
                    </li>
                    <li className="break-words">
                      Lovable may ask for payment details at checkout. You
                      have one month to cancel — and you can cancel right
                      after activation.
                    </li>
                    <li className="break-words">
                      Do not share this code outside the event.
                    </li>
                  </ul>
                </>
              ) : (
                <div className="flex items-start gap-3 min-w-0">
                  <Lock className="h-5 w-5 mt-0.5 shrink-0 text-cyan-300" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      Join the event to unlock your Lovable code
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      Participants get a free {PORTAL_TOOL_PERKS.lovable.plan}{' '}
                      code for the week. Join {eventDisplayName(event)} and
                      your code appears right here — no approval, no waiting.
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
                  {joined ? "You're in" : 'Join the Build Week'}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {participantCount !== null && (
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">
                    {animatedCount}
                  </span>{' '}
                  {participantCount === 1 ? 'builder' : 'builders'} in so far
                </p>
              )}
              {joined ? (
                <>
                  <p className="flex items-start gap-2 text-sm text-muted-foreground break-words">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
                    You joined {eventDisplayName(event)}. No approval, no waiting — you are
                    on the roster.
                  </p>
                  <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] p-4">
                    <p className="text-sm font-medium">Next step: your team</p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      Teams &amp; Projects is open below — start a team in one
                      click or join one that is looking for members. Every
                      team gets its own project page.
                    </p>
                  </div>
                  {/* Step 3 — my GitHub handle: self-declared, checked live
                      against GitHub, shown on rosters and project pages. */}
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <Github className="h-4 w-4 shrink-0 text-cyan-300" />
                      Your GitHub
                    </p>
                    <p className="text-sm text-muted-foreground break-words">
                      Add your GitHub username and it shows next to your name
                      on team rosters and project pages, linking to your
                      profile.
                    </p>
                    {myHandle && (
                      <p className="text-sm">
                        <span className="text-muted-foreground">Linked as </span>
                        <GitHubHandleLink handle={myHandle} />
                      </p>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                      <Input
                        value={handleDraft}
                        onChange={(e) => setHandleDraft(e.target.value)}
                        placeholder="your-github-username"
                        maxLength={39}
                        className="min-w-0 flex-1"
                        aria-label="Your GitHub username"
                      />
                      <Button
                        onClick={handleSaveGitHub}
                        disabled={
                          savingHandle ||
                          handleDraft.trim().replace(/^@/, '') === (myHandle ?? '')
                        }
                        variant="secondary"
                        className="shrink-0"
                      >
                        {savingHandle && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {myHandle ? 'Update' : 'Save GitHub'}
                      </Button>
                    </div>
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
              ) : user ? (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    One click and you are in. No application, no approval —
                    the portal runs itself.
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
                <span className="min-w-0 break-words">The week</span>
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

          {/* Build Rooms — Step 4 placeholder, honest empty state */}
          <Card className={TRON_CARD}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Video className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Build Rooms</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground break-words">
                Live video rooms arrive in Step 4 — one room per team, plus
                the Demo Day stage. Rooms open on their own from the schedule;
                nobody has to set yours up.
              </p>
            </CardContent>
          </Card>

          {/* Leaderboard — Step 7 placeholder, honest empty state */}
          <Card className={TRON_CARD}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Trophy className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Leaderboard</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground break-words">
                The leaderboard arrives with voting in Step 7. Results stay
                hidden until the winners are revealed on{' '}
                {formatEventDate(event.voting_closes_at, event.timezone)}.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Step 2 — Teams & Projects: create/join teams, invite links,
            project pages. Fully self-serve; locks at submissions close. */}
        <TeamsSection
          event={event}
          user={user}
          joined={joined}
          ensureParticipant={ensureParticipant}
          now={now}
        />
      </div>
    </div>
  );
};

export default BuildWeekEvent;

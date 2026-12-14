import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  Trophy,
  Vote as VoteIcon,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_DASHED,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import {
  formatEventDate,
  formatEventDateTime,
  getVotingState,
  type HackathonEvent,
  type HackathonPublicProject,
  type HackathonVoteResult,
} from '@/lib/buildWeek';

// The voting tables/RPCs come from migration 20261214060000 and are not
// in the generated types yet, so data calls go through an untyped handle
// (same pattern as the other portal sections). If the migration has not
// been applied, the calls fail and this section renders an honest
// "being set up" state instead of crashing.
const db = supabase as any;

interface VotingSectionProps {
  event: HackathonEvent;
  user: User | null;
  /** Whether the signed-in user is on this event's roster. */
  joined: boolean;
  /** The lobby's own one-click join (also the sign-in route). */
  ensureParticipant: () => Promise<boolean>;
  /** The lobby's ticking clock — keeps the voting window live. */
  now: Date;
}

/**
 * The lobby's Voting section (Step 8 core, pulled forward — founder
 * order 2026-12-14: voting opens NOW, during the build week). The
 * ballot is the event's public projects list; joined participants vote
 * and unvote freely while the window is open. Secrecy is enforced by
 * the database — own-votes-only reads, and the results RPC returns
 * nothing until voting_closes_at — so while voting is open this UI
 * shows NO counts and NO standings anywhere. At the close, the same
 * section becomes the reveal: final standings, winner marked.
 */
export default function VotingSection({
  event,
  user,
  joined,
  ensureParticipant,
  now,
}: VotingSectionProps) {
  const { toast } = useToast();
  const votingState = getVotingState(event, now);

  const [projects, setProjects] = useState<HackathonPublicProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [busyProject, setBusyProject] = useState<string | null>(null);
  const [results, setResults] = useState<Map<string, number> | null>(null);

  const fetchProjects = useCallback(async () => {
    const { data, error } = await db.rpc('hackathon_public_projects', {
      p_event_id: event.id,
    });
    if (error) {
      setUnavailable(true);
      setLoading(false);
      return;
    }
    setProjects((data ?? []) as HackathonPublicProject[]);
    setLoading(false);
  }, [event.id]);

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  // My participant row + my own votes (RLS serves nobody else's). Runs
  // when I join — including right after the join button below lands.
  const fetchMine = useCallback(async () => {
    if (!user) {
      setMyParticipantId(null);
      setMyVotes(new Set());
      return;
    }
    const { data: mine } = await db
      .from('hackathon_participants')
      .select('id')
      .eq('event_id', event.id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!mine) {
      setMyParticipantId(null);
      setMyVotes(new Set());
      return;
    }
    setMyParticipantId(mine.id);
    const { data: votes } = await db
      .from('hackathon_votes')
      .select('project_id')
      .eq('participant_id', mine.id);
    if (votes) {
      setMyVotes(new Set(votes.map((v: any) => v.project_id)));
    }
  }, [user, event.id]);

  useEffect(() => {
    void fetchMine();
  }, [fetchMine, joined]);

  // The reveal data — only fetched once the window has closed (the RPC
  // itself returns nothing before then; asking earlier is pointless).
  useEffect(() => {
    if (votingState !== 'closed') return;
    let cancelled = false;
    (async () => {
      const { data, error } = await db.rpc('hackathon_vote_results', {
        p_event_id: event.id,
      });
      if (cancelled || error || !data) return;
      const map = new Map<string, number>();
      (data as HackathonVoteResult[]).forEach((r) =>
        map.set(r.project_id, r.votes),
      );
      setResults(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [votingState, event.id]);

  const handleVote = async (project: HackathonPublicProject) => {
    if (!myParticipantId) return;
    setBusyProject(project.project_id);
    // Optimistic — the checkmark lands with the tap; a refused write
    // rolls it back with the reason on a toast.
    setMyVotes((prev) => new Set(prev).add(project.project_id));
    try {
      const { error } = await db.from('hackathon_votes').insert({
        event_id: event.id,
        project_id: project.project_id,
        participant_id: myParticipantId,
      });
      // 23505 = I already voted for this project (second tab) — success.
      if (error && error.code !== '23505') throw error;
      toast({
        title: 'Vote locked in',
        description: `You backed ${project.project_title || project.team_name}. Results stay dark until voting closes.`,
      });
    } catch (err: any) {
      setMyVotes((prev) => {
        const next = new Set(prev);
        next.delete(project.project_id);
        return next;
      });
      toast({
        title: 'Could not cast that vote',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setBusyProject(null);
    }
  };

  const handleUnvote = async (project: HackathonPublicProject) => {
    if (!myParticipantId) return;
    setBusyProject(project.project_id);
    setMyVotes((prev) => {
      const next = new Set(prev);
      next.delete(project.project_id);
      return next;
    });
    try {
      const { error } = await db
        .from('hackathon_votes')
        .delete()
        .eq('participant_id', myParticipantId)
        .eq('project_id', project.project_id);
      if (error) throw error;
      toast({
        title: 'Vote removed',
        description: 'You can back a different project — or this one again — while voting is open.',
      });
    } catch (err: any) {
      setMyVotes((prev) => new Set(prev).add(project.project_id));
      toast({
        title: 'Could not remove that vote',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setBusyProject(null);
    }
  };

  const handleJoinToVote = async () => {
    const ok = await ensureParticipant();
    if (ok) void fetchMine();
  };

  // Closed-state standings: most votes first, ties keep ballot order;
  // projects nobody backed sit at zero. The winner line is every
  // project sharing the top count (when that count is above zero).
  const standings =
    votingState === 'closed' && results
      ? [...projects].sort(
          (a, b) =>
            (results.get(b.project_id) ?? 0) - (results.get(a.project_id) ?? 0),
        )
      : projects;
  const topVotes =
    votingState === 'closed' && results && projects.length > 0
      ? Math.max(0, ...projects.map((p) => results.get(p.project_id) ?? 0))
      : 0;

  return (
    <Card className={BW_GLASS_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <VoteIcon className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Voting</span>
          {votingState === 'open' && (
            <Badge
              variant="secondary"
              className="ml-auto shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
            >
              <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-[2px] bg-teal-300 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-[2px] bg-teal-300" />
              </span>
              Open now
            </Badge>
          )}
          {votingState === 'closed' && (
            <Badge
              variant="secondary"
              className="ml-auto shrink-0 border border-amber-300/30 bg-amber-400/10 text-amber-200"
            >
              Final results
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {votingState === 'before' && (
          <p className="text-sm text-muted-foreground break-words">
            Voting opens{' '}
            {formatEventDateTime(event.voting_opens_at, event.timezone)}.
            The ballot is below — read the pitches and pick your fighter.
          </p>
        )}
        {votingState === 'open' && (
          <p className="text-sm text-muted-foreground break-words">
            Voting is open. Results stay dark until voting closes —
            winners revealed{' '}
            {formatEventDate(event.voting_closes_at, event.timezone)}. No
            counts, no standings, no spoilers — just your vote.
          </p>
        )}
        {votingState === 'closed' && (
          <p className="text-sm text-muted-foreground break-words">
            {results
              ? 'Voting is closed. Final standings — this is the reveal.'
              : 'Voting is closed — the final counts are being tallied. Refresh in a moment and the standings land here.'}
          </p>
        )}

        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-300" />
          </div>
        ) : unavailable ? (
          <div
            className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}
          >
            <p className="text-sm text-muted-foreground break-words">
              The ballot is still being wired up. Check back in a little
              while — when it opens, voting takes one tap.
            </p>
          </div>
        ) : projects.length === 0 ? (
          <div
            className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}
          >
            <p className="text-sm text-muted-foreground break-words">
              No projects on the board yet. The second a team posts its
              project, it lands on this ballot — votable on sight.
            </p>
          </div>
        ) : (
          <>
            {votingState === 'open' && !joined && (
              <div
                className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 space-y-2`}
              >
                <p className="flex items-start gap-2 text-sm break-words">
                  <Lock className="h-4 w-4 mt-0.5 shrink-0 text-cyan-300" />
                  <span>
                    {user
                      ? 'Join this event to vote — one click, and the ballot below is yours.'
                      : 'Sign in and join this event to vote — the ballot below is read-only until you are on the roster.'}
                  </span>
                </p>
                <Button
                  onClick={handleJoinToVote}
                  className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                >
                  {user ? 'Join to vote' : 'Sign in to vote'}
                </Button>
              </div>
            )}
            <ul className="space-y-2">
              {standings.map((project) => {
                const mine = myVotes.has(project.project_id);
                const votes =
                  votingState === 'closed' && results
                    ? results.get(project.project_id) ?? 0
                    : null;
                const isWinner =
                  votingState === 'closed' && topVotes > 0 && votes === topVotes;
                return (
                  <li
                    key={project.project_id}
                    className={`rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2`}
                  >
                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-teal-300 break-words">
                          {project.team_name}
                        </p>
                        <p className="mt-0.5 text-sm font-medium break-words">
                          {project.project_title || 'Project still under wraps'}
                        </p>
                        {project.project_pitch && (
                          <p className="mt-0.5 text-sm text-muted-foreground break-words">
                            {project.project_pitch}
                          </p>
                        )}
                        {isWinner && (
                          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                            <Trophy className="h-4 w-4 shrink-0" />
                            Winner
                          </p>
                        )}
                      </div>
                      <div className="shrink-0">
                        {votingState === 'closed' ? (
                          votes !== null ? (
                            <span className="font-mono text-lg font-bold tabular-nums text-cyan-200">
                              {votes}
                              <span className="ml-1 text-xs font-normal text-muted-foreground">
                                {votes === 1 ? 'vote' : 'votes'}
                              </span>
                            </span>
                          ) : null
                        ) : votingState === 'open' && joined ? (
                          mine ? (
                            <Button
                              onClick={() => handleUnvote(project)}
                              disabled={busyProject === project.project_id}
                              variant="secondary"
                              className={BW_GLASS_BUTTON}
                            >
                              {busyProject === project.project_id ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-300" />
                              )}
                              Your vote — unvote
                            </Button>
                          ) : (
                            <Button
                              onClick={() => handleVote(project)}
                              disabled={
                                busyProject === project.project_id ||
                                !myParticipantId
                              }
                              className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                            >
                              {busyProject === project.project_id ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <VoteIcon className="mr-2 h-4 w-4" />
                              )}
                              Vote
                            </Button>
                          )
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {votingState === 'open' && joined && (
              <p className="text-xs text-muted-foreground break-words">
                Back as many projects as you like — one vote each. Change
                your mind any time while voting is open.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

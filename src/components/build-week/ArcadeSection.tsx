import { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Loader2, Trophy } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import SpacePacmanGame from '@/components/SpacePacmanGame';
import LunarLanderGame from '@/components/LunarLanderGame';
import SnakeGame from '@/components/build-week/SnakeGame';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_DASHED,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import {
  ARCADE_GAMES,
  type ArcadeGameId,
  type HackathonEvent,
  type HackathonScore,
} from '@/lib/buildWeek';

// The scores table comes from migration 20261214070000 and is not in the
// generated types yet — untyped handle, same as the other sections. If
// the migration has not landed, the cabinets still play; only the board
// reports itself as being wired up.
const db = supabase as any;

interface ArcadeSectionProps {
  event: HackathonEvent;
  user: User | null;
  /** Whether the signed-in user is on this event's roster. */
  joined: boolean;
  /** The lobby's own one-click join (also the sign-in route). */
  ensureParticipant: () => Promise<boolean>;
}

/**
 * The lobby's Games Arcade (Step 6). Two cabinets are the platform's
 * own Artemis games — Space Pac-Man and Lunar Lander, reused as-is via
 * their optional onGameOver score report; Neon Snake is new, written to
 * match. Finished runs post to this event's scoreboard automatically —
 * but only for joined participants (the database enforces it too: a
 * score can only be posted under your own participant row of THIS
 * event). Everyone else plays for fun, and the board is roster-read.
 */
export default function ArcadeSection({
  event,
  user,
  joined,
  ensureParticipant,
}: ArcadeSectionProps) {
  const { toast } = useToast();
  const [activeGame, setActiveGame] = useState<ArcadeGameId>('pacman');
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);
  const [board, setBoard] = useState<HackathonScore[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardUnavailable, setBoardUnavailable] = useState(false);
  const [lastRun, setLastRun] = useState<string | null>(null);

  const fetchBoard = useCallback(async () => {
    const { data, error } = await db
      .from('hackathon_scores')
      .select('*')
      .eq('event_id', event.id)
      .order('score', { ascending: false })
      .limit(100);
    if (error) {
      setBoardUnavailable(true);
      setBoardLoading(false);
      return;
    }
    const rows = (data ?? []) as HackathonScore[];
    setBoard(rows);
    setBoardLoading(false);
    // Names: participant row → user → profile, the same client-side
    // join the rosters use (all roster-readable facts).
    const participantIds = [...new Set(rows.map((r) => r.participant_id))];
    if (participantIds.length === 0) return;
    const { data: parts } = await db
      .from('hackathon_participants')
      .select('id, user_id')
      .in('id', participantIds);
    if (!parts) return;
    const userByParticipant = new Map<string, string>(
      parts.map(
        (p: any) => [String(p.id), String(p.user_id)] as [string, string],
      ),
    );
    const userIds: string[] = Array.from(
      new Set<string>(parts.map((p: any) => String(p.user_id))),
    );
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', userIds);
    const nameByUser = new Map<string, string>(
      (profiles ?? []).map(
        (p: any) =>
          [String(p.user_id), String(p.full_name ?? '')] as [string, string],
      ),
    );
    const map = new Map<string, string>();
    userByParticipant.forEach((userId, participantId) => {
      map.set(participantId, nameByUser.get(userId) || 'Builder');
    });
    setNames(map);
  }, [event.id]);

  useEffect(() => {
    void fetchBoard();
  }, [fetchBoard]);

  // My participant row — the name my scores post under.
  useEffect(() => {
    if (!user || !joined) {
      setMyParticipantId(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data: mine } = await db
        .from('hackathon_participants')
        .select('id')
        .eq('event_id', event.id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!cancelled && mine) setMyParticipantId(mine.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, joined, event.id]);

  const handleGameOver = (game: ArcadeGameId) => async (score: number) => {
    if (score <= 0) return;
    const gameName = ARCADE_GAMES.find((g) => g.id === game)?.name ?? game;
    if (!joined || !myParticipantId) {
      setLastRun(
        `Run over — ${score} on ${gameName}. That score lives only if you're on the roster: join the event and run it again to post it.`,
      );
      return;
    }
    const { error } = await db.from('hackathon_scores').insert({
      event_id: event.id,
      participant_id: myParticipantId,
      game,
      score,
    });
    if (error) {
      setLastRun(
        `Run over — ${score} on ${gameName}. The scoreboard wouldn't take it just now; the run still counts in our hearts.`,
      );
      return;
    }
    setLastRun(`Posted — ${score} on ${gameName} is on this city's board.`);
    toast({
      title: 'Score posted',
      description: `${score} on ${gameName} — check the board below.`,
    });
    void fetchBoard();
  };

  const top10 = board.filter((r) => r.game === activeGame).slice(0, 10);
  const activeName = ARCADE_GAMES.find((g) => g.id === activeGame)?.name;

  return (
    <Card className={BW_GLASS_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Gamepad2 className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Games Arcade</span>
          <Badge
            variant="secondary"
            className="ml-auto shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
          >
            High scores live
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground break-words">
          Blow off steam between builds. Three cabinets, one board per
          game — finish a run on the roster and your score posts itself.
        </p>

        {/* Cabinet tabs — square, like everything in this portal */}
        <div className="flex gap-2">
          {ARCADE_GAMES.map((g) => (
            <Button
              key={g.id}
              onClick={() => setActiveGame(g.id)}
              variant={g.id === activeGame ? 'default' : 'secondary'}
              className={
                g.id === activeGame
                  ? 'flex-1 shadow-[0_0_24px_rgba(45,212,191,0.35)]'
                  : `flex-1 ${BW_GLASS_BUTTON}`
              }
            >
              {g.name}
            </Button>
          ))}
        </div>

        {/* The cabinet — canvas scales down on narrow phones */}
        <div className="flex justify-center [&_canvas]:max-w-full [&_canvas]:h-auto">
          {activeGame === 'pacman' && (
            <SpacePacmanGame onGameOver={handleGameOver('pacman')} />
          )}
          {activeGame === 'snake' && (
            <SnakeGame onGameOver={handleGameOver('snake')} />
          )}
          {activeGame === 'lander' && (
            <LunarLanderGame onGameOver={handleGameOver('lander')} />
          )}
        </div>

        {lastRun && (
          <p className="text-sm text-cyan-200 break-words">{lastRun}</p>
        )}
        {!joined ? (
          <div
            className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 space-y-2`}
          >
            <p className="text-sm break-words">
              You&apos;re playing for fun. Join the event and every run
              posts to this city&apos;s board under your name.
            </p>
            <Button
              onClick={() => void ensureParticipant()}
              className="w-full sm:w-auto shadow-[0_0_24px_rgba(45,212,191,0.35)]"
            >
              {user ? 'Join to post scores' : 'Sign in to post scores'}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground break-words">
            You&apos;re on the roster — scores post automatically when a
            run ends. Crash-landings and zero runs don&apos;t count.
          </p>
        )}

        {/* The board — top 10 for the cabinet on screen */}
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
            Top 10 — {activeName}
          </p>
          {boardLoading ? (
            <div className="flex justify-center py-3">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
            </div>
          ) : boardUnavailable ? (
            <div
              className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}
            >
              <p className="text-sm text-muted-foreground break-words">
                The scoreboard is still being wired up — the cabinets
                play fine, scores just can&apos;t post yet.
              </p>
            </div>
          ) : top10.length === 0 ? (
            <div
              className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}
            >
              <p className="text-sm text-muted-foreground break-words">
                No scores on this board yet. First name up here is yours
                for the taking.
              </p>
            </div>
          ) : (
            <ol className="space-y-1">
              {top10.map((row, i) => (
                <li
                  key={row.id}
                  className={`flex items-center justify-between gap-3 rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-1.5`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-sm">
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 break-words">
                      {names.get(row.participant_id) ?? 'Builder'}
                      {row.participant_id === myParticipantId && (
                        <span className="ml-2 text-xs font-medium text-emerald-300">
                          (you)
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono font-bold tabular-nums text-cyan-200">
                    {row.score}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

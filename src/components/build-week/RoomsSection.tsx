import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Loader2,
  Plus,
  Presentation,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  formatEventDateTime,
  type HackathonEvent,
  type HackathonRoom,
  type HackathonTeam,
} from '@/lib/buildWeek';
import {
  BW_GLASS_CARD,
  BW_GLASS_INPUT,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';

// The hackathon tables are not in the generated types yet, so data calls go
// through an untyped handle (same pattern as the other portal sections). If
// the Step 4 migration has not been applied, calls fail and this section
// renders an honest "being set up" state instead of crashing.
const db = supabase as any;

/**
 * Glass styling — the founder's Liquid Glass language (glassmorphic of
 * everything, 2026-12-14) comes from the ONE shared recipe in
 * components/build-week/glass.ts (BW_GLASS_CARD / BW_GLASS_PANEL /
 * BW_GLASS_INPUT, imported above). The shared panel constant carries no
 * radius/border-width of its own, so panel call sites below add
 * `rounded-[2px] border`, matching the rest of the portal.
 */

/**
 * The LiveKit room name for a portal room row. The video itself runs on
 * the platform's own LiveKit stack — LiveVideoRoom mints its token from
 * the livekit-token edge function for whatever room name it is given —
 * so the name is derived from the row's ids: stable, unique per room,
 * and never typed by hand. (Names must fit the token function's charset
 * and 64-char limit; these top out at 45.)
 */
export function livekitRoomName(room: HackathonRoom): string {
  if (room.kind === 'stage') return `bw-stage-${room.event_id}`;
  if (room.kind === 'team' && room.team_id) return `bw-team-${room.team_id}`;
  return `bw-open-${room.id}`;
}

/**
 * The embedded room view: the platform's own /live-video page (the full
 * LiveVideoRoom experience — stage layout, chat, screen share) framed
 * inside the portal, exactly the way the Artemis watch party embeds it.
 * The &portal=1 flag tells that page to open in its big-stage portal
 * layout (side panels start hidden, filmstrip overlaid at the bottom)
 * so the video itself is as large as the screen allows — the shared
 * page's default layout is untouched for every other use.
 * Closing the view unmounts the iframe, which disconnects the call.
 */
export function RoomViewer({
  room,
  title,
  onClose,
}: {
  room: HackathonRoom;
  title: string;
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
        <Video className="h-5 w-5 shrink-0 text-teal-300" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium sm:text-base">
          {title}
        </p>
        <Badge
          variant="secondary"
          className="hidden shrink-0 border border-teal-300/30 bg-teal-400/10 text-teal-200 sm:inline-flex"
        >
          Live room
        </Badge>
        <Button
          onClick={onClose}
          variant="secondary"
          className="shrink-0 border border-white/25 bg-white/[0.06] backdrop-blur-md"
        >
          <X className="mr-2 h-4 w-4" /> Leave room
        </Button>
      </div>
      <iframe
        title={title}
        src={`/live-video?room=${encodeURIComponent(livekitRoomName(room))}&portal=1`}
        allow="camera; microphone; display-capture; fullscreen; autoplay; encrypted-media"
        allowFullScreen
        className="min-h-0 w-full flex-1 border-0"
      />
    </div>
  );
}

async function fetchRoom(
  eventId: string,
  kind: HackathonRoom['kind'],
  teamId?: string,
): Promise<HackathonRoom | null> {
  let q = db
    .from('hackathon_rooms')
    .select('*')
    .eq('event_id', eventId)
    .eq('kind', kind);
  if (teamId) q = q.eq('team_id', teamId);
  const { data } = await q.maybeSingle();
  return (data as HackathonRoom) ?? null;
}

/**
 * Find-or-create a room row. The unique indexes (one stage per event,
 * one room per team) make this idempotent: if a racing insert loses,
 * the winner's row is re-read and returned.
 */
async function ensureRoom(
  insert: Record<string, unknown>,
  eventId: string,
  kind: HackathonRoom['kind'],
  teamId?: string,
): Promise<HackathonRoom | null> {
  const existing = await fetchRoom(eventId, kind, teamId);
  if (existing) return existing;
  const { data, error } = await db
    .from('hackathon_rooms')
    .insert(insert)
    .select()
    .single();
  if (!error && data) return data as HackathonRoom;
  // Unique violation (a teammate opened it first) or a transient miss:
  // the row is the address, so just read whoever won.
  return fetchRoom(eventId, kind, teamId);
}

/** The event's Networking Room — seeded by the first participant who needs it. */
export function ensureStageRoom(
  event: HackathonEvent,
  userId: string,
): Promise<HackathonRoom | null> {
  return ensureRoom(
    {
      event_id: event.id,
      kind: 'stage',
      name: 'Networking Room',
      created_by: userId,
    },
    event.id,
    'stage',
  );
}

/** A team's room — opened by any member; reopening reuses the row. */
export function ensureTeamRoom(
  event: HackathonEvent,
  team: HackathonTeam,
  userId: string,
): Promise<HackathonRoom | null> {
  return ensureRoom(
    {
      event_id: event.id,
      team_id: team.id,
      kind: 'team',
      name: `${team.name} — team room`,
      created_by: userId,
    },
    event.id,
    'team',
    team.id,
  );
}

/**
 * The "team room" control used by the My Team panel and the project
 * page: members open the room the first time (it then exists for the
 * whole event), everyone on the event can join it, and a viewer who is
 * not on the team sees an honest not-open-yet state.
 */
export function TeamRoomButton({
  event,
  team,
  user,
  isMember,
}: {
  event: HackathonEvent;
  team: HackathonTeam;
  user: User | null;
  isMember: boolean;
}) {
  const { toast } = useToast();
  const [room, setRoom] = useState<HackathonRoom | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) {
        setLoaded(true);
        return;
      }
      const found = await fetchRoom(event.id, 'team', team.id);
      if (!cancelled) {
        setRoom(found);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [event.id, team.id, user]);

  if (!user || !loaded) return null;

  const handleOpen = async () => {
    setBusy(true);
    try {
      const found = await ensureTeamRoom(event, team, user.id);
      if (!found) {
        toast({
          title: 'Could not open the team room',
          description: 'Try again in a moment.',
          variant: 'destructive',
        });
        return;
      }
      setRoom(found);
      setViewing(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {room ? (
        <Button
          onClick={() => setViewing(true)}
          className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
        >
          <Video className="mr-2 h-4 w-4" /> Join team room
        </Button>
      ) : isMember ? (
        <Button
          onClick={handleOpen}
          disabled={busy}
          className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
        >
          {busy ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Video className="mr-2 h-4 w-4" />
          )}
          Open team room
        </Button>
      ) : (
        <Button variant="outline" disabled className="border-white/20">
          <Video className="mr-2 h-4 w-4" /> Team room not open yet
        </Button>
      )}
      {viewing && room && (
        <RoomViewer
          room={room}
          title={`${team.name} — team room`}
          onClose={() => setViewing(false)}
        />
      )}
    </>
  );
}

interface RoomsSectionProps {
  event: HackathonEvent;
  user: User | null;
  /** Whether the signed-in user is on this event's roster. */
  joined: boolean;
  /** The lobby's own one-click join (also used before entering a room). */
  ensureParticipant: () => Promise<boolean>;
}

/**
 * The lobby's Build Rooms section: the Networking Room (seeded on first need),
 * every team's room, and open build rooms any participant can create —
 * all of them live video on the platform's own LiveKit rooms, embedded
 * in the portal. Self-serve throughout; nobody approves or sets up a
 * room for anyone else.
 */
export default function RoomsSection({
  event,
  user,
  joined,
  ensureParticipant,
}: RoomsSectionProps) {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<HackathonRoom[]>([]);
  const [creatorNames, setCreatorNames] = useState<Map<string, string>>(new Map());
  const [teamNames, setTeamNames] = useState<Map<string, string>>(new Map());
  const [myTeamIds, setMyTeamIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [viewing, setViewing] = useState<HackathonRoom | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [creating, setCreating] = useState(false);
  const [stageBusy, setStageBusy] = useState(false);
  const [armedCloseId, setArmedCloseId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const stageSeedTried = useRef(false);

  const loadRooms = useCallback(async () => {
    const { data, error } = await db
      .from('hackathon_rooms')
      .select('*')
      .eq('event_id', event.id)
      .order('created_at', { ascending: true });
    if (error) {
      // Migration not applied yet (or a real failure): honest state.
      setUnavailable(true);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as HackathonRoom[];
    setRooms(rows);
    setLoading(false);

    // Names are joined client-side, the portal's roster pattern.
    const creatorIds = [...new Set(rows.map((r) => r.created_by))];
    if (creatorIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', creatorIds);
      setCreatorNames(
        new Map(
          (profiles ?? []).map((p: any) => [p.user_id, p.full_name as string]),
        ),
      );
    }
    const teamIds = [
      ...new Set(rows.map((r) => r.team_id).filter(Boolean)),
    ] as string[];
    if (teamIds.length > 0) {
      const { data: teamRows } = await db
        .from('hackathon_teams')
        .select('id, name')
        .in('id', teamIds);
      setTeamNames(
        new Map(((teamRows ?? []) as any[]).map((t) => [t.id, t.name])),
      );
    }
  }, [event.id]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms, joined]);

  // Which of this event's teams am I on? (drives team-room close rights;
  // RLS enforces the same rule server-side.)
  useEffect(() => {
    if (!user) {
      setMyTeamIds(new Set());
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await db
        .from('hackathon_team_members')
        .select('team_id')
        .eq('user_id', user.id);
      if (!cancelled && data) {
        setMyTeamIds(new Set((data as any[]).map((r) => r.team_id)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const stage = rooms.find((r) => r.kind === 'stage') ?? null;
  const otherRooms = rooms.filter((r) => r.kind !== 'stage');

  // Seed the Networking Room on first need: the first joined participant to load
  // the lobby creates the row; the unique index keeps it to exactly one.
  useEffect(() => {
    if (!joined || !user || loading || unavailable || stage) return;
    if (stageSeedTried.current) return;
    stageSeedTried.current = true;
    (async () => {
      await ensureStageRoom(event, user.id);
      await loadRooms();
    })();
  }, [joined, user, loading, unavailable, stage, event, loadRooms]);

  /** Rooms are for the event's builders: entering one joins the event
   *  first (the lobby's own one-click flow) when needed. */
  const gateJoin = async (): Promise<boolean> => {
    if (!user) {
      navigate('/auth');
      return false;
    }
    if (!joined) {
      const ok = await ensureParticipant();
      if (!ok) {
        toast({
          title: 'Join the event first',
          description: 'One click above and every room opens.',
          variant: 'destructive',
        });
        return false;
      }
    }
    return true;
  };

  const handleJoinStage = async () => {
    if (!(await gateJoin())) return;
    if (stage) {
      setViewing(stage);
      return;
    }
    if (!user) return;
    setStageBusy(true);
    try {
      const seeded = await ensureStageRoom(event, user.id);
      if (!seeded) {
        toast({
          title: 'The Networking Room is not ready yet',
          description: 'Try again in a moment.',
          variant: 'destructive',
        });
        return;
      }
      setRooms((rs) => [...rs.filter((r) => r.kind !== 'stage'), seeded]);
      setViewing(seeded);
    } finally {
      setStageBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    const name = newRoomName.trim();
    if (!name || !user) return;
    if (!(await gateJoin())) return;
    setCreating(true);
    try {
      const { data, error } = await db
        .from('hackathon_rooms')
        .insert({
          event_id: event.id,
          kind: 'open',
          name,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) throw error;
      const room = data as HackathonRoom;
      setNewRoomName('');
      toast({
        title: 'Room open',
        description: `"${room.name}" is live — you are in it.`,
      });
      await loadRooms();
      setViewing(room);
    } catch (err: any) {
      toast({
        title: 'Could not open the room',
        description: err?.message || 'Try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setCreating(false);
    }
  };

  const canClose = (room: HackathonRoom): boolean =>
    !!user &&
    (room.created_by === user.id ||
      (room.team_id !== null && myTeamIds.has(room.team_id)));

  const handleCloseRoom = async (room: HackathonRoom) => {
    if (armedCloseId !== room.id) {
      setArmedCloseId(room.id);
      return;
    }
    setClosingId(room.id);
    try {
      const { error } = await db
        .from('hackathon_rooms')
        .delete()
        .eq('id', room.id);
      if (error) throw error;
      if (viewing?.id === room.id) setViewing(null);
      setArmedCloseId(null);
      toast({ title: 'Room closed', description: `"${room.name}" is closed.` });
      await loadRooms();
    } catch (err: any) {
      toast({
        title: 'Could not close the room',
        description: err?.message || 'Only its creator or team can close it.',
        variant: 'destructive',
      });
    } finally {
      setClosingId(null);
    }
  };

  const roomTitle = (room: HackathonRoom): string =>
    room.kind === 'team' && room.team_id
      ? `${teamNames.get(room.team_id) ?? 'Team'} — team room`
      : room.name;

  return (
    <div className="min-w-0 md:col-span-2">
      <Card className={BW_GLASS_CARD}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 min-w-0">
            <Video className="h-5 w-5 shrink-0 text-teal-300" />
            <span className="min-w-0 break-words">Video Build Rooms</span>
            {stage && (
              <Badge
                variant="secondary"
                className="shrink-0 border border-teal-300/30 bg-teal-400/10 text-teal-200"
              >
                Networking live
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {unavailable ? (
            <p className="text-sm text-muted-foreground break-words">
              Build rooms are being wired up right now — check back in a
              little while. Joining one takes one click.
            </p>
          ) : (
            <>
              {/* ------------------------------------------------ Networking Room */}
              <div className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 sm:p-5`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[2px] border border-cyan-300/40 bg-cyan-400/10 shadow-[0_0_18px_rgba(34,211,238,0.25)]">
                    <Presentation className="h-6 w-6 text-cyan-200" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">
                      Networking Room
                      <span className="ml-2 align-middle font-mono text-[10px] uppercase tracking-[0.25em] text-teal-300">
                        Kickoff · Checkpoints · Demo Day
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      One big room for the whole event. Kickoff, mid-week
                      checkpoint, Demo Day — all of it happens here. It
                      opens itself; nobody sets anything up.
                    </p>
                  </div>
                  <Button
                    onClick={handleJoinStage}
                    disabled={stageBusy}
                    className="shrink-0 shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                  >
                    {stageBusy ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Video className="mr-2 h-4 w-4" />
                    )}
                    {!user
                      ? 'Sign in to join'
                      : joined
                        ? 'Join the Networking Room'
                        : 'Join the event & enter'}
                  </Button>
                </div>
              </div>

              {/* ------------------------------------------- Room list */}
              {loading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
                </div>
              ) : !joined ? (
                <p className="text-sm text-muted-foreground break-words">
                  Team rooms and open rooms belong to this city&apos;s
                  builders. Join the event above and every door in this
                  city opens — one click each.
                </p>
              ) : otherRooms.length === 0 ? (
                <p className="text-sm text-muted-foreground break-words">
                  Dead air — no rooms open yet. Be the first to light one
                  up.
                </p>
              ) : (
                <ul className="space-y-3">
                  {otherRooms.map((room) => (
                    <li
                      key={room.id}
                      className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 min-w-0`}
                    >
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium min-w-0">
                            <span className="min-w-0 break-words">
                              {roomTitle(room)}
                            </span>
                            {room.kind === 'team' ? (
                              <Badge
                                variant="secondary"
                                className="shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
                              >
                                <Users className="mr-1 h-3 w-3" /> Team room
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="shrink-0">
                                Open room
                              </Badge>
                            )}
                          </p>
                          <p className="mt-0.5 text-sm text-muted-foreground break-words">
                            Opened by{' '}
                            {creatorNames.get(room.created_by) || 'a builder'}{' '}
                            ·{' '}
                            {formatEventDateTime(room.created_at, event.timezone)}
                          </p>
                        </div>
                        <span className="flex flex-wrap gap-2 shrink-0">
                          <Button
                            size="sm"
                            onClick={() => setViewing(room)}
                            className="shadow-[0_0_18px_rgba(45,212,191,0.3)]"
                          >
                            <Video className="mr-2 h-4 w-4" /> Join room
                          </Button>
                          {canClose(room) && (
                            <Button
                              size="sm"
                              variant={
                                armedCloseId === room.id
                                  ? 'destructive'
                                  : 'ghost'
                              }
                              disabled={closingId === room.id}
                              onClick={() => handleCloseRoom(room)}
                              className={
                                armedCloseId === room.id
                                  ? 'shrink-0'
                                  : 'shrink-0 text-muted-foreground hover:text-foreground'
                              }
                            >
                              {closingId === room.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : armedCloseId === room.id ? (
                                'Confirm close'
                              ) : (
                                <>
                                  <Trash2 className="mr-1 h-4 w-4" /> Close
                                </>
                              )}
                            </Button>
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* ----------------------------------------- Open a room */}
              {joined && user && (
                <div className="flex flex-col gap-2 min-w-0 sm:flex-row">
                  <Input
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleCreateRoom();
                    }}
                    placeholder="Name your build room — e.g. Design reviews"
                    maxLength={60}
                    className={`min-w-0 flex-1 ${BW_GLASS_INPUT}`}
                    aria-label="New build room name"
                  />
                  <Button
                    onClick={handleCreateRoom}
                    disabled={creating || !newRoomName.trim()}
                    variant="secondary"
                    className="shrink-0 border border-white/25 bg-white/[0.06] backdrop-blur-md"
                  >
                    {creating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    Open a build room
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {viewing && (
        <RoomViewer
          room={viewing}
          title={roomTitle(viewing)}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

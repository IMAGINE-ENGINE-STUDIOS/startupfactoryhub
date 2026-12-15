import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Box,
  CheckCircle2,
  Copy,
  ExternalLink,
  Github,
  Loader2,
  Lock,
  LogOut,
  Rocket,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useCountUp } from '@/lib/useCountUp';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  submissionsOpen,
  type HackathonBoardTeam,
  type HackathonEvent,
  type HackathonProject,
  type HackathonTeam,
  type RosterMember,
} from '@/lib/buildWeek';
import {
  fetchRepoMeta,
  parseGitHubRepo,
  type GitHubRepoMeta,
} from '@/lib/github';
import {
  GitHubHandleLink,
  RepoLastCommitLine,
} from '@/components/build-week/RepoActivity';
import {
  BW_GLASS_ALERT,
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_INPUT,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import { TeamRoomButton } from '@/components/build-week/RoomsSection';
import TeamChat from '@/components/build-week/TeamChat';

/** Warm the project-page chunk on intent so the click navigates
 *  instantly (the lobby also warms it on idle). */
const warmProjectPage = () => {
  void import('@/pages/BuildWeekProject').catch(() => {
    /* harmless — the click retries the load */
  });
};

// The hackathon tables are not in the generated types yet, so data calls go
// through an untyped handle (same pattern as the Step 1 pages). If the
// Step 2 migration has not been applied, calls fail and this section renders
// an honest "being set up" state instead of crashing.
const db = supabase as any;

// Liquid Glass surface (founder order 2026-12-14) — the one shared recipe
// in components/build-week/glass.ts, applied to every portal surface.
const TRON_CARD = BW_GLASS_CARD;

interface TeamsSectionProps {
  event: HackathonEvent;
  user: User | null;
  /** Whether the signed-in user is on this event's roster. */
  joined: boolean;
  /** Join the event (the lobby's own flow) — used by the invite path so a
   *  teammate link works in one flow: join event, then join team. */
  ensureParticipant: () => Promise<boolean>;
  now: Date;
}

function initials(name: string | null, userId: string): string {
  if (name) {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  }
  return userId.slice(0, 2).toUpperCase();
}

function MemberAvatar({ member, size = 'md' }: { member: RosterMember; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  return (
    <Avatar className={`${cls} shrink-0 border border-teal-300/30`}>
      {member.avatar_url && <AvatarImage src={member.avatar_url} alt="" />}
      <AvatarFallback className="bg-cyan-400/10 text-[10px] font-semibold text-cyan-200">
        {initials(member.full_name, member.user_id)}
      </AvatarFallback>
    </Avatar>
  );
}

/**
 * The PUBLIC teams board — rendered for logged-out visitors and for
 * signed-in members who have not joined the event yet. Data comes from
 * the hackathon_public_teams RPC (board-safe facts only). Join actions
 * prompt sign-in / event-join instead of hiding the board entirely —
 * the founder's live test (2026-12-14) found no Teams section at all
 * for a logged-out visitor, which is the defect this fixes.
 */
function PublicBoardCard({
  event,
  board,
  boardFailed,
  user,
  onJoinPrompt,
}: {
  event: HackathonEvent;
  board: HackathonBoardTeam[];
  boardFailed: boolean;
  user: User | null;
  onJoinPrompt: () => void;
}) {
  return (
    <Card className={`mt-2 ${TRON_CARD}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Search className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Find a team</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {boardFailed ? (
          <p className="text-sm text-muted-foreground break-words">
            The teams board could not load just now — refresh in a moment
            and it will be here.
          </p>
        ) : board.length === 0 ? (
          <p className="text-sm text-muted-foreground break-words">
            No teams yet in this event — the first team could be yours once
            you join.
          </p>
        ) : (
          <ul className="space-y-3">
            {board.map((team) => (
              <li
                key={team.team_id}
                className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 min-w-0`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{team.name}</p>
                    {team.project_title ? (
                      <p className="mt-0.5 text-sm text-cyan-200 break-words">
                        {team.project_title}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        Project not announced yet
                      </p>
                    )}
                    {team.project_pitch && (
                      <p className="mt-1 text-sm text-muted-foreground break-words">
                        {team.project_pitch}
                      </p>
                    )}
                  </div>
                  {team.looking_for_members ? (
                    <Badge
                      variant="secondary"
                      className="shrink-0 border border-teal-300/30 bg-teal-400/10 text-teal-200"
                    >
                      Looking for members
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="shrink-0">
                      Team full / closed
                    </Badge>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 min-w-0">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
                    <Users className="h-4 w-4 shrink-0" />
                    {team.member_count}{' '}
                    {team.member_count === 1 ? 'member' : 'members'}
                  </span>
                  <span className="flex flex-wrap gap-2 ml-auto">
                    <Button asChild size="sm" variant="outline" className={BW_GLASS_BUTTON}>
                      <Link
                        to={`/build-week/${event.slug}/teams/${team.team_id}`}
                        onMouseEnter={warmProjectPage}
                        onFocus={warmProjectPage}
                      >
                        View project
                      </Link>
                    </Button>
                    {team.looking_for_members && (
                      <Button
                        size="sm"
                        onClick={onJoinPrompt}
                        className="shadow-[0_0_18px_rgba(45,212,191,0.3)]"
                      >
                        <UserPlus className="mr-2 h-4 w-4" />
                        {user ? 'Join the event to team up' : 'Sign in to join'}
                      </Button>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted-foreground break-words">
          Rosters and project pages open up once you join the event — one
          click, no approval.
        </p>
      </CardContent>
    </Card>
  );
}

export default function TeamsSection({
  event,
  user,
  joined,
  ensureParticipant,
  now,
}: TeamsSectionProps) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const locked = !submissionsOpen(event, now);

  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  // Public board (RPC) — visible to EVERYONE, including logged-out
  // visitors; boardFailed drives the honest fallback, shown only on a
  // real query error.
  const [board, setBoard] = useState<HackathonBoardTeam[]>([]);
  const [boardFailed, setBoardFailed] = useState(false);
  const [teams, setTeams] = useState<HackathonTeam[]>([]);
  const [membersByTeam, setMembersByTeam] = useState<Record<string, RosterMember[]>>({});
  const [projectsByTeam, setProjectsByTeam] = useState<Record<string, HackathonProject>>({});
  const [teamTotal, setTeamTotal] = useState<number | null>(null);
  const [teamLooking, setTeamLooking] = useState<number | null>(null);
  const animatedTotal = useCountUp(teamTotal);
  const animatedLooking = useCountUp(teamLooking);

  // Create-team form
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamLooking, setNewTeamLooking] = useState(true);
  const [creating, setCreating] = useState(false);

  // Busy flags keyed by team id / member id for joins, leaves, removals
  const [busyKey, setBusyKey] = useState<string | null>(null);
  // Two-step remove confirm (in-app, per the platform's confirm pattern)
  const [armedRemoveId, setArmedRemoveId] = useState<string | null>(null);
  // Two-step delete-team confirm + busy flag (owner only)
  const [armedDelete, setArmedDelete] = useState(false);
  const [deletingTeam, setDeletingTeam] = useState(false);

  // My-team settings + project editor drafts
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);
  const [projectDraft, setProjectDraft] = useState({
    title: '',
    pitch: '',
    description: '',
    demo_url: '',
    repo_url: '',
    model_url: '',
  });
  const [savingProject, setSavingProject] = useState(false);
  // Step 3 — live GitHub confirmation for the SAVED repo link, shown under
  // the editor field (name / description / language read back from GitHub).
  const [repoMeta, setRepoMeta] = useState<GitHubRepoMeta | null>(null);
  const [repoMetaState, setRepoMetaState] = useState<
    'idle' | 'loading' | 'ok' | 'unseen' | 'unknown'
  >('idle');

  // Invite link (?invite=<code>) — read once from the URL.
  const inviteCode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('invite');
    } catch {
      return null;
    }
  }, []);
  const [inviteTeam, setInviteTeam] = useState<HackathonTeam | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  const myTeam = useMemo(
    () => teams.find((t) => membersByTeam[t.id]?.some((m) => m.user_id === user?.id)) ?? null,
    [teams, membersByTeam, user],
  );
  const myMembership = useMemo(
    () => (myTeam ? membersByTeam[myTeam.id]?.find((m) => m.user_id === user?.id) ?? null : null),
    [myTeam, membersByTeam, user],
  );
  const myProject = myTeam ? projectsByTeam[myTeam.id] ?? null : null;
  const iAmOwner = myMembership?.role === 'owner';

  const fetchCounts = useCallback(async () => {
    const { data, error } = await db.rpc('hackathon_team_counts', {
      p_event_id: event.id,
    });
    if (!error && Array.isArray(data) && data[0]) {
      setTeamTotal(data[0].total ?? 0);
      setTeamLooking(data[0].looking ?? 0);
    }
  }, [event.id]);

  /** The public board loads for everyone — logged-out visitors included.
   *  Rosters stay participant-only behind RLS; this RPC returns only
   *  board-safe facts (names, counts, project title/pitch). */
  const fetchBoard = useCallback(async () => {
    const { data, error } = await db.rpc('hackathon_public_teams', {
      p_event_id: event.id,
    });
    if (error) {
      setBoardFailed(true);
      return;
    }
    setBoardFailed(false);
    setBoard((data ?? []) as HackathonBoardTeam[]);
  }, [event.id]);

  const loadAll = useCallback(async () => {
    fetchCounts();
    fetchBoard();
    if (!user || !joined) {
      setTeams([]);
      setMembersByTeam({});
      setProjectsByTeam({});
      setLoading(false);
      return;
    }
    const { data: teamRows, error } = await db
      .from('hackathon_teams')
      .select('*')
      .eq('event_id', event.id)
      .order('created_at', { ascending: true });
    if (error) {
      // Step 2 migration not applied yet — degrade honestly.
      setUnavailable(true);
      setLoading(false);
      return;
    }
    const teamList = (teamRows ?? []) as HackathonTeam[];
    setTeams(teamList);

    if (teamList.length > 0) {
      const teamIds = teamList.map((t) => t.id);
      const [{ data: memberRows }, { data: projectRows }] = await Promise.all([
        db.from('hackathon_team_members').select('*').in('team_id', teamIds),
        db.from('hackathon_projects').select('*').in('team_id', teamIds),
      ]);
      const members = (memberRows ?? []) as RosterMember[];
      // Join profile names/avatars client-side (profiles are public facts).
      const userIds = [...new Set(members.map((m) => m.user_id))];
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, avatar_url')
          .in('user_id', userIds);
        const byId = new Map(
          (profiles ?? []).map((p: any) => [p.user_id, p]),
        );
        for (const m of members) {
          const p = byId.get(m.user_id);
          m.full_name = p?.full_name ?? null;
          m.avatar_url = p?.avatar_url ?? null;
          m.github_username = null;
          m.github_verified = false;
        }
        // Step 3 — GitHub handles live on the participant rows (readable
        // by fellow participants), with the OAuth verified flag joined
        // the same way. Best-effort like the project page: if the flag's
        // migration has not landed yet, retry without it so the handles
        // themselves still show.
        let { data: participantRows } = await db
          .from('hackathon_participants')
          .select('user_id, github_username, github_verified')
          .eq('event_id', event.id)
          .in('user_id', userIds);
        if (!participantRows) {
          const retry = await db
            .from('hackathon_participants')
            .select('user_id, github_username')
            .eq('event_id', event.id)
            .in('user_id', userIds);
          participantRows = retry.data;
        }
        const handleById = new Map(
          ((participantRows ?? []) as any[]).map((r) => [
            r.user_id,
            {
              handle: r.github_username as string | null,
              verified: !!r.github_verified,
            },
          ]),
        );
        for (const m of members) {
          const entry = handleById.get(m.user_id);
          m.github_username = entry?.handle ?? null;
          m.github_verified = entry?.verified ?? false;
        }
      }
      const grouped: Record<string, RosterMember[]> = {};
      for (const m of members) {
        (grouped[m.team_id] ??= []).push(m);
      }
      for (const list of Object.values(grouped)) {
        list.sort((a, b) =>
          a.role === b.role ? a.joined_at.localeCompare(b.joined_at) : a.role === 'owner' ? -1 : 1,
        );
      }
      setMembersByTeam(grouped);
      const projMap: Record<string, HackathonProject> = {};
      for (const p of (projectRows ?? []) as HackathonProject[]) projMap[p.team_id] = p;
      setProjectsByTeam(projMap);
    } else {
      setMembersByTeam({});
      setProjectsByTeam({});
    }
    setLoading(false);
  }, [event.id, user, joined, fetchCounts, fetchBoard]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Keep the editor drafts in sync with what the server says my team is.
  useEffect(() => {
    if (myTeam) setTeamNameDraft(myTeam.name);
  }, [myTeam?.id, myTeam?.name]);
  useEffect(() => {
    if (myProject) {
      setProjectDraft({
        title: myProject.title ?? '',
        pitch: myProject.pitch ?? '',
        description: myProject.description ?? '',
        demo_url: myProject.demo_url ?? '',
        repo_url: myProject.repo_url ?? '',
        model_url: myProject.model_url ?? '',
      });
    }
  }, [myProject?.id, myProject?.updated_at]);

  // Step 3 — confirm the SAVED repo link against GitHub (cached read) so
  // the editor shows the repo's real name/description/language back.
  const savedRepoUrl = myProject?.repo_url ?? null;
  useEffect(() => {
    if (!savedRepoUrl) {
      setRepoMeta(null);
      setRepoMetaState('idle');
      return;
    }
    const ref = parseGitHubRepo(savedRepoUrl);
    if (!ref) {
      setRepoMeta(null);
      setRepoMetaState('unseen');
      return;
    }
    let cancelled = false;
    setRepoMetaState('loading');
    fetchRepoMeta(ref).then((r) => {
      if (cancelled) return;
      if (r.status === 'ok') {
        setRepoMeta(r.meta);
        setRepoMetaState('ok');
      } else if (r.status === 'not-found') {
        setRepoMeta(null);
        setRepoMetaState('unseen');
      } else {
        setRepoMeta(null);
        setRepoMetaState('unknown');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [savedRepoUrl]);

  // Resolve the invite code once I can read teams (event participants can).
  useEffect(() => {
    if (!inviteCode || !joined || !user) {
      setInviteTeam(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await db
        .from('hackathon_teams')
        .select('*')
        .eq('event_id', event.id)
        .eq('invite_code', inviteCode)
        .maybeSingle();
      if (!cancelled) setInviteTeam((data as HackathonTeam) ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [inviteCode, joined, user, event.id]);

  const errToast = (title: string, err: any) =>
    toast({
      title,
      description: err?.message || 'Please try again in a moment.',
      variant: 'destructive',
    });

  const joinTeamRow = async (team: HackathonTeam): Promise<boolean> => {
    if (!user) return false;
    const { error } = await db.from('hackathon_team_members').insert({
      team_id: team.id,
      user_id: user.id,
      role: 'member',
    });
    if (error) {
      errToast('Could not join that team', error);
      return false;
    }
    toast({ title: 'Team joined', description: `You are on ${team.name}. Go build!` });
    return true;
  };

  const handleJoinTeam = async (team: HackathonTeam) => {
    setBusyKey(`join:${team.id}`);
    try {
      if (await joinTeamRow(team)) await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleAcceptInvite = async () => {
    if (!user || !inviteTeam) return;
    setInviteBusy(true);
    try {
      // One flow: join the event first if needed, then the team — no admin.
      if (!joined) {
        const ok = await ensureParticipant();
        if (!ok) return;
      }
      if (await joinTeamRow(inviteTeam)) await loadAll();
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCreateTeam = async () => {
    if (!user) return;
    const name = newTeamName.trim();
    if (!name) {
      toast({ title: 'Name your team', description: 'A team name is all it takes to start.' });
      return;
    }
    setCreating(true);
    let teamId: string | null = null;
    try {
      const { data: team, error: teamErr } = await db
        .from('hackathon_teams')
        .insert({
          event_id: event.id,
          name,
          created_by: user.id,
          looking_for_members: newTeamLooking,
        })
        .select('*')
        .single();
      if (teamErr) throw teamErr;
      teamId = team.id;
      const { error: memberErr } = await db.from('hackathon_team_members').insert({
        team_id: team.id,
        user_id: user.id,
        role: 'owner',
      });
      if (memberErr) throw memberErr;
      const { error: projectErr } = await db
        .from('hackathon_projects')
        .insert({ team_id: team.id });
      if (projectErr) throw projectErr;
      setNewTeamName('');
      toast({
        title: 'Team created',
        description: `${name} is live. Your project page is ready to fill in.`,
      });
      await loadAll();
    } catch (err: any) {
      // Best-effort cleanup so a half-created team never lingers.
      if (teamId) await db.from('hackathon_teams').delete().eq('id', teamId);
      errToast('Could not create the team', err);
    } finally {
      setCreating(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (!user || !myTeam) return;
    setBusyKey('leave');
    try {
      // Last member out deletes the team (when RLS lets me — creator or
      // owner) instead of leaving an empty "0 members" team behind.
      const memberCount = membersByTeam[myTeam.id]?.length ?? 0;
      const canDeleteTeam = iAmOwner || myTeam.created_by === user.id;
      if (memberCount <= 1 && canDeleteTeam) {
        const { error } = await db
          .from('hackathon_teams')
          .delete()
          .eq('id', myTeam.id);
        if (error) throw error;
        toast({
          title: 'Team deleted',
          description:
            'You were the last member, so the team was removed instead of being left empty.',
        });
      } else {
        const { error } = await db
          .from('hackathon_team_members')
          .delete()
          .eq('team_id', myTeam.id)
          .eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'You left the team', description: 'You can join or start another team.' });
      }
      await loadAll();
    } catch (err: any) {
      errToast('Could not leave just now', err);
    } finally {
      setBusyKey(null);
    }
  };

  /** Delete my team entirely (owner/creator — RLS enforces it). Members
   *  and the project go with it (FK cascade). Two-step confirm, the
   *  platform's pattern. */
  const handleDeleteTeam = async () => {
    if (!myTeam) return;
    if (!armedDelete) {
      setArmedDelete(true);
      return;
    }
    setArmedDelete(false);
    setDeletingTeam(true);
    try {
      const { error } = await db
        .from('hackathon_teams')
        .delete()
        .eq('id', myTeam.id);
      if (error) throw error;
      toast({
        title: 'Team deleted',
        description: `${myTeam.name} and its project page are gone.`,
      });
      await loadAll();
    } catch (err: any) {
      errToast('Could not delete the team', err);
    } finally {
      setDeletingTeam(false);
    }
  };

  const handleRemoveMember = async (member: RosterMember) => {
    if (!myTeam) return;
    if (armedRemoveId !== member.id) {
      setArmedRemoveId(member.id);
      return;
    }
    setArmedRemoveId(null);
    setBusyKey(`remove:${member.id}`);
    try {
      const { error } = await db
        .from('hackathon_team_members')
        .delete()
        .eq('id', member.id);
      if (error) throw error;
      toast({ title: 'Member removed', description: 'The roster has been updated.' });
      await loadAll();
    } catch (err: any) {
      errToast('Could not remove that member', err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveTeamName = async () => {
    if (!myTeam) return;
    const name = teamNameDraft.trim();
    if (!name || name === myTeam.name) return;
    setSavingTeam(true);
    try {
      const { error } = await db
        .from('hackathon_teams')
        .update({ name })
        .eq('id', myTeam.id);
      if (error) throw error;
      toast({ title: 'Team renamed', description: name });
      await loadAll();
    } catch (err: any) {
      errToast('Could not rename the team', err);
    } finally {
      setSavingTeam(false);
    }
  };

  const handleToggleLooking = async (value: boolean) => {
    if (!myTeam) return;
    // Optimistic — the switch should feel instant; revert on error.
    setTeams((prev) =>
      prev.map((t) => (t.id === myTeam.id ? { ...t, looking_for_members: value } : t)),
    );
    const { error } = await db
      .from('hackathon_teams')
      .update({ looking_for_members: value })
      .eq('id', myTeam.id);
    if (error) {
      errToast('Could not update the team', error);
      await loadAll();
    } else {
      fetchCounts();
    }
  };

  const handleSaveProject = async () => {
    if (!myTeam || !myProject) return;
    // Step 3 — validate the repo link live against GitHub before saving.
    // A malformed link is refused outright; a well-formed one is checked:
    // found → confirmed by name; not found → saved with a plain warning
    // (the link may be a private repo — activity is public-only).
    const rawRepo = projectDraft.repo_url.trim();
    let repoToSave: string | null = null;
    let repoNote: string | null = null;
    if (rawRepo) {
      const ref = parseGitHubRepo(rawRepo);
      if (!ref) {
        toast({
          title: 'That does not look like a GitHub repo',
          description: 'Paste the repo URL (github.com/owner/repo) or just owner/repo.',
          variant: 'destructive',
        });
        return;
      }
      repoToSave = ref.url;
      if (repoToSave !== (myProject.repo_url ?? null)) {
        setSavingProject(true);
        const check = await fetchRepoMeta(ref);
        if (check.status === 'ok') {
          repoNote = `GitHub confirmed: ${check.meta.fullName}${
            check.meta.language ? ` · ${check.meta.language}` : ''
          }`;
        } else if (check.status === 'not-found') {
          repoNote =
            'Repo link saved — but GitHub can\u2019t see that repo (private, or the name is off). Live activity shows for public repos only.';
        } else {
          repoNote = 'Repo link saved — GitHub could not verify it just now.';
        }
      }
    }
    // Step 5 — the team's 3D model link: a public .glb URL. Malformed
    // links are refused outright, like the repo link above.
    const rawModel = projectDraft.model_url.trim();
    let modelToSave: string | null = null;
    if (rawModel) {
      let parsed: URL | null = null;
      try {
        parsed = new URL(rawModel);
      } catch {
        parsed = null;
      }
      if (
        !parsed ||
        (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
        !/\.glb($|[?#])/i.test(parsed.pathname + parsed.search)
      ) {
        toast({
          title: 'That does not look like a model link',
          description:
            'Paste a public link that ends in .glb — the model file itself.',
          variant: 'destructive',
        });
        return;
      }
      modelToSave = rawModel;
    }
    setSavingProject(true);
    try {
      const payload: Record<string, unknown> = {
        title: projectDraft.title.trim() || null,
        pitch: projectDraft.pitch.trim() || null,
        description: projectDraft.description.trim() || null,
        demo_url: projectDraft.demo_url.trim() || null,
        repo_url: repoToSave,
        model_url: modelToSave,
        updated_at: new Date().toISOString(),
      };
      let { error } = await db
        .from('hackathon_projects')
        .update(payload)
        .eq('id', myProject.id);
      if (error && /model_url/i.test(error.message ?? '')) {
        // The Step 5 migration has not landed yet — save everything else
        // and say so, rather than failing the whole project save.
        delete payload.model_url;
        ({ error } = await db
          .from('hackathon_projects')
          .update(payload)
          .eq('id', myProject.id));
        if (!error) {
          toast({
            title: 'Project saved',
            description:
              'Everything but the 3D model saved — models are still being set up. Save again in a little while to attach it.',
          });
          await loadAll();
          return;
        }
      }
      if (error) throw error;
      toast({
        title: 'Project saved',
        description: repoNote ?? 'Your project page is up to date.',
      });
      await loadAll();
    } catch (err: any) {
      errToast('Could not save the project', err);
    } finally {
      setSavingProject(false);
    }
  };

  /** Public-board join action: logged-out visitors go to sign-in;
   *  signed-in visitors join the event (the lobby's own flow), which
   *  flips this section to the full participant board. */
  const handlePublicJoinPrompt = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    await ensureParticipant();
  };

  const canDeleteTeam =
    !!myTeam && (iAmOwner || myTeam.created_by === user?.id);

  const inviteLink = myTeam
    ? `${window.location.origin}/build-week/${event.slug}?invite=${myTeam.invite_code}`
    : '';

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast({ title: 'Invite link copied', description: 'Send it to your teammates.' });
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Select the link and copy it manually.',
        variant: 'destructive',
      });
    }
  };

  const boardTeams = teams.filter((t) => t.id !== myTeam?.id);

  return (
    <section className="mt-2 min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold uppercase tracking-wide min-w-0">
            <Users className="h-6 w-6 shrink-0 text-teal-300" />
            <span className="min-w-0 break-words">Teams &amp; Projects</span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Start a team or join one — every team gets a project page. No
            approvals. No gatekeepers. The portal runs itself.
          </p>
        </div>
        {teamTotal !== null && (
          <p className="text-sm text-muted-foreground shrink-0">
            <span className="font-semibold text-foreground tabular-nums">{animatedTotal}</span>{' '}
            {teamTotal === 1 ? 'team' : 'teams'} ·{' '}
            <span className="font-semibold text-foreground tabular-nums">{animatedLooking}</span>{' '}
            looking for members
          </p>
        )}
      </div>

      {locked && (
        <div className={`mt-2 flex items-start gap-3 rounded-[2px] border ${BW_GLASS_ALERT} p-4 min-w-0`}>
          <Lock className="h-5 w-5 mt-0.5 shrink-0 text-amber-300" />
          <p className="text-sm break-words">
            <span className="font-medium">Submissions closed.</span>{' '}
            <span className="text-muted-foreground">
              Teams and projects are locked for this event — everything below
              is read-only.
            </span>
          </p>
        </div>
      )}

      {unavailable ? (
        <>
          <Card className={`mt-2 ${TRON_CARD}`}>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground break-words">
                Teams are being wired up right now. Check back in a little
                while — starting or joining a team takes one click.
              </p>
            </CardContent>
          </Card>
          <PublicBoardCard
            event={event}
            board={board}
            boardFailed={boardFailed}
            user={user}
            onJoinPrompt={handlePublicJoinPrompt}
          />
        </>
      ) : (
        <>
          {/* Invite banner — someone shared a team link with you */}
          {inviteCode && user && (!inviteTeam || inviteTeam.id !== myTeam?.id) && (
            <Card className={`mt-2 ${TRON_CARD}`}>
              <CardContent className="pt-6">
                {inviteTeam ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <UserPlus className="h-5 w-5 mt-0.5 shrink-0 text-cyan-300" />
                      <div className="min-w-0">
                        <p className="font-medium break-words">
                          You&apos;re invited to join {inviteTeam.name}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground break-words">
                          {joined
                            ? 'One click and you are on the team.'
                            : 'Accepting joins you to the event first, then the team — still one flow, no approval.'}
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={handleAcceptInvite}
                      disabled={inviteBusy || locked || !!myTeam}
                      className="shrink-0 shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                    >
                      {inviteBusy ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <UserPlus className="mr-2 h-4 w-4" />
                      )}
                      {myTeam ? 'You already have a team' : 'Accept invite'}
                    </Button>
                  </div>
                ) : joined ? (
                  <p className="text-sm text-muted-foreground break-words">
                    That invite link does not match a team in this event —
                    ask your teammate to copy the link again from their team
                    panel.
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground break-words">
                    You have a team invite for this event. Join the event
                    above and the team invite will appear here.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {loading ? (
            <div className="mt-2 flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-300" />
            </div>
          ) : myTeam ? (
            <>
              {/* ------------------------------------------------ My Team */}
              <Card className={`mt-2 ${TRON_CARD}`}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 min-w-0">
                    <Users className="h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 break-words">My Team</span>
                    {iAmOwner && (
                      <Badge
                        variant="secondary"
                        className="border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
                      >
                        You lead this team
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {/* Team name + project page link */}
                  <div className="flex flex-col sm:flex-row gap-3 min-w-0">
                    <Input
                      value={teamNameDraft}
                      onChange={(e) => setTeamNameDraft(e.target.value)}
                      disabled={locked}
                      maxLength={60}
                      className={`min-w-0 flex-1 ${BW_GLASS_INPUT}`}
                      aria-label="Team name"
                    />
                    <div className="flex gap-2 shrink-0">
                      <Button
                        onClick={handleSaveTeamName}
                        disabled={locked || savingTeam || teamNameDraft.trim() === myTeam.name}
                        variant="secondary"
                        className={BW_GLASS_BUTTON}
                      >
                        {savingTeam && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Rename
                      </Button>
                      <Button asChild variant="outline" className={BW_GLASS_BUTTON}>
                        <Link
                          to={`/build-week/${event.slug}/teams/${myTeam.id}`}
                          onMouseEnter={warmProjectPage}
                          onFocus={warmProjectPage}
                        >
                          <ExternalLink className="mr-2 h-4 w-4" /> Project page
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Looking for members toggle */}
                  <div className="flex items-center justify-between gap-3 min-w-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Looking for members</p>
                      <p className="text-sm text-muted-foreground break-words">
                        When on, any builder in this event can join your team
                        from the board below.
                      </p>
                    </div>
                    <Switch
                      checked={myTeam.looking_for_members}
                      onCheckedChange={handleToggleLooking}
                      disabled={locked}
                      className="shrink-0"
                    />
                  </div>

                  {/* Invite link */}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Invite link</p>
                    <p className="text-sm text-muted-foreground break-words">
                      Anyone with this link can join your team — they join the
                      event first if they have not yet.
                    </p>
                    <div className="mt-2 flex flex-col sm:flex-row gap-2 min-w-0">
                      <Input value={inviteLink} readOnly className={`min-w-0 flex-1 font-mono text-xs ${BW_GLASS_INPUT}`} />
                      <Button onClick={handleCopyInvite} variant="secondary" className={`shrink-0 ${BW_GLASS_BUTTON}`}>
                        <Copy className="mr-2 h-4 w-4" /> Copy link
                      </Button>
                    </div>
                  </div>

                  {/* Team room — Step 4: the team's own live video room
                      on the platform's LiveKit stack. A member opens it
                      the first time; it then exists for the whole event
                      and any builder in the event can drop in. */}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Team room</p>
                    <p className="text-sm text-muted-foreground break-words">
                      Your team&apos;s live video room — work together face
                      to face, share your screen, present your build.
                    </p>
                    <div className="mt-2">
                      <TeamRoomButton
                        event={event}
                        team={myTeam}
                        user={user}
                        isMember
                      />
                    </div>
                  </div>

                  {/* Roster */}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      Members ({membersByTeam[myTeam.id]?.length ?? 0})
                    </p>
                    <ul className="mt-2 space-y-2">
                      {(membersByTeam[myTeam.id] ?? []).map((member) => {
                        const isMe = member.user_id === user?.id;
                        return (
                          <li
                            key={member.id}
                            className={`flex items-center gap-3 rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2 min-w-0`}
                          >
                            <MemberAvatar member={member} />
                            <span className="min-w-0 flex-1 truncate text-sm">
                              {member.full_name || 'Builder'}
                              {isMe && <span className="text-muted-foreground"> (you)</span>}
                            </span>
                            {member.github_username && (
                              <GitHubHandleLink
                                handle={member.github_username}
                                verified={member.github_verified}
                                className="shrink-0 text-xs"
                              />
                            )}
                            {member.role === 'owner' && (
                              <Badge variant="secondary" className="shrink-0">Owner</Badge>
                            )}
                            {iAmOwner && !isMe && (
                              <Button
                                size="sm"
                                variant={armedRemoveId === member.id ? 'destructive' : 'ghost'}
                                disabled={busyKey === `remove:${member.id}`}
                                onClick={() => handleRemoveMember(member)}
                                className="shrink-0"
                              >
                                {busyKey === `remove:${member.id}` ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : armedRemoveId === member.id ? (
                                  'Confirm remove'
                                ) : (
                                  <>
                                    <Trash2 className="mr-1 h-4 w-4" /> Remove
                                  </>
                                )}
                              </Button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button
                        onClick={handleLeaveTeam}
                        disabled={busyKey === 'leave'}
                        variant="ghost"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        {busyKey === 'leave' ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <LogOut className="mr-2 h-4 w-4" />
                        )}
                        Leave this team
                      </Button>
                      {canDeleteTeam && (
                        <Button
                          onClick={handleDeleteTeam}
                          disabled={deletingTeam}
                          variant={armedDelete ? 'destructive' : 'ghost'}
                          className={
                            armedDelete
                              ? ''
                              : 'text-red-300/80 hover:text-red-200'
                          }
                        >
                          {deletingTeam ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="mr-2 h-4 w-4" />
                          )}
                          {armedDelete
                            ? 'Confirm delete — team and project go'
                            : 'Delete team'}
                        </Button>
                      )}
                    </div>
                    {canDeleteTeam && (
                      <p className="mt-1 text-xs text-muted-foreground break-words">
                        Deleting removes the team, its roster and its project
                        page for everyone. Leaving as the last member deletes
                        the team too, so it is never left empty.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Team chat — Step 10: my team's private chat with the
                  Genius bot, on the team profile. Rendered ONLY for my
                  own team (myTeam is derived from my membership); the
                  table's RLS enforces the same rule in the database, so
                  no other team's chat can ever appear here. */}
              {user && (
                <TeamChat event={event} team={myTeam} user={user} />
              )}

              {/* --------------------------------------------- My Project */}
              <Card className={`mt-2 ${TRON_CARD}`}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 min-w-0">
                    <Rocket className="h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 break-words">Our Project</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="min-w-0">
                    <label className="text-sm font-medium" htmlFor="bw-project-title">
                      Project title
                    </label>
                    <Input
                      id="bw-project-title"
                      value={projectDraft.title}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, title: e.target.value }))
                      }
                      disabled={locked}
                      maxLength={80}
                      placeholder="What are you shipping?"
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-sm font-medium" htmlFor="bw-project-pitch">
                      Pitch — the one-liner ({projectDraft.pitch.length}/200)
                    </label>
                    <Textarea
                      id="bw-project-pitch"
                      value={projectDraft.pitch}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, pitch: e.target.value }))
                      }
                      disabled={locked}
                      maxLength={200}
                      rows={2}
                      placeholder="The problem, the product, who it is for."
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-sm font-medium" htmlFor="bw-project-description">
                      What are you building?
                    </label>
                    <p className="mt-0.5 text-xs text-muted-foreground break-words">
                      This is the story at the top of your project page — say
                      plainly what the thing is, how it works, and who it is
                      for.
                    </p>
                    <Textarea
                      id="bw-project-description"
                      value={projectDraft.description}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, description: e.target.value }))
                      }
                      disabled={locked}
                      rows={5}
                      placeholder="We are building…"
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-sm font-medium" htmlFor="bw-project-demo">
                      Demo link
                    </label>
                    <Input
                      id="bw-project-demo"
                      value={projectDraft.demo_url}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, demo_url: e.target.value }))
                      }
                      disabled={locked}
                      placeholder="https://your-live-demo.com"
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      className="flex items-center gap-1.5 text-sm font-medium"
                      htmlFor="bw-project-repo"
                    >
                      <Github className="h-4 w-4 shrink-0 text-cyan-300" />
                      GitHub repo
                    </label>
                    <Input
                      id="bw-project-repo"
                      value={projectDraft.repo_url}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, repo_url: e.target.value }))
                      }
                      disabled={locked}
                      placeholder="https://github.com/your-team/your-repo"
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                    <p className="mt-1 text-xs text-muted-foreground break-words">
                      Paste the repo URL or just owner/repo. Saving checks it
                      live on GitHub — commits and contributors then show on
                      your project page. Public repos show activity; a
                      private repo keeps its link only.
                    </p>
                    {savedRepoUrl && repoMetaState === 'loading' && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                        Checking the linked repo on GitHub…
                      </p>
                    )}
                    {savedRepoUrl && repoMetaState === 'ok' && repoMeta && (
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-emerald-300/90 break-words">
                        <CheckCircle2 className="h-3.5 w-3.5 mt-px shrink-0" />
                        <span className="min-w-0">
                          Linked: {repoMeta.fullName}
                          {repoMeta.language ? ` · ${repoMeta.language}` : ''}
                          {repoMeta.description ? ` — ${repoMeta.description}` : ''}
                        </span>
                      </p>
                    )}
                    {savedRepoUrl && repoMetaState === 'unseen' && (
                      <p className="mt-1 text-xs text-amber-200/90 break-words">
                        GitHub can&apos;t see this repo — it is private, or
                        the name is not quite right. The link is saved;
                        activity shows for public repos only.
                      </p>
                    )}
                    {savedRepoUrl && repoMetaState === 'unknown' && (
                      <p className="mt-1 text-xs text-muted-foreground break-words">
                        GitHub could not confirm this repo just now — the
                        link is saved.
                      </p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <label
                      className="flex items-center gap-1.5 text-sm font-medium"
                      htmlFor="bw-project-model"
                    >
                      <Box className="h-4 w-4 shrink-0 text-cyan-300" />
                      3D model (GLB link)
                    </label>
                    <Input
                      id="bw-project-model"
                      value={projectDraft.model_url}
                      onChange={(e) =>
                        setProjectDraft((d) => ({ ...d, model_url: e.target.value }))
                      }
                      disabled={locked}
                      placeholder="https://…/your-model.glb"
                      className={`mt-1 ${BW_GLASS_INPUT}`}
                    />
                    <p className="mt-1 text-xs text-muted-foreground break-words">
                      A public link to your team&apos;s .glb model — host it
                      anywhere public (a raw file in your repo, cloud
                      storage…). It shows on your project page in 3D, with
                      AR on Android phones; iPhone AR needs a .usdz version
                      of the model. No model yet? The lobby&apos;s 3D Model
                      Library has starter models to play with.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <Button
                      onClick={handleSaveProject}
                      disabled={locked || savingProject}
                      className="shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                    >
                      {savingProject ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                      )}
                      Save project
                    </Button>
                    {myProject && (
                      <span className="text-xs text-muted-foreground">
                        Last saved{' '}
                        {new Date(myProject.updated_at).toLocaleString('en-US')}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            /* ------------------------------------------- Create a team */
            <Card className={`mt-2 ${TRON_CARD}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 min-w-0">
                  <Rocket className="h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">Start your team</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!user ? (
                  <p className="text-sm text-muted-foreground break-words">
                    Sign in and join the event to start a team.
                  </p>
                ) : !joined ? (
                  <p className="text-sm text-muted-foreground break-words">
                    Join the event first (one click, above) — then your team
                    and its project page are created instantly here.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row gap-3 min-w-0">
                      <Input
                        value={newTeamName}
                        onChange={(e) => setNewTeamName(e.target.value)}
                        disabled={locked || creating}
                        maxLength={60}
                        placeholder="Team name"
                        className={`min-w-0 flex-1 ${BW_GLASS_INPUT}`}
                        aria-label="New team name"
                      />
                      <Button
                        onClick={handleCreateTeam}
                        disabled={locked || creating || !newTeamName.trim()}
                        className="shrink-0 shadow-[0_0_24px_rgba(45,212,191,0.35)]"
                      >
                        {creating ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Rocket className="mr-2 h-4 w-4" />
                        )}
                        Create team
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-3 min-w-0">
                      <p className="text-sm text-muted-foreground break-words">
                        Open to new members — other builders can join from the
                        board.
                      </p>
                      <Switch
                        checked={newTeamLooking}
                        onCheckedChange={setNewTeamLooking}
                        disabled={locked}
                        className="shrink-0"
                      />
                    </div>
                    {locked && (
                      <p className="text-sm text-muted-foreground">
                        Team creation closed when submissions closed.
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* ------------------------------------------------ Teams board */}
          {joined ? (
          <Card className={`mt-2 ${TRON_CARD}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Search className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Find a team</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {boardTeams.length === 0 && !myTeam ? (
                <p className="text-sm text-muted-foreground break-words">
                  No teams on the board yet. Yours could be the first —
                  start one above and let the city come to you.
                </p>
              ) : boardTeams.length === 0 ? (
                <p className="text-sm text-muted-foreground break-words">
                  No other teams yet in this event.
                </p>
              ) : (
                <ul className="space-y-3">
                  {boardTeams.map((team) => {
                    const members = membersByTeam[team.id] ?? [];
                    const project = projectsByTeam[team.id];
                    const canJoin =
                      joined && !myTeam && team.looking_for_members && !locked;
                    return (
                      <li
                        key={team.id}
                        className={`rounded-[2px] border ${BW_GLASS_PANEL} p-4 min-w-0`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
                          <div className="min-w-0">
                            <p className="font-medium break-words">{team.name}</p>
                            {project?.title ? (
                              <p className="mt-0.5 text-sm text-cyan-200 break-words">
                                {project.title}
                              </p>
                            ) : (
                              <p className="mt-0.5 text-sm text-muted-foreground">
                                Project still under wraps
                              </p>
                            )}
                            {project?.pitch && (
                              <p className="mt-1 text-sm text-muted-foreground break-words">
                                {project.pitch}
                              </p>
                            )}
                            {project?.repo_url && (
                              <p className="mt-1.5">
                                <RepoLastCommitLine repoUrl={project.repo_url} />
                              </p>
                            )}
                          </div>
                          {team.looking_for_members ? (
                            <Badge
                              variant="secondary"
                              className="shrink-0 border border-teal-300/30 bg-teal-400/10 text-teal-200"
                            >
                              Looking for members
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="shrink-0">
                              Team full / closed
                            </Badge>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-3 min-w-0">
                          <span className="flex items-center min-w-0">
                            <span className="flex -space-x-2">
                              {members.slice(0, 5).map((m) => (
                                <MemberAvatar key={m.id} member={m} size="sm" />
                              ))}
                            </span>
                            <span className="ml-2 text-sm text-muted-foreground tabular-nums">
                              {members.length}{' '}
                              {members.length === 1 ? 'member' : 'members'}
                            </span>
                          </span>
                          <span className="flex flex-wrap gap-2 ml-auto">
                            <Button asChild size="sm" variant="outline" className={BW_GLASS_BUTTON}>
                              <Link
                                to={`/build-week/${event.slug}/teams/${team.id}`}
                                onMouseEnter={warmProjectPage}
                                onFocus={warmProjectPage}
                              >
                                View project
                              </Link>
                            </Button>
                            {canJoin && (
                              <Button
                                size="sm"
                                onClick={() => handleJoinTeam(team)}
                                disabled={busyKey === `join:${team.id}`}
                                className="shadow-[0_0_18px_rgba(45,212,191,0.3)]"
                              >
                                {busyKey === `join:${team.id}` ? (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                  <UserPlus className="mr-2 h-4 w-4" />
                                )}
                                Join team
                              </Button>
                            )}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {myTeam && (
                <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground break-words">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
                  One team per builder per event — leave your team above if
                  you want to switch.
                </p>
              )}
            </CardContent>
          </Card>
          ) : (
            <PublicBoardCard
              event={event}
              board={board}
              boardFailed={boardFailed}
              user={user}
              onJoinPrompt={handlePublicJoinPrompt}
            />
          )}
        </>
      )}
    </section>
  );
}

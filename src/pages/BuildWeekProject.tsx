import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Box,
  CalendarDays,
  ExternalLink,
  Hammer,
  Loader2,
  Lock,
  Play,
  Rocket,
  Settings2,
  Users,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import PortalBackdrop from '@/components/build-week/PortalBackdrop';
import {
  GitHubHandleLink,
  RepoActivityCard,
} from '@/components/build-week/RepoActivity';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_DASHED,
  BW_GLASS_HERO,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import { TeamRoomButton } from '@/components/build-week/RoomsSection';
import { ModelStage } from '@/components/build-week/ModelViewer';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  eventDisplayName,
  formatEventDate,
  submissionsOpen,
  type HackathonEvent,
  type HackathonProject,
  type HackathonTeam,
  type RosterMember,
} from '@/lib/buildWeek';

// Untyped handle for the hackathon tables (same pattern as Step 1/2 lobby).
const db = supabase as any;

const NAVY_BG = 'linear-gradient(160deg,#050b16 0%,#04101f 45%,#050914 100%)';
// Liquid Glass surface (founder order 2026-12-14) — the one shared recipe
// in components/build-week/glass.ts, applied to every portal surface.
const TRON_CARD = BW_GLASS_CARD;
const TRON_GRID =
  'linear-gradient(rgba(45,212,191,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.05) 1px, transparent 1px)';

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

function PlaceholderSlot({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card className={TRON_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          {icon}
          <span className="min-w-0 break-words">{title}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}>
          <p className="text-sm text-muted-foreground break-words">{body}</p>
        </div>
      </CardContent>
    </Card>
  );
}

const BuildWeekProject = () => {
  const { slug, teamId } = useParams<{ slug: string; teamId: string }>();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [event, setEvent] = useState<HackathonEvent | null>(null);
  const [team, setTeam] = useState<HackathonTeam | null>(null);
  const [project, setProject] = useState<HackathonProject | null>(null);
  const [members, setMembers] = useState<RosterMember[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: ev, error: evErr } = await db
        .from('hackathon_events')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (cancelled) return;
      if (evErr || !ev) {
        setUnavailable(true);
        setLoading(false);
        return;
      }
      setEvent(ev as HackathonEvent);

      const { data: teamRow, error: teamErr } = await db
        .from('hackathon_teams')
        .select('*')
        .eq('id', teamId)
        .eq('event_id', ev.id)
        .maybeSingle();
      if (cancelled) return;
      if (teamErr || !teamRow) {
        // Not a participant (RLS hides it) or the team does not exist here.
        setUnavailable(true);
        setLoading(false);
        return;
      }
      setTeam(teamRow as HackathonTeam);

      const [{ data: projectRow }, { data: memberRows }] = await Promise.all([
        db.from('hackathon_projects').select('*').eq('team_id', teamRow.id).maybeSingle(),
        db
          .from('hackathon_team_members')
          .select('*')
          .eq('team_id', teamRow.id)
          .order('joined_at', { ascending: true }),
      ]);
      if (cancelled) return;
      setProject((projectRow as HackathonProject) ?? null);

      const roster = ((memberRows ?? []) as RosterMember[]).sort((a, b) =>
        a.role === b.role ? 0 : a.role === 'owner' ? -1 : 1,
      );
      const userIds = [...new Set(roster.map((m) => m.user_id))];
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, avatar_url')
          .in('user_id', userIds);
        const byId = new Map((profiles ?? []).map((p: any) => [p.user_id, p]));
        for (const m of roster) {
          const p = byId.get(m.user_id);
          m.full_name = p?.full_name ?? null;
          m.avatar_url = p?.avatar_url ?? null;
          m.github_username = null;
          m.github_verified = false;
        }
        // Step 3 — GitHub handles live on the participant rows (readable by
        // fellow participants), with the OAuth verified flag joined the
        // same way. Best-effort: if the flag's migration has not landed
        // yet, retry without it so the handles themselves still show.
        let { data: participantRows } = await db
          .from('hackathon_participants')
          .select('user_id, github_username, github_verified')
          .eq('event_id', ev.id)
          .in('user_id', userIds);
        if (!participantRows) {
          const retry = await db
            .from('hackathon_participants')
            .select('user_id, github_username')
            .eq('event_id', ev.id)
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
        for (const m of roster) {
          const entry = handleById.get(m.user_id);
          m.github_username = entry?.handle ?? null;
          m.github_verified = entry?.verified ?? false;
        }
      }
      setMembers(roster);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, teamId]);

  // Tab title from the project/team — the sitewide route SEO would
  // otherwise title this page with the raw team UUID from the URL
  // (founder's live test, 2026-12-14). Restores the previous title on
  // unmount, the platform's page-title pattern.
  useEffect(() => {
    if (!team) return;
    const prevTitle = document.title;
    document.title = `${project?.title || team.name} — Build Week | Startup Factory Hub`;
    return () => {
      document.title = prevTitle;
    };
  }, [team, project?.title]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: NAVY_BG }}>
        <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
      </div>
    );
  }

  if (unavailable || !event || !team) {
    return (
      <div
        className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-36 lg:pb-32"
        style={{ background: NAVY_BG }}
      >
        <PortalBackdrop />
        <div className="relative z-10 w-full px-2 py-3 sm:px-3">
          <Link
            to={slug ? `/build-week/${slug}` : '/build-week'}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to the lobby
          </Link>
          <Card className={`mt-2 ${TRON_CARD}`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Hammer className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">Project</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground break-words">
                This project is not visible — project pages are for the
                event&apos;s participants. Join the event from its lobby and
                the page opens right up, no approval needed.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const locked = !submissionsOpen(event);
  const isMyTeam = members.some((m) => m.user_id === user?.id);
  const demoUrl = project?.demo_url
    ? /^https?:\/\//i.test(project.demo_url)
      ? project.demo_url
      : `https://${project.demo_url}`
    : null;

  return (
    <div
      className="relative min-h-screen w-full min-w-0 overflow-x-clip pb-36 lg:pb-32"
      style={{ background: NAVY_BG }}
    >
      {/* Founder's cyberpunk cityscape + scrim + full-page Matrix rain,
          fixed behind everything on this page. */}
      <PortalBackdrop />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-500" />
      {/* Edge to edge (founder order): full width, minimal gutter, deep
          bottom padding so the floating Genius AI button clears content. */}
      <div className="relative z-10 w-full px-2 py-2 sm:px-3 sm:py-3">
        <Link
          to={`/build-week/${event.slug}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {eventDisplayName(event)} lobby
        </Link>

        {/* Hero */}
        <div className={`relative mt-2 min-w-0 overflow-hidden rounded-[2px] border ${BW_GLASS_HERO} px-3 py-4 sm:px-5 sm:py-5`}>
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: TRON_GRID, backgroundSize: '50px 50px' }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#04101f]/55" />
          <div className="relative z-10 min-w-0">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.35em] text-teal-300">
              {team.name}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-wide min-w-0 break-words [text-shadow:0_0_24px_rgba(45,212,191,0.35)]">
              {project?.title || 'Untitled project'}
            </h1>
            {project?.pitch && (
              <p className="mt-3 max-w-2xl text-base sm:text-lg text-cyan-100/90 break-words">
                {project.pitch}
              </p>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <CalendarDays className="h-4 w-4 shrink-0" />
              <span>
                {eventDisplayName(event)} · Demo Day{' '}
                {formatEventDate(event.demo_day_at, event.timezone)}
              </span>
              {locked && (
                <Badge
                  variant="secondary"
                  className="border border-amber-300/30 bg-amber-400/10 text-amber-200"
                >
                  <Lock className="mr-1 h-3 w-3" /> Submissions closed
                </Badge>
              )}
              {team.looking_for_members && !locked && (
                <Badge
                  variant="secondary"
                  className="border border-teal-300/30 bg-teal-400/10 text-teal-200"
                >
                  Looking for members
                </Badge>
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              {demoUrl && (
                <Button asChild className="shadow-[0_0_24px_rgba(45,212,191,0.35)]">
                  <a href={demoUrl} target="_blank" rel="noreferrer">
                    <Play className="mr-2 h-4 w-4" /> Open the demo
                  </a>
                </Button>
              )}
              {/* Step 4 — the team's live video room: a member opens
                  it the first time, then anyone in the event can join
                  from here. */}
              <TeamRoomButton
                event={event}
                team={team}
                user={user}
                isMember={isMyTeam}
              />
              {isMyTeam && (
                <Button asChild variant="outline" className={BW_GLASS_BUTTON}>
                  <Link to={`/build-week/${event.slug}`}>
                    <Settings2 className="mr-2 h-4 w-4" /> Manage in the lobby
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
          {/* What we're building — the team's own description, full width
              at the top of the page so it cannot be missed. */}
          <Card className={`${TRON_CARD} md:col-span-2`}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Rocket className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">What we&apos;re building</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {project?.description ? (
                <p className="whitespace-pre-wrap text-base leading-relaxed text-foreground/90 break-words">
                  {project.description}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground break-words">
                  The team has not written their story yet — check back as the
                  week goes on.
                </p>
              )}
              {demoUrl && (
                <p className="mt-2 text-sm min-w-0">
                  <a
                    href={demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-cyan-300 underline underline-offset-2 break-all"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" /> {demoUrl}
                  </a>
                </p>
              )}
            </CardContent>
          </Card>

          {/* Members */}
          <Card className={TRON_CARD}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 min-w-0">
                <Users className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 break-words">The team</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className={`flex items-center gap-3 rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2 min-w-0`}
                  >
                    <Avatar className="h-9 w-9 shrink-0 border border-teal-300/30">
                      {member.avatar_url && (
                        <AvatarImage src={member.avatar_url} alt="" />
                      )}
                      <AvatarFallback className="bg-cyan-400/10 text-[10px] font-semibold text-cyan-200">
                        {initials(member.full_name, member.user_id)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {member.full_name || 'Builder'}
                      {member.user_id === user?.id && (
                        <span className="text-muted-foreground"> (you)</span>
                      )}
                      {member.github_username && (
                        <>
                          {' · '}
                          <GitHubHandleLink
                            handle={member.github_username}
                            verified={member.github_verified}
                          />
                        </>
                      )}
                    </span>
                    {member.role === 'owner' && (
                      <Badge variant="secondary" className="shrink-0">Owner</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Step 3 repo activity + Step 5 team model */}
          <div className="grid grid-cols-1 gap-2 min-w-0 content-start">
            <RepoActivityCard
              repoUrl={project?.repo_url}
              eventStartIso={event.starts_at}
            />
            {project?.model_url ? (
              <Card className={TRON_CARD}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 min-w-0">
                    <Box className="h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 break-words">3D model</span>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground break-words">
                    The team&apos;s own model — spin it, zoom it, and on
                    your phone drop it into your room with AR.
                  </p>
                </CardHeader>
                <CardContent>
                  <ModelStage
                    src={project.model_url}
                    title={`${team.name} — 3D model`}
                    className="aspect-square w-full overflow-hidden rounded-[2px] sm:aspect-[4/3]"
                  />
                </CardContent>
              </Card>
            ) : (
              <PlaceholderSlot
                icon={<Box className="h-5 w-5 shrink-0 text-primary" />}
                title="3D model"
                body="No 3D model yet. The team can add one — a public .glb link in the project editor in the lobby — and it will spin here in 3D, with AR on your phone."
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BuildWeekProject;

import {
  Gamepad2,
  Rocket,
  UserPlus,
  Users,
  Vote,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BW_GLASS_CARD, BW_GLASS_PANEL } from './glass';
import {
  ARCADE_GAMES,
  type HackathonLiveActivity,
} from '@/lib/buildWeek';

/**
 * Step 9 — the Live pulse: the event's heartbeat, rendered from the
 * hackathon_live_activity RPC (board-safe facts only). One component
 * serves the city lobby (one event) and the portal home (every city,
 * with the city named on each row). A vote shows as a bare pulse —
 * "a vote was cast" — never a name, never a project: vote secrecy is
 * a hard rule and this feed honors it by construction.
 */

function LiveDot() {
  return (
    <span className="relative mr-1.5 flex h-2 w-2 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-[2px] bg-teal-300 opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-[2px] bg-teal-300" />
    </span>
  );
}

function timeAgo(iso: string): string {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (seconds < 45) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function gameName(game: string | null): string {
  return ARCADE_GAMES.find((g) => g.id === game)?.name ?? 'the arcade';
}

function itemText(item: HackathonLiveActivity): string {
  const name = item.actor_name?.trim() || 'A builder';
  switch (item.kind) {
    case 'join':
      return `${name} joined the build`;
    case 'team':
      return item.team_name
        ? `${name} launched Team ${item.team_name}`
        : `${name} launched a new team`;
    case 'project':
      return item.project_title
        ? `Team ${item.team_name ?? '—'} shipped an update — ${item.project_title}`
        : `Team ${item.team_name ?? '—'} updated their project`;
    case 'score':
      return `${name} dropped ${item.score ?? 0} on ${gameName(item.game)}`;
    case 'vote':
      // Bare pulse by design: no voter, no project, no count.
      return 'A vote was cast';
    default:
      return 'Something moved on the grid';
  }
}

const KIND_ICON: Record<string, typeof UserPlus> = {
  join: UserPlus,
  team: Users,
  project: Rocket,
  score: Gamepad2,
  vote: Vote,
};

export default function LivePulse({
  items,
  showCity = false,
  title = 'Live pulse',
}: {
  items: HackathonLiveActivity[];
  showCity?: boolean;
  title?: string;
}) {
  const shown = items.slice(0, 10);
  return (
    <Card className={BW_GLASS_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <span className="flex items-center text-teal-300">
            <LiveDot />
          </span>
          <span className="min-w-0 break-words">{title}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground break-words">
            The grid is quiet — for now. The next join, team, project,
            score or vote lands here the second it happens. No refresh,
            no waiting.
          </p>
        ) : (
          <ul className="space-y-2">
            {shown.map((item) => {
              const Icon = KIND_ICON[item.kind] ?? Rocket;
              return (
                <li
                  key={item.id}
                  className={`flex items-center gap-3 min-w-0 rounded-[2px] border px-3 py-2 ${BW_GLASS_PANEL}`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-cyan-300" />
                  <span className="min-w-0 flex-1 break-words text-sm">
                    {itemText(item)}
                    {showCity && item.city && (
                      <span className="text-muted-foreground">
                        {' '}
                        · {item.city}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {timeAgo(item.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

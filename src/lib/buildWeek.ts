/**
 * Build Week Hackathon Portal — shared types and clock logic.
 *
 * ONE hackathon_events record drives everything: the Lobby renders from the
 * record and the phase is computed from its timestamps against the clock.
 * There is no admin state anywhere — edit the record and the portal follows.
 */

export interface HackathonEvent {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  /** IANA timezone the event's schedule is displayed in, e.g. 'Asia/Tokyo'. */
  timezone: string;
  description: string | null;
  starts_at: string;
  submissions_close_at: string;
  demo_day_at: string;
  voting_opens_at: string;
  voting_closes_at: string;
  /** Per-event Lovable discount code (data on the record); null = no code. */
  lovable_code: string | null;
  /**
   * Founder-closed event (migration 20261215010000): the portal shows a
   * VERY neon CLOSED tag/banner for the event and blocks new joins in
   * the UI. Everything else in the lobby stays live. Absent until the
   * migration lands — reads treat undefined as false.
   */
  is_closed: boolean;
  created_at?: string;
}

export type BuildWeekPhase = 'before' | 'building' | 'voting' | 'finished';

export interface BuildWeekState {
  phase: BuildWeekPhase;
  /** Label for the next milestone the countdown runs to. */
  nextLabel: string;
  /** ISO time of that milestone. */
  nextAt: string;
}

/**
 * Generic Lovable perk facts (same for every event). The discount CODE is
 * NOT here: codes are per event and live as data on the event record
 * (hackathon_events.lovable_code) — the lobby reads the code from the
 * record and shows it solely to members who have joined that event, per
 * Lovable's terms (participants only, never shared outside the event).
 */
export const PORTAL_TOOL_PERKS = {
  lovable: {
    name: 'Lovable',
    plan: 'Pro Plan 1 (100 credits)',
    url: 'https://lovable.dev',
  },
} as const;

/**
 * City-center coordinates for the globe (public city centers only — never a
 * participant's location; a city's point represents its joined builders).
 * Cities without an entry simply get no point.
 */
export const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  'Central Florida': { lat: 28.5383, lon: -81.3792 },
  'New York': { lat: 40.7128, lon: -74.006 },
  London: { lat: 51.5074, lon: -0.1278 },
  Santiago: { lat: -33.4489, lon: -70.6693 },
  Tokyo: { lat: 35.6762, lon: 139.6503 },
};

/** "Startup Holiday Build — Tokyo" style display name for an event record. */
export function eventDisplayName(ev: HackathonEvent): string {
  return ev.city ? `${ev.name} — ${ev.city}` : ev.name;
}

/** Format an instant in the EVENT's timezone (not the viewer's). */
export function formatEventDate(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleDateString('en-US');
  }
}

/** Format an instant with time + zone abbreviation, in the event's timezone. */
export function formatEventDateTime(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString('en-US');
  }
}

export function getBuildWeekState(ev: HackathonEvent, now: Date = new Date()): BuildWeekState {
  const t = now.getTime();
  const start = new Date(ev.starts_at).getTime();
  const close = new Date(ev.submissions_close_at).getTime();
  const voteOpen = new Date(ev.voting_opens_at).getTime();
  const voteClose = new Date(ev.voting_closes_at).getTime();

  if (t < start) {
    return { phase: 'before', nextLabel: 'Build Week begins', nextAt: ev.starts_at };
  }
  if (t < close) {
    return { phase: 'building', nextLabel: 'Submissions close', nextAt: ev.submissions_close_at };
  }
  if (t < voteClose) {
    if (t < voteOpen) {
      return { phase: 'voting', nextLabel: 'Voting opens', nextAt: ev.voting_opens_at };
    }
    return { phase: 'voting', nextLabel: 'Winners revealed', nextAt: ev.voting_closes_at };
  }
  return { phase: 'finished', nextLabel: 'Build Week finished', nextAt: ev.voting_closes_at };
}

export interface ScheduleRow {
  label: string;
  at: string;
  done: boolean;
  isNext: boolean;
}

/** The week's milestones, derived only from the event record — no invented sessions. */
export function getSchedule(ev: HackathonEvent, now: Date = new Date()): ScheduleRow[] {
  const state = getBuildWeekState(ev, now);
  const rows = [
    { label: 'Build Week begins', at: ev.starts_at },
    { label: 'Submissions close', at: ev.submissions_close_at },
    { label: 'Demo Day', at: ev.demo_day_at },
    { label: 'Voting opens', at: ev.voting_opens_at },
    { label: 'Winners revealed', at: ev.voting_closes_at },
  ];
  return rows.map((r) => ({
    ...r,
    done: new Date(r.at).getTime() <= now.getTime(),
    isNext: state.phase !== 'finished' && r.at === state.nextAt && r.label === state.nextLabel,
  }));
}

// ---------------------------------------------------------------------------
// Step 2 — teams & projects (migration 20261214010000). Same rules as the
// event engine: everything is computed from the record against the clock,
// and every flow is self-serve (no approval state exists anywhere).
// ---------------------------------------------------------------------------

export interface HackathonTeam {
  id: string;
  event_id: string;
  name: string;
  created_by: string;
  /** Shareable invite code; the lobby builds /build-week/<slug>?invite=<code>. */
  invite_code: string;
  looking_for_members: boolean;
  created_at: string;
}

export interface HackathonTeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
}

export interface HackathonProject {
  id: string;
  team_id: string;
  title: string | null;
  pitch: string | null;
  description: string | null;
  demo_url: string | null;
  /** Step 3 — the team's GitHub repo (any repo; live activity is public-only). */
  repo_url: string | null;
  /** Step 5 — the team's own 3D model (a public .glb link), shown on the
   *  project page in 3D + AR (migration 20261214050000). Absent until the
   *  migration lands — reads use `?? null`. */
  model_url: string | null;
  updated_at: string;
}

/** A member as rendered in rosters — profile facts joined client-side. */
export interface RosterMember extends HackathonTeamMember {
  full_name: string | null;
  avatar_url: string | null;
  /** Step 3 — the member's own GitHub handle (hackathon_participants),
   *  joined client-side by (event, user). Null = not set. */
  github_username: string | null;
  /** True when the handle came from a real GitHub OAuth connect
   *  (migration 20261214030000), false for a typed-in handle. */
  github_verified: boolean;
}

// ---------------------------------------------------------------------------
// Step 3 — GitHub (migration 20261214020000). A participant's own row gains
// a self-declared GitHub handle; a team's project gains a repo link whose
// activity is read live from the public GitHub API (see src/lib/github.ts).
// The OAuth upgrade (migration 20261214030000) adds github_verified: the
// lobby's "Connect GitHub" button links the member's real GitHub identity
// through Supabase Auth, and the login GitHub reports is stored with the
// flag set; a typed-in handle keeps the flag false.
// ---------------------------------------------------------------------------

export interface HackathonParticipant {
  id: string;
  event_id: string;
  user_id: string;
  joined_at: string;
  /** GitHub username — typed in by the member (the lobby checks it exists
   *  on GitHub) or taken from their linked GitHub identity. */
  github_username: string | null;
  /** True when github_username came from a GitHub OAuth connect. */
  github_verified: boolean;
}

// ---------------------------------------------------------------------------
// Step 4 — video rooms (migration 20261214040000). A room row is only a
// directory entry: the video runs on the platform's own LiveKit stack
// (LiveVideoRoom + the livekit-token edge function, embedded the way the
// Artemis watch party embeds /live-video). The LiveKit room name is
// derived from the row — bw-stage-<event id>, bw-team-<team id>,
// bw-open-<room id> — so no address is ever stored or typed by hand.
// ---------------------------------------------------------------------------

export interface HackathonRoom {
  id: string;
  event_id: string;
  /** Set exactly for kind 'team' (the database keeps kind and team in step). */
  team_id: string | null;
  kind: 'stage' | 'team' | 'open';
  name: string;
  created_by: string;
  created_at: string;
}

/**
 * One row of the PUBLIC teams board (hackathon_public_teams RPC, migration
 * 20261214020000). Board-safe facts only — team name, whether it is looking
 * for members, a member COUNT and the project's public title/pitch. No
 * rosters, no user ids, no invite codes: those stay participant-only.
 */
export interface HackathonBoardTeam {
  team_id: string;
  name: string;
  looking_for_members: boolean;
  member_count: number;
  project_title: string | null;
  project_pitch: string | null;
}

// ---------------------------------------------------------------------------
// Step 8 core, pulled forward (migration 20261214060000) — VOTING. Founder
// order 2026-12-14: "people can start voting from now" — the migration
// moved voting_opens_at to its apply moment for the five Holiday Build
// events, so voting is open during the build week itself; Demo Day stays
// Sat Dec 19 and voting_closes_at stays Sun Dec 20 12:00 local per city.
// The secrecy rule lives in the database (own-votes-only RLS + a results
// RPC that returns nothing before the close); this helper only mirrors
// the same window for display.
// ---------------------------------------------------------------------------

export interface HackathonVote {
  id: string;
  event_id: string;
  project_id: string;
  participant_id: string;
  created_at: string;
}

/**
 * One row of the PUBLIC projects ballot (hackathon_public_projects RPC,
 * migration 20261214060000): the project's id plus board-safe facts —
 * team name and the project's public title/pitch. No rosters, no ids of
 * people, no vote data.
 */
export interface HackathonPublicProject {
  project_id: string;
  team_id: string;
  team_name: string;
  project_title: string | null;
  project_pitch: string | null;
}

/** One row of hackathon_vote_results — served ONLY after voting closes. */
export interface HackathonVoteResult {
  project_id: string;
  votes: number;
}

export type VotingState = 'before' | 'open' | 'closed';

/**
 * The voting window, derived from the event record against the clock —
 * the same window the database enforces (voting_opens_at <= now <
 * voting_closes_at). 'closed' begins exactly at voting_closes_at, which
 * is also the instant the results RPC starts answering.
 */
export function getVotingState(ev: HackathonEvent, now: Date = new Date()): VotingState {
  const t = now.getTime();
  if (t < new Date(ev.voting_opens_at).getTime()) return 'before';
  if (t < new Date(ev.voting_closes_at).getTime()) return 'open';
  return 'closed';
}

// ---------------------------------------------------------------------------
// Step 6 — GAMES ARCADE (migration 20261214070000). Pac-Man and Moon
// Lander are the platform's own Artemis arcade games, reused as-is (each
// gained an optional onGameOver score report); Snake is new. Scores post
// only under a joined participant's own row, and the event's roster
// reads the board — both enforced by RLS, not by the UI.
// ---------------------------------------------------------------------------

/** The three cabinets. The ids are the hackathon_scores.game values. */
export type ArcadeGameId = 'pacman' | 'snake' | 'lander';

export const ARCADE_GAMES: { id: ArcadeGameId; name: string }[] = [
  { id: 'pacman', name: 'Pac-Man' },
  { id: 'snake', name: 'Neon Snake' },
  { id: 'lander', name: 'Moon Lander' },
];

export interface HackathonScore {
  id: string;
  event_id: string;
  participant_id: string;
  game: ArcadeGameId;
  score: number;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Step 9 — AUTONOMY + LIVE (migration 20261214080000). Founder order
// 2026-12-14: "make the hackathon more autonomous — and dynamic at the
// same time."
//
// Dynamic: hackathon_live_counts / hackathon_live_activity are
// security-definer RPCs serving board-safe live data (totals + a pulse
// of public facts — never a roster, never a user id, and for votes a
// bare pulse with no project attached, so Step 8's secrecy holds). The
// portal's useHackathonLive hook refreshes them on realtime pokes
// (participants/teams/projects/scores joined the realtime publication)
// and on a 30-second poll, so no viewer ever needs a manual refresh.
//
// Autonomous: hackathon_maybe_announce(p_event_id) is called by the
// portal on load; a pg_cron tick calls the same exactly-once core every
// minute. When the event record's clock crosses submissions close,
// Demo Day or the voting close, the platform feed gets an official
// post — and at the reveal, prize claims are recorded for the winning
// teams' members. Nobody clicks anything.
// ---------------------------------------------------------------------------

/** Live totals for one event (hackathon_live_counts RPC). */
export interface HackathonLiveCounts {
  builders: number;
  teams: number;
  projects: number;
}

export type HackathonLiveKind = 'join' | 'team' | 'project' | 'score' | 'vote';

/**
 * One Live pulse item (hackathon_live_activity RPC). Fields are null
 * where they do not apply — most importantly a 'vote' item carries
 * NOTHING but its timestamp: a ballot landed, never where it landed.
 */
export interface HackathonLiveActivity {
  id: string;
  event_id: string;
  kind: HackathonLiveKind;
  actor_name: string | null;
  team_name: string | null;
  project_title: string | null;
  game: ArcadeGameId | string | null;
  score: number | null;
  city: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Step 10 — TEAM CHAT + GENIUS BOT (migration 20261215000000). Founder
// order 2026-12-15: "allow teams to chat in the platform on the team
// profile. Add a chat bot."
//
// Each team has one private chat on its team profile in the lobby.
// Members only — RLS reads and writes through Step 2's
// is_hackathon_team_member, and history is append-only (no update or
// delete policies exist). The bot is Genius: its rows live in the same
// table with user_id null and is_bot true, written by database
// triggers — a welcome when the team is created, a note when a member
// joins, and replies to /help, /schedule, /prize and /code commands.
// ---------------------------------------------------------------------------

export interface HackathonTeamMessage {
  id: string;
  team_id: string;
  event_id: string;
  /** The author; null exactly for bot rows (is_bot = true). */
  user_id: string | null;
  is_bot: boolean;
  body: string;
  created_at: string;
}

/**
 * Team/project editing (and team creation/joining) locks exactly at the
 * event's submissions_close_at — the same instant the database triggers
 * enforce. Before that, everything is open.
 */
export function submissionsOpen(ev: HackathonEvent, now: Date = new Date()): boolean {
  return now.getTime() < new Date(ev.submissions_close_at).getTime();
}

export function splitCountdown(targetIso: string, now: Date = new Date()) {
  const diff = Math.max(0, new Date(targetIso).getTime() - now.getTime());
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

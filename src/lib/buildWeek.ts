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

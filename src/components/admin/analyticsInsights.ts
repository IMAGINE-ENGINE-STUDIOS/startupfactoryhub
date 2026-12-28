import type { AdminAnalyticsData } from '@/hooks/useAdminAnalytics';

export interface AdminInsight { tone: 'good' | 'bad' | 'info'; text: string }

const share = (part: number, whole: number) => Math.round((part / whole) * 100);

/** Plain-language findings, worst first. Small samples are left out rather than overread. */
export function buildInsights(d: AdminAnalyticsData, compare: boolean): AdminInsight[] {
  const out: AdminInsight[] = [];
  const total = (m: keyof AdminAnalyticsData['totals']) => d.totals[m] ?? { cur: 0, prev: 0 };

  const sent = d.email.sent ?? 0; const failed = d.email.failed ?? 0;
  if (sent + failed >= 20 && failed / (sent + failed) >= 0.05) {
    out.push({ tone: 'bad', text: `${share(failed, sent + failed)}% of campaign emails failed: ${failed.toLocaleString()} of ${(sent + failed).toLocaleString()}.` });
  }

  const n = d.new_members;
  if (n.joined >= 10) {
    if (n.took_action / n.joined < 0.25) {
      out.push({ tone: 'bad', text: `${n.joined - n.took_action} of ${n.joined} new members have not posted, messaged or connected yet.` });
    }
    if (n.filled_profile / n.joined < 0.25) {
      out.push({ tone: 'bad', text: `Only ${n.filled_profile} of ${n.joined} new members added a photo, bio or location.` });
    }
  }

  const pending = d.connections.pending ?? 0; const accepted = d.connections.accepted ?? 0;
  if (pending >= 10 && pending > accepted) {
    out.push({ tone: 'bad', text: `${pending.toLocaleString()} connection requests are still waiting for an answer; ${accepted.toLocaleString()} were accepted.` });
  }

  if (compare) {
    const visits = total('visits'); const signups = total('signups');
    if (visits.prev >= 50 && signups.prev >= 5) {
      const v = share(visits.cur - visits.prev, visits.prev); const s = share(signups.cur - signups.prev, signups.prev);
      const word = (x: number) => (x === 0 ? 'held steady' : `${x > 0 ? 'rose' : 'fell'} ${Math.abs(x)}%`);
      out.push({ tone: s >= 0 ? 'good' : 'bad', text: `New members ${word(s)} while visits ${word(v)} against the period before.` });
    }
  }

  const registrations = total('registrations').cur;
  const top = d.top_events[0];
  if (top && registrations >= 10) {
    out.push({ tone: 'info', text: `${top.name} brought ${share(top.n, registrations)}% of event registrations (${top.n.toLocaleString()}).` });
  }
  return out.slice(0, 6);
}

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Platform totals for admins, aggregated in the database by
// admin_platform_analytics(). Row level security hides other people's
// connections, messages, roles and credits from the browser, so counting those
// tables here would only ever count the admin's own rows.

export type Metric =
  | 'visits' | 'signups' | 'engaged' | 'registrations' | 'applications' | 'companies'
  | 'posts' | 'comments' | 'likes' | 'messages' | 'connections' | 'profile_views';

export interface SeriesPoint { t: string; v: Partial<Record<Metric, number>> }
export interface NamedValue { name: string; n: number }

export interface AdminAnalyticsData {
  bucket: 'day' | 'week' | 'month';
  totals: Partial<Record<Metric, { cur: number; prev: number }>>;
  members_total: number;
  companies_total: number;
  paid_members: number;
  credits_used: number;
  series: SeriesPoint[];
  series_prev: SeriesPoint[];
  new_members: { joined: number; filled_profile: number; took_action: number; came_back: number; connected: number };
  retention: { cohort: string; size: number; months: Record<string, number> }[];
  visit_hours: [day: number, hour: number, visits: number][];
  roles: { role: string; members: number; engaged: number }[];
  connections: { accepted?: number; pending?: number; [status: string]: number | undefined };
  locations: NamedValue[];
  industries: NamedValue[];
  top_events: NamedValue[];
  email: { sent?: number; failed?: number; suppressed?: number; [status: string]: number | undefined };
  api: { name: string; calls: number; cost: number }[];
}

export const adminTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export async function fetchAdminAnalytics(from: Date, to: Date): Promise<AdminAnalyticsData> {
  const { data, error } = await supabase.rpc('admin_platform_analytics', {
    p_from: from.toISOString(), p_to: to.toISOString(), p_tz: adminTimeZone(),
  });
  if (error) throw error;
  const d = data as unknown as AdminAnalyticsData;
  // SQL aggregates over no rows come back as null, not as empty lists.
  return {
    ...d,
    totals: d.totals ?? {}, series: d.series ?? [], series_prev: d.series_prev ?? [],
    retention: d.retention ?? [], visit_hours: d.visit_hours ?? [], roles: d.roles ?? [],
    connections: d.connections ?? {}, locations: d.locations ?? [], industries: d.industries ?? [],
    top_events: d.top_events ?? [], email: d.email ?? {}, api: d.api ?? [],
  };
}

export function useAdminAnalytics(from: Date, to: Date) {
  return useQuery({
    queryKey: ['admin-analytics', from.toISOString(), to.toISOString()],
    queryFn: () => fetchAdminAnalytics(from, to),
    staleTime: 5 * 60 * 1000,
    placeholderData: (previous) => previous,
    retry: 1,
  });
}

/** Midnight at the start of the day `days - 1` days ago, to midnight tonight. */
export function lastDays(days: number): { from: Date; to: Date } {
  const to = new Date(); to.setHours(24, 0, 0, 0);
  const from = new Date(to); from.setDate(from.getDate() - days);
  return { from, to };
}

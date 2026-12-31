import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { fetchPeople } from '@/lib/people';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { lastDays, useAdminAnalytics } from '@/hooks/useAdminAnalytics';
import { AnalyticsError } from './AnalyticsError';
import { BarList, Delta, Empty, Panel, PanelGrid, fmt } from './AdminPanels';

const DEMO = 'demo-%@startupfactoryhub.com';

interface PersonRow { user_id: string; full_name: string | null; email: string | null; avatar_url: string | null; created_at: string; is_online: boolean | null }
interface PostRow { id: string; content: string | null; post_type: string; created_at: string; profiles: { full_name: string | null; avatar_url: string | null } | null }

async function fetchOverview() {
  const [online, events, jobs, posts, pendingResources, pendingApplications, people, recentPosts] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('is_online', true).not('email', 'ilike', DEMO),
    supabase.from('events').select('*', { count: 'exact', head: true }).gte('start_date', new Date().toISOString()),
    supabase.from('jobs').select('*', { count: 'exact', head: true }),
    supabase.from('feed_posts').select('*', { count: 'exact', head: true }),
    supabase.from('resources').select('*', { count: 'exact', head: true }).eq('is_verified', false),
    supabase.from('public_cohort_applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('profiles').select('user_id, full_name, email, avatar_url, created_at, is_online').not('email', 'ilike', DEMO).order('created_at', { ascending: false }).limit(12),
    supabase.from('feed_posts').select('id, user_id, content, post_type, created_at').order('created_at', { ascending: false }).limit(10),
  ]);
  const failed = [online, events, jobs, posts, pendingResources, pendingApplications, people, recentPosts].find((r) => r.error);
  if (failed) console.error('Admin overview: a query failed', failed.error);
  const authors = await fetchPeople((recentPosts.data ?? []).map((post) => post.user_id));
  return {
    online: online.count, events: events.count, jobs: jobs.count, posts: posts.count,
    pendingResources: pendingResources.count, pendingApplications: pendingApplications.count,
    people: (people.data ?? []) as unknown as PersonRow[], recentPosts: (recentPosts.data ?? []).map((post): PostRow => ({ ...post, profiles: authors.get(post.user_id) ?? null })),
  };
}

function Person({ name, avatar }: { name: string; avatar: string | null }) {
  return <Avatar className="h-8 w-8 shrink-0"><AvatarImage src={avatar || ''} /><AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback></Avatar>;
}

const AdminOverview = () => {
  const [, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const open = (tab: string) => { setSearchParams({ tab }); window.scrollTo({ top: 0 }); };
  const { from, to } = useMemo(() => lastDays(30), []);
  const platform = useAdminAnalytics(from, to);
  const { data: o, isLoading } = useQuery({ queryKey: ['admin-overview'], queryFn: fetchOverview, staleTime: 30_000 });

  // New members, posts and submissions show up without a reload.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: ['admin-overview'] }), 1000); };
    const channel = supabase.channel('admin-overview-watch')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'resources' }, (payload) => {
        if (payload.new && !(payload.new as { is_verified?: boolean }).is_verified) toast.info('New resource submission pending approval!');
        refresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_posts' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles_data' }, refresh)
      .subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [queryClient]);

  if (isLoading || !o) {
    return <div className="flex h-64 items-center justify-center" role="status" aria-label="Loading overview"><RefreshCw className="h-6 w-6 animate-spin text-[color:var(--a-accent)]" /></div>;
  }

  const p = platform.data;
  const dash = '–';
  const show = (v: number | null | undefined) => (v === null || v === undefined ? dash : fmt(v));
  const stats: { label: string; value: string; tab: string }[] = [
    { label: 'Members', value: show(p?.members_total), tab: 'users' },
    { label: 'Online now', value: show(o.online), tab: 'users' },
    { label: 'Companies', value: show(p?.companies_total), tab: 'startups' },
    { label: 'Connections', value: p ? fmt(p.connections.accepted ?? 0) : dash, tab: 'network' },
    { label: 'Paying members', value: show(p?.paid_members), tab: 'subscriptions' },
    { label: 'Upcoming events', value: show(o.events), tab: 'events' },
    { label: 'Jobs', value: show(o.jobs), tab: 'jobs' },
    { label: 'Posts', value: show(o.posts), tab: 'moderation' },
  ];
  const todo = [
    { n: o.pendingApplications ?? 0, text: 'program applications to review', tab: 'sfh-program' },
    { n: o.pendingResources ?? 0, text: 'resources waiting for approval', tab: 'resources' },
    { n: p?.email.failed ?? 0, text: 'campaign emails failed in the last 30 days', tab: 'emails' },
  ].filter((t) => t.n > 0);
  const trend = p ? [
    { label: 'Site visits', t: p.totals.visits }, { label: 'New members', t: p.totals.signups },
    { label: 'Event registrations', t: p.totals.registrations }, { label: 'Program applications', t: p.totals.applications },
  ] : [];

  return (
    <div>
      {platform.error && <PanelGrid><AnalyticsError error={platform.error} onRetry={() => platform.refetch()} /></PanelGrid>}
      <PanelGrid className="grid-cols-2 md:grid-cols-4 2xl:grid-cols-8">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => open(s.tab)} className="admin-panel min-w-0 p-4 text-left hover:bg-[color:var(--a-hover)] lg:px-6 lg:py-5">
            <span className="block truncate text-[13px] text-[color:var(--a-mute)]">{s.label}</span>
            <span className="mt-1 block text-[28px] font-semibold leading-tight tabular-nums">{s.value}</span>
          </button>
        ))}
      </PanelGrid>

      <PanelGrid className="lg:grid-cols-3">
        <Panel title="Needs your attention">
          {todo.length ? (
            <ul className="-mx-4 -mb-4 lg:-mx-6 lg:-mb-6">
              {todo.map((t) => (
                <li key={t.text} className="border-t border-[color:var(--a-line)]">
                  <button type="button" onClick={() => open(t.tab)} className="flex w-full items-baseline gap-3 px-4 py-3 text-left text-sm hover:bg-[color:var(--a-hover)] lg:px-6">
                    <strong className="min-w-[2.5rem] text-lg tabular-nums">{fmt(t.n)}</strong><span>{t.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing is waiting for you.</Empty>}
        </Panel>
        <Panel title="Last 30 days" action={<button type="button" onClick={() => open('analytics')} className="text-[13px] font-medium text-[color:var(--a-accent)] hover:underline">Open analytics</button>}>
          {p ? (
            <table className="w-full text-sm tabular-nums"><tbody>
              {trend.map(({ label, t = { cur: 0, prev: 0 } }) => (
                <tr key={label} className="border-t border-[color:var(--a-line)] first:border-0"><td className="py-2.5">{label}</td><td className="py-2.5 text-right font-semibold">{fmt(t.cur)}</td><td className="py-2.5 pl-3 text-right text-[13px]"><Delta {...t} /></td></tr>
              ))}
            </tbody></table>
          ) : <Empty>{platform.error ? 'Not available.' : 'Loading…'}</Empty>}
        </Panel>
        <Panel title="Members by role">
          {p?.roles.length ? <BarList rows={p.roles.map((r) => ({ name: r.role.charAt(0).toUpperCase() + r.role.slice(1), value: r.members }))} /> : <Empty>{platform.error ? 'Not available.' : 'No roles to show.'}</Empty>}
        </Panel>
      </PanelGrid>

      <PanelGrid className="lg:grid-cols-2">
        <Panel title="Newest members">
          {o.people.length ? (
            <ul className="divide-y divide-[color:var(--a-line)]">
              {o.people.map((u) => (
                <li key={u.user_id} className="flex items-center gap-3 py-2.5">
                  <Person name={u.full_name || u.email || 'M'} avatar={u.avatar_url} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{u.full_name || 'No name yet'}</p><p className="truncate text-[13px] text-[color:var(--a-mute)]">{u.email}</p></div>
                  {u.is_online && <span className="text-[13px] text-[color:var(--a-good)]">Online</span>}
                  <span className="shrink-0 text-[13px] tabular-nums text-[color:var(--a-mute)]">{format(new Date(u.created_at), 'MMM d, HH:mm')}</span>
                </li>
              ))}
            </ul>
          ) : <Empty>Nobody has joined yet.</Empty>}
        </Panel>
        <Panel title="Latest posts">
          {o.recentPosts.length ? (
            <ul className="divide-y divide-[color:var(--a-line)]">
              {o.recentPosts.map((post) => (
                <li key={post.id} className="flex gap-3 py-3">
                  <Person name={post.profiles?.full_name || 'M'} avatar={post.profiles?.avatar_url ?? null} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-3 text-sm"><span className="font-medium">{post.profiles?.full_name || 'Unknown member'}</span><span className="text-[13px] text-[color:var(--a-mute)]">{post.post_type.replace(/_/g, ' ')}, {format(new Date(post.created_at), 'MMM d, HH:mm')}</span></p>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm">{post.content}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <Empty>No posts yet.</Empty>}
        </Panel>
      </PanelGrid>
    </div>
  );
};

export default AdminOverview;

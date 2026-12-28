import { useMemo, useState } from 'react';
import { addDays, addMonths, format, parseISO, startOfMonth } from 'date-fns';
import { Download, RefreshCw } from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAdminAnalytics, lastDays, type AdminAnalyticsData, type Metric, type SeriesPoint } from '@/hooks/useAdminAnalytics';
import { cn } from '@/lib/utils';
import { BarList, Delta, Empty, Panel, PanelGrid, fmt, pct } from './AdminPanels';
import { AnalyticsError } from './AnalyticsError';
import { buildInsights } from './analyticsInsights';

type RangeId = '7' | '30' | '90' | '365' | 'all' | 'custom';
const RANGES: { id: RangeId; label: string }[] = [
  { id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '90', label: '90 days' },
  { id: '365', label: '12 months' }, { id: 'all', label: 'All time' }, { id: 'custom', label: 'Custom' },
];
const PLATFORM_START = new Date(2025, 9, 1);

const METRICS: { id: Metric; label: string; about: string }[] = [
  { id: 'visits', label: 'Site visits', about: 'Browser sessions on the website' },
  { id: 'signups', label: 'New members', about: 'Accounts created' },
  { id: 'engaged', label: 'Engaged members', about: 'Members who posted, commented, liked, messaged, connected or viewed a profile' },
  { id: 'registrations', label: 'Event registrations', about: 'Sign-ups on event pages' },
  { id: 'applications', label: 'Program applications', about: 'Cohort applications received' },
];
const ACTIVITY: { id: Metric; label: string }[] = [
  { id: 'posts', label: 'Posts' }, { id: 'comments', label: 'Comments' }, { id: 'likes', label: 'Likes' },
  { id: 'messages', label: 'Messages' }, { id: 'connections', label: 'Connection requests' },
  { id: 'profile_views', label: 'Profile views' }, { id: 'companies', label: 'New companies' },
];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

const bucketLabel = (t: string, bucket: AdminAnalyticsData['bucket']) =>
  format(parseISO(t), bucket === 'month' ? 'MMM yyyy' : 'MMM d');

function downloadCsv(d: AdminAnalyticsData, from: Date, to: Date) {
  const cols: Metric[] = [...METRICS.map((m) => m.id), ...ACTIVITY.map((m) => m.id)];
  const rows = [[`${d.bucket}_starting`, ...cols], ...d.series.map((p) => [p.t, ...cols.map((c) => p.v[c] ?? 0)])];
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `platform-analytics-${format(from, 'yyyy-MM-dd')}-to-${format(addDays(to, -1), 'yyyy-MM-dd')}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Sparkline({ points, metric }: { points: SeriesPoint[]; metric: Metric }) {
  const values = points.map((p) => p.v[metric] ?? 0);
  if (values.length < 2) return <div className="h-8" />;
  const max = Math.max(1, ...values);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(2)},${(30 - (v / max) * 28).toFixed(2)}`).join('');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--a-s1)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function TrendTooltip({ active, payload, compare }: { active?: boolean; payload?: { payload: { label: string; cur: number; prev: number | null; prevLabel: string | null } }[]; compare: boolean }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="border border-[color:var(--a-line)] bg-[color:var(--a-panel)] px-3 py-2 text-sm text-[color:var(--a-ink)] shadow-lg">
      <p className="tabular-nums"><strong>{fmt(p.cur)}</strong> <span className="text-[color:var(--a-mute)]">{p.label}</span></p>
      {compare && p.prev !== null && <p className="mt-0.5 tabular-nums">{fmt(p.prev)} <span className="text-[color:var(--a-mute)]">{p.prevLabel}, period before</span></p>}
    </div>
  );
}

function Trend({ d, metric, compare }: { d: AdminAnalyticsData; metric: Metric; compare: boolean }) {
  const [asTable, setAsTable] = useState(false);
  const info = METRICS.find((m) => m.id === metric) ?? METRICS[0];
  const rows = d.series.map((p, i) => {
    const before = d.series_prev[i];
    return {
      label: bucketLabel(p.t, d.bucket), cur: p.v[metric] ?? 0,
      prev: before ? before.v[metric] ?? 0 : null, prevLabel: before ? bucketLabel(before.t, d.bucket) : null,
    };
  });
  const average = rows.length ? rows.reduce((s, r) => s + r.cur, 0) / rows.length : 0;
  const averageText = average >= 10 ? fmt(Math.round(average)) : average.toFixed(1);

  return (
    <section className="admin-panel min-w-0 pt-4 lg:pt-6">
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 lg:px-6">
        <div>
          <h3 className="text-[15px] font-semibold">{info.label} per {d.bucket}</h3>
          <p className="mt-1 text-[13px] text-[color:var(--a-mute)]">{info.about}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[color:var(--a-mute)]">
          <span className="flex items-center gap-2"><i className="h-0.5 w-5 bg-[color:var(--a-s1)]" />This period</span>
          {compare && <span className="flex items-center gap-2"><i className="h-0.5 w-5 bg-[color:var(--a-s2)]" />Period before</span>}
          <button type="button" onClick={() => setAsTable((v) => !v)} className="font-medium text-[color:var(--a-accent)] hover:underline">
            {asTable ? 'Show chart' : 'Show table'}
          </button>
        </div>
      </header>
      {asTable ? (
        <div className="mt-4 max-h-[340px] overflow-auto border-t border-[color:var(--a-line)]">
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 bg-[color:var(--a-panel)] text-left">
              <tr><th className="px-4 py-2 font-medium lg:px-6">Starting</th><th className="px-4 py-2 text-right font-medium">This period</th>
                {compare && <th className="px-4 py-2 text-right font-medium lg:px-6">Period before</th>}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-[color:var(--a-line)]">
                  <td className="px-4 py-2 lg:px-6">{r.label}</td><td className="px-4 py-2 text-right">{fmt(r.cur)}</td>
                  {compare && <td className="px-4 py-2 text-right lg:px-6">{r.prev === null ? '' : fmt(r.prev)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 h-[260px] lg:h-[340px]" role="img" aria-label={`${info.label} per ${d.bucket}, average ${averageText}`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 12, right: 0, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--a-line)" />
              <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={48} tickLine={false} axisLine={{ stroke: 'var(--a-line)' }} tick={{ fontSize: 12, fill: 'var(--a-mute)' }} padding={{ left: 0, right: 24 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={52} tick={{ fontSize: 12, fill: 'var(--a-mute)' }} tickFormatter={(v: number) => fmt(v)} />
              <Tooltip content={<TrendTooltip compare={compare} />} cursor={{ stroke: 'var(--a-mute)', strokeWidth: 1 }} />
              <Area dataKey="cur" type="linear" stroke="none" fill="var(--a-s1)" fillOpacity={0.12} isAnimationActive={false} activeDot={false} />
              {compare && <Line dataKey="prev" type="linear" stroke="var(--a-s2)" strokeWidth={2} dot={false} isAnimationActive={false} activeDot={{ r: 4, stroke: 'var(--a-panel)', strokeWidth: 2, fill: 'var(--a-s2)' }} />}
              <Line dataKey="cur" type="linear" stroke="var(--a-s1)" strokeWidth={2} dot={rows.length === 1} isAnimationActive={false} activeDot={{ r: 5, stroke: 'var(--a-panel)', strokeWidth: 2, fill: 'var(--a-s1)' }} />
              <ReferenceLine y={average} stroke="var(--a-mute)" strokeDasharray="6 4" strokeWidth={1.5} label={{ value: `Average ${averageText}`, position: 'insideTopLeft', fill: 'var(--a-mute)', fontSize: 12 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

const heat = (strength: number) => `color-mix(in srgb, var(--a-s1) ${Math.round(strength * 100)}%, var(--a-panel))`;

function VisitHours({ d }: { d: AdminAnalyticsData }) {
  const [hover, setHover] = useState<string | null>(null);
  const grid = useMemo(() => {
    const m = new Map<string, number>();
    d.visit_hours.forEach(([day, hour, n]) => m.set(`${day}-${hour}`, n));
    return m;
  }, [d.visit_hours]);
  const peak = d.visit_hours.reduce<[number, number, number] | null>((a, b) => (!a || b[2] > a[2] ? b : a), null);
  if (!peak) return <Empty>No visits in this period.</Empty>;
  const [hd, hh] = (hover ?? `${peak[0]}-${peak[1]}`).split('-').map(Number);
  return (
    <div onMouseLeave={() => setHover(null)}>
      <p className="mb-3 text-sm tabular-nums">
        {hover ? '' : 'Busiest: '}{DAYS[hd - 1]}, {hourLabel(hh)} to {hourLabel((hh + 1) % 24)}: <strong>{fmt(grid.get(`${hd}-${hh}`) ?? 0)} visits</strong>
      </p>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: '2.25rem repeat(24, minmax(0, 1fr))' }}>
        {DAYS.map((name, i) => (
          <div key={name} className="contents">
            <span className="flex items-center text-xs text-[color:var(--a-mute)]">{name}</span>
            {Array.from({ length: 24 }, (_, h) => {
              const n = grid.get(`${i + 1}-${h}`) ?? 0;
              return (
                <div key={h} onMouseEnter={() => setHover(`${i + 1}-${h}`)} onClick={() => setHover(`${i + 1}-${h}`)}
                  className="h-7" style={{ background: n ? heat(0.12 + 0.88 * (n / peak[2])) : 'var(--a-track)' }}
                  title={`${name} ${hourLabel(h)}: ${fmt(n)} visits`} />
              );
            })}
          </div>
        ))}
        <span />
        {[0, 6, 12, 18].map((h) => <span key={h} className="col-span-6 text-xs text-[color:var(--a-mute)]">{hourLabel(h)}</span>)}
      </div>
    </div>
  );
}

function Retention({ d }: { d: AdminAnalyticsData }) {
  if (!d.retention.length) return <Empty>No members have joined in the last nine months.</Empty>;
  const thisMonth = startOfMonth(new Date());
  const width = d.retention.reduce((w, r) => {
    let k = 0; const start = parseISO(`${r.cohort}-01`);
    while (addMonths(start, k + 1) <= thisMonth) k += 1;
    return Math.max(w, k + 1);
  }, 1);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-separate border-spacing-[2px] text-sm tabular-nums">
        <thead>
          <tr className="text-left">
            <th className="pr-3 font-medium">Joined</th><th className="pr-3 text-right font-medium">Members</th>
            {Array.from({ length: width }, (_, k) => <th key={k} className="text-center font-medium">{k === 0 ? 'Month 0' : k}</th>)}
          </tr>
        </thead>
        <tbody>
          {d.retention.map((r) => {
            const start = parseISO(`${r.cohort}-01`);
            return (
              <tr key={r.cohort}>
                <td className="whitespace-nowrap pr-3">{format(start, 'MMM yyyy')}</td>
                <td className="pr-3 text-right">{fmt(r.size)}</td>
                {Array.from({ length: width }, (_, k) => {
                  if (addMonths(start, k) > thisMonth) return <td key={k} />;
                  const n = r.months[k] ?? 0; const s = r.size ? n / r.size : 0;
                  return (
                    <td key={k} title={`${n} of ${r.size} active`} className="h-8 text-center"
                      style={{ background: n ? heat(0.18 + 0.5 * Math.min(1, s / 0.4)) : 'var(--a-track)', color: n ? 'var(--a-ink)' : 'var(--a-mute)' }}>
                      {pct(n, r.size)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EmailDelivery({ d }: { d: AdminAnalyticsData }) {
  const parts = [
    { name: 'Sent', n: d.email.sent ?? 0, color: 'var(--a-s1)' },
    { name: 'Failed', n: d.email.failed ?? 0, color: 'var(--a-bad)' },
    { name: 'Skipped, unsubscribed', n: d.email.suppressed ?? 0, color: 'var(--a-mute)' },
  ];
  const total = parts.reduce((s, p) => s + p.n, 0);
  if (!total) return <Empty>No campaign emails went out in this period.</Empty>;
  return (
    <>
      <div className="flex h-5 gap-[2px]">
        {parts.filter((p) => p.n > 0).map((p) => <div key={p.name} title={`${p.name}: ${fmt(p.n)}`} style={{ flexGrow: p.n, flexBasis: 0, minWidth: 3, background: p.color }} />)}
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2">
            <i className="h-2.5 w-2.5 shrink-0" style={{ background: p.color }} />
            <span>{p.name}</span>
            <span className="ml-auto tabular-nums">{fmt(p.n)}</span>
            <span className="w-12 text-right tabular-nums text-[color:var(--a-mute)]">{pct(p.n, total)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

const INSIGHT_MARK = { good: ['▲', '--a-good'], bad: ['!', '--a-bad'], info: ['•', '--a-accent'] } as const;

const AdminAnalytics = () => {
  const [range, setRange] = useState<RangeId>('30');
  const [custom, setCustom] = useState(() => {
    const { from, to } = lastDays(30);
    return { from: format(from, 'yyyy-MM-dd'), to: format(addDays(to, -1), 'yyyy-MM-dd') };
  });
  const [metric, setMetric] = useState<Metric>('visits');

  const customValid = !!custom.from && !!custom.to && custom.from <= custom.to;
  const { from, to } = useMemo(() => {
    if (range === 'all') return { from: PLATFORM_START, to: lastDays(1).to };
    if (range !== 'custom') return lastDays(Number(range));
    if (!customValid) return lastDays(30);
    return { from: parseISO(custom.from), to: addDays(parseISO(custom.to), 1) };
  }, [range, custom, customValid]);
  const { data: d, error, isFetching, isPlaceholderData, refetch } = useAdminAnalytics(from, to);
  const compare = range !== 'all';
  const insights = useMemo(() => (d ? buildInsights(d, compare) : []), [d, compare]);

  const toolbar = (
    <div className="admin-panel flex flex-wrap items-stretch">
      <div role="group" aria-label="Period" className="flex min-w-0 flex-wrap">
        {RANGES.map((r) => (
          <button key={r.id} type="button" onClick={() => setRange(r.id)} aria-pressed={range === r.id}
            className={cn('h-12 px-4 text-sm text-[color:var(--a-mute)] hover:bg-[color:var(--a-hover)] hover:text-[color:var(--a-ink)]',
              range === r.id && 'bg-[color:var(--a-hover)] font-semibold text-[color:var(--a-ink)] shadow-[inset_0_-3px_0_0_var(--a-accent)]')}>
            {r.label}
          </button>
        ))}
      </div>
      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-1.5 text-sm">
          <input type="date" aria-label="From" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="h-9 border px-2" />
          <span className="text-[color:var(--a-mute)]">to</span>
          <input type="date" aria-label="To" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="h-9 border px-2" />
          {!customValid && <span className="text-[color:var(--a-bad)]">Pick a start date before the end date.</span>}
        </div>
      )}
      <div className="ml-auto flex items-center">
        <button type="button" onClick={() => refetch()} className="admin-icon-button h-12 w-12" aria-label="Refresh"><RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /></button>
        <button type="button" disabled={!d || isPlaceholderData} onClick={() => d && downloadCsv(d, from, to)} className="flex h-12 items-center gap-2 px-4 text-sm font-medium hover:bg-[color:var(--a-hover)] disabled:opacity-50 lg:pr-6">
          <Download className="h-4 w-4" />Export CSV
        </button>
      </div>
    </div>
  );

  if (!d) {
    return (
      <PanelGrid>
        {toolbar}
        {error ? <AnalyticsError error={error} onRetry={() => refetch()} /> : (
          <div className="flex h-64 items-center justify-center" role="status" aria-label="Loading analytics"><RefreshCw className="h-6 w-6 animate-spin text-[color:var(--a-accent)]" /></div>
        )}
      </PanelGrid>
    );
  }

  const total = (m: Metric) => d.totals[m] ?? { cur: 0, prev: 0 };
  const n = d.new_members;
  const conversion = { cur: total('visits').cur ? total('signups').cur / total('visits').cur : 0, prev: total('visits').prev ? total('signups').prev / total('visits').prev : 0 };
  const apiCost = d.api.reduce((s, a) => s + a.cost, 0);

  return (
    <div className={cn(isPlaceholderData && 'opacity-60')} aria-busy={isFetching}>
      <PanelGrid>{toolbar}{error && <AnalyticsError error={error} onRetry={() => refetch()} />}</PanelGrid>

      <PanelGrid className="grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {METRICS.map((m) => (
          <button key={m.id} type="button" onClick={() => setMetric(m.id)} aria-pressed={metric === m.id}
            className={cn('admin-panel min-w-0 p-4 text-left hover:bg-[color:var(--a-hover)] lg:px-6 lg:py-5', metric === m.id && 'relative z-[1] !shadow-[inset_0_3px_0_0_var(--a-accent),0_0_0_1px_var(--a-line)]')}>
            <span className="block truncate text-[13px] text-[color:var(--a-mute)]">{m.label}</span>
            <span className="mt-1 block text-[28px] font-semibold leading-tight tabular-nums">{fmt(total(m.id).cur)}</span>
            <span className="mt-1 block truncate text-[13px]">{compare ? <Delta {...total(m.id)} /> : <span className="text-[color:var(--a-mute)]">All time</span>}</span>
            <span className="mt-3 block"><Sparkline points={d.series} metric={m.id} /></span>
          </button>
        ))}
        <div className="admin-panel min-w-0 p-4 lg:px-6 lg:py-5">
          <span className="block truncate text-[13px] text-[color:var(--a-mute)]">Visits to members</span>
          <span className="mt-1 block text-[28px] font-semibold leading-tight tabular-nums">{(conversion.cur * 100).toFixed(1)}%</span>
          {compare && <span className="mt-1 block text-[13px] text-[color:var(--a-mute)]">{(conversion.prev * 100).toFixed(1)}% in the period before</span>}
        </div>
      </PanelGrid>

      <PanelGrid><Trend d={d} metric={metric} compare={compare} /></PanelGrid>

      <PanelGrid className="lg:grid-cols-2 2xl:grid-cols-3">
        <Panel title="What stands out">
          {insights.length ? (
            <ul className="space-y-3 text-sm leading-relaxed">
              {insights.map((i) => (
                <li key={i.text} className="flex gap-3">
                  <span aria-hidden="true" className="w-3 shrink-0 text-center font-semibold" style={{ color: `var(${INSIGHT_MARK[i.tone][1]})` }}>{INSIGHT_MARK[i.tone][0]}</span>
                  {i.text}
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing unusual in this period.</Empty>}
        </Panel>
        <Panel title="What new members do" note={`${fmt(n.joined)} joined in this period. Each bar is the share of them, up to today.`}>
          {n.joined ? (
            <BarList max={n.joined} rows={[
              { name: 'Came back after the first day', value: n.came_back },
              { name: 'Posted, messaged or connected', value: n.took_action },
              { name: 'Added a photo, bio or location', value: n.filled_profile },
              { name: 'Has an accepted connection', value: n.connected },
            ].map((r) => ({ ...r, label: pct(r.value, n.joined), hint: `${fmt(r.value)} of ${fmt(n.joined)}` }))} />
          ) : <Empty>Nobody joined in this period.</Empty>}
        </Panel>
        <Panel title="When people visit" note="By weekday and hour, in your time zone." className="lg:col-span-2 2xl:col-span-1"><VisitHours d={d} /></Panel>
      </PanelGrid>

      <PanelGrid className="xl:grid-cols-[3fr_2fr]">
        <Panel title="Do members stay active?" note="Share of each month's new members who did something on the platform, by months since joining. Always the last nine months."><Retention d={d} /></Panel>
        <Panel title="Engagement by role" note="Members who did something in this period, out of everyone with that role.">
          {d.roles.length ? (
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-left"><th className="pb-2 font-medium">Role</th><th className="pb-2 text-right font-medium">Members</th><th className="pb-2 text-right font-medium">Engaged</th><th className="pb-2 text-right font-medium">Share</th></tr></thead>
              <tbody>{d.roles.map((r) => (
                <tr key={r.role} className="border-t border-[color:var(--a-line)]"><td className="py-2 capitalize">{r.role}</td><td className="py-2 text-right">{fmt(r.members)}</td><td className="py-2 text-right">{fmt(r.engaged)}</td><td className="py-2 text-right">{pct(r.engaged, r.members)}</td></tr>
              ))}</tbody>
            </table>
          ) : <Empty>No roles assigned yet.</Empty>}
        </Panel>
      </PanelGrid>

      <PanelGrid className="md:grid-cols-2 2xl:grid-cols-4">
        <Panel title="Activity by type">
          <table className="w-full text-sm tabular-nums">
            <tbody>{ACTIVITY.map((a) => (
              <tr key={a.id} className="border-t border-[color:var(--a-line)] first:border-0"><td className="py-2">{a.label}</td><td className="py-2 text-right">{fmt(total(a.id).cur)}</td>
                {compare && <td className="py-2 pl-3 text-right text-[13px] text-[color:var(--a-mute)]">{fmt(total(a.id).prev)} before</td>}</tr>
            ))}</tbody>
          </table>
        </Panel>
        <Panel title="Events with most registrations">
          {d.top_events.length ? <BarList rows={d.top_events.map((e) => ({ name: e.name, value: e.n, hint: e.name }))} /> : <Empty>No registrations in this period.</Empty>}
        </Panel>
        <Panel title="Campaign email delivery"><EmailDelivery d={d} /></Panel>
        <Panel title="AI and API spending" note={`$${apiCost.toFixed(2)} estimated, and ${fmt(d.credits_used)} AI credits used by members.`}>
          {d.api.length ? (
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-left"><th className="pb-2 font-medium">Service</th><th className="pb-2 text-right font-medium">Calls</th><th className="pb-2 text-right font-medium">Cost</th></tr></thead>
              <tbody>{d.api.slice(0, 7).map((a) => (
                <tr key={a.name} className="border-t border-[color:var(--a-line)]"><td className="py-2 capitalize">{a.name.replace(/[_-]/g, ' ')}</td><td className="py-2 text-right">{fmt(a.calls)}</td><td className="py-2 text-right">${a.cost.toFixed(2)}</td></tr>
              ))}</tbody>
            </table>
          ) : <Empty>No API calls in this period.</Empty>}
        </Panel>
      </PanelGrid>

      <PanelGrid className="md:grid-cols-2">
        <Panel title="Startups by industry" note={`${fmt(d.companies_total)} companies on the platform, all time.`}>
          {d.industries.length ? <BarList rows={d.industries.map((r) => ({ name: r.name, value: r.n }))} /> : <Empty>No company has set an industry.</Empty>}
        </Panel>
        <Panel title="Startups by location" note="As written on each company profile, all time.">
          {d.locations.length ? <BarList rows={d.locations.map((r) => ({ name: r.name, value: r.n }))} /> : <Empty>No company has set a location.</Empty>}
        </Panel>
      </PanelGrid>
    </div>
  );
};

export default AdminAnalytics;

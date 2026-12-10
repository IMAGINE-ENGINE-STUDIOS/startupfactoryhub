import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  ExternalLink,
  Landmark,
  LineChart as LineChartIcon,
  Loader2,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Cpu,
  HandCoins,
  Merge,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { FlowCard, FlowSectionTitle } from './FlowPanel';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Types — mirror the kalshi-intelligence edge function response
// ---------------------------------------------------------------------------

type PredictionKind =
  | 'fundraising'
  | 'ipo'
  | 'mna'
  | 'leadership'
  | 'product'
  | 'ai'
  | 'company';

type PredictionEntity = 'investment' | 'startup' | 'tech';

interface GeniusForecast {
  probability: number;
  reason: string;
  generated_at: string;
}

interface PredictionRow {
  market_ticker: string;
  event_ticker: string;
  series_ticker: string;
  company: string;
  question: string;
  probability: number;
  change24: number | null;
  volume: number;
  volume24h: number;
  openInterest: number;
  closeTime: string | null;
  kind: PredictionKind;
  entity: PredictionEntity;
  genius: GeniusForecast | null;
}

interface CoverageItem {
  id: string;
  question: string;
  category: string;
  resolves_by: string;
  resolution_source: string;
  genius: GeniusForecast | null;
}

interface BoardData {
  updated_at: string;
  featured: PredictionRow | null;
  movers: PredictionRow[];
  predictions: PredictionRow[];
  genius_coverage: CoverageItem[];
}

interface DetailData {
  event: {
    title: string;
    sub_title: string;
    settlement_sources: { name: string; url: string }[];
  };
  markets: PredictionRow[];
  rules_primary: string;
  history: { ts: number; close: number }[];
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const pct = (p: number) => `${Math.round(p * 100)}%`;

function fmtVolume(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return `${Math.round(v)}`;
}

function fmtClose(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function timeAgo(iso: string, now: number): string {
  const secs = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (secs < 5) return 'just now';
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  return `${mins}m ago`;
}

const KIND_META: Record<PredictionKind, { label: string; icon: typeof Rocket }> = {
  ipo: { label: 'IPO', icon: Rocket },
  fundraising: { label: 'Fundraising', icon: HandCoins },
  mna: { label: 'M&A', icon: Merge },
  ai: { label: 'AI', icon: Cpu },
  leadership: { label: 'Leadership', icon: Users },
  product: { label: 'Product launch', icon: Sparkles },
  company: { label: 'Company', icon: Building2 },
};

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function ChangeChip({ change, className }: { change: number | null; className?: string }) {
  if (change === null) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-mono text-muted-foreground',
          className,
        )}
      >
        —
      </span>
    );
  }
  const up = change >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-mono font-semibold',
        up
          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
          : 'border-rose-400/40 bg-rose-500/10 text-rose-300',
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {up ? '+' : ''}
      {change.toFixed(1)} pts
    </span>
  );
}

function ProbabilityBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
      <div
        className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-all duration-700"
        style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }}
      />
    </div>
  );
}

/** Genius vs Kalshi delta, in percentage points. Neutral when under 1 pt. */
function GeniusDelta({ genius, kalshi }: { genius: number; kalshi: number }) {
  const pts = Math.round((genius - kalshi) * 100);
  if (Math.abs(pts) < 1) {
    return <span className="text-muted-foreground">in line with market</span>;
  }
  return (
    <span className={pts > 0 ? 'text-cyan-300' : 'text-cyan-300/70'}>
      {pts > 0 ? `+${pts}` : `−${Math.abs(pts)}`} pts vs market
    </span>
  );
}

/** Compact "Genius NN%" line for list rows — renders only when a forecast exists. */
function GeniusLine({ row }: { row: PredictionRow }) {
  if (!row.genius) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
      <span className="inline-flex items-center gap-1 uppercase tracking-wider text-cyan-300">
        <Sparkles className="h-3 w-3" /> Genius
      </span>
      <span className="text-sm font-bold text-cyan-300">{pct(row.genius.probability)}</span>
      <GeniusDelta genius={row.genius.probability} kalshi={row.probability} />
    </div>
  );
}

function Sparkline({ history }: { history: { ts: number; close: number }[] }) {
  const points = useMemo(() => {
    const closes = history.map((h) => h.close).filter((c) => c > 0);
    if (closes.length < 2) return null;
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const range = max - min || 1;
    const w = 560;
    const h = 120;
    const step = w / (closes.length - 1);
    return closes
      .map((c, i) => `${(i * step).toFixed(1)},${(h - 8 - ((c - min) / range) * (h - 16)).toFixed(1)}`)
      .join(' ');
  }, [history]);

  if (!points) return null;
  return (
    <svg viewBox="0 0 560 120" className="w-full" role="img" aria-label="Probability history">
      <defs>
        <linearGradient id="sparkStroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="55%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <polyline
        points={points}
        fill="none"
        stroke="url(#sparkStroke)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-gradient-to-r from-white/[0.04] via-white/[0.09] to-white/[0.04] bg-[length:200%_100%]',
        className,
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

type FilterKey =
  | 'all'
  | 'startup'
  | 'ai'
  | 'tech'
  | 'investment'
  | 'ipo'
  | 'fundraising'
  | 'mna'
  | 'leadership'
  | 'product';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All signals' },
  { key: 'startup', label: 'Startups' },
  { key: 'ai', label: 'AI' },
  { key: 'tech', label: 'Tech companies' },
  { key: 'investment', label: 'Investment firms' },
  { key: 'ipo', label: 'IPOs' },
  { key: 'fundraising', label: 'Fundraising' },
  { key: 'mna', label: 'M&A' },
  { key: 'leadership', label: 'Leadership' },
  { key: 'product', label: 'Product launches' },
];

function matchesFilter(row: PredictionRow, filter: FilterKey): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'startup':
      return row.entity === 'startup';
    case 'tech':
      return row.entity === 'tech';
    case 'investment':
      return row.entity === 'investment';
    default:
      return row.kind === filter;
  }
}

export default function PredictiveBoard() {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<PredictionRow | null>(null);
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const inFlight = useRef(false);

  const loadBoard = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const { data, error: fnError } = await supabase.functions.invoke('kalshi-intelligence', {
        body: { view: 'board' },
      });
      if (fnError || !data || data.error) throw new Error('board failed');
      setBoard(data as BoardData);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    loadBoard();
    const id = setInterval(loadBoard, 60_000);
    return () => clearInterval(id);
  }, [loadBoard]);

  // Local 1s ticker for the "Updated Xs ago" label.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const openDetail = useCallback(async (row: PredictionRow) => {
    setSelected(row);
    setDetail(null);
    setDetailLoading(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('kalshi-intelligence', {
        body: { view: 'detail', event_ticker: row.event_ticker },
      });
      if (fnError || !data || data.error) throw new Error('detail failed');
      setDetail(data as DetailData);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const companiesTracked = useMemo(() => {
    if (!board) return 0;
    return new Set(board.predictions.map((p) => p.company)).size;
  }, [board]);

  const visible = useMemo(() => {
    if (!board) return [];
    const q = query.trim().toLowerCase();
    return board.predictions.filter((row) => {
      if (!matchesFilter(row, filter)) return false;
      if (!q) return true;
      return (
        row.company.toLowerCase().includes(q) ||
        row.question.toLowerCase().includes(q)
      );
    });
  }, [board, filter, query]);

  const featured = board?.featured ?? null;
  const FeaturedIcon = featured ? KIND_META[featured.kind].icon : Sparkles;

  // Genius forecast for the open detail sheet: prefer the detail payload's
  // own market row, fall back to the board row the user clicked.
  const detailMarket = detail?.markets.find(
    (m) => m.market_ticker === selected?.market_ticker,
  );
  const detailGenius = detailMarket?.genius ?? selected?.genius ?? null;
  const detailKalshi = detailMarket?.probability ?? selected?.probability ?? 0;

  return (
    <div className="space-y-6">
      {/* ---------- Header ---------- */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
            Predictive Intelligence
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Live
            {board && (
              <span className="normal-case tracking-normal text-emerald-200/70">
                · Updated {timeAgo(board.updated_at, now)}
              </span>
            )}
          </span>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Live prediction-market signals on IPOs, fundraising, exits and the tech
          companies shaping what gets built next.
        </p>
        {board && (
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground/80">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-violet-300" />
              {board.predictions.length} predictions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-cyan-300" />
              {companiesTracked} companies tracked
            </span>
            <span className="inline-flex items-center gap-3 normal-case tracking-normal">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-400" />
                Kalshi · market
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Genius · our AI
              </span>
            </span>
          </div>
        )}
      </div>

      {/* ---------- Loading ---------- */}
      {loading && !board && (
        <div className="space-y-4">
          <Shimmer className="h-44" />
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <Shimmer key={i} className="h-9 w-32 shrink-0 rounded-full" />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Shimmer key={i} className="h-28" />
            ))}
          </div>
        </div>
      )}

      {/* ---------- Error ---------- */}
      {!loading && error && !board && (
        <FlowCard className="py-10 text-center">
          <LineChartIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">
            Live prediction data is unavailable right now.
          </p>
          <Button
            onClick={() => {
              setLoading(true);
              loadBoard();
            }}
            className="mt-4 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 text-white hover:opacity-90"
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </FlowCard>
      )}

      {board && (
        <>
          {/* ---------- Top signal (featured) ---------- */}
          {featured && (
            <section className="space-y-2">
              <FlowSectionTitle>// Top signal</FlowSectionTitle>
              <FlowCard
                interactive
                onClick={() => openDetail(featured)}
                className="relative overflow-hidden p-5 sm:p-6"
              >
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-600/25 blur-3xl" />
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-violet-200">
                        <FeaturedIcon className="h-3 w-3" />
                        {KIND_META[featured.kind].label}
                      </span>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                        {featured.company}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold leading-snug sm:text-xl">
                      {featured.question}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <TrendingUp className="h-3.5 w-3.5" /> Volume {fmtVolume(featured.volume)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" /> Closes {fmtClose(featured.closeTime)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-violet-300">
                      Kalshi · market
                    </div>
                    <div className="mt-1 text-6xl font-black leading-none tracking-tight text-violet-300">
                      {pct(featured.probability)}
                    </div>
                    <div className="mt-2 flex items-center gap-2 sm:justify-end">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                        Implied probability
                      </span>
                      <ChangeChip change={featured.change24} />
                    </div>
                  </div>
                </div>
                <div className="relative mt-4">
                  <ProbabilityBar value={featured.probability} />
                </div>
                {featured.genius && (
                  <div className="relative mt-4 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.06] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300">
                        <Sparkles className="h-3.5 w-3.5" /> Genius · our AI
                      </span>
                      <span className="text-3xl font-black leading-none text-cyan-300">
                        {pct(featured.genius.probability)}
                      </span>
                      <span className="text-[11px] font-mono">
                        <GeniusDelta
                          genius={featured.genius.probability}
                          kalshi={featured.probability}
                        />
                      </span>
                    </div>
                    <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">
                      “{featured.genius.reason}”
                    </p>
                    <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/60">
                      Genius forecast · {fmtTime(featured.genius.generated_at)}
                    </p>
                  </div>
                )}
              </FlowCard>
            </section>
          )}

          {/* ---------- Biggest moves ---------- */}
          {board.movers.length > 0 && (
            <section className="space-y-2">
              <FlowSectionTitle>// Biggest moves</FlowSectionTitle>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {board.movers.map((m) => (
                  <button
                    key={m.market_ticker}
                    type="button"
                    onClick={() => openDetail(m)}
                    className="group shrink-0 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left backdrop-blur-xl transition-all hover:border-violet-400/40 hover:bg-white/[0.08] hover:shadow-[0_0_20px_-6px_hsl(var(--primary)/0.6)]"
                  >
                    <div className="max-w-[180px] truncate text-xs font-semibold">
                      {m.company}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-base font-bold text-violet-200">{pct(m.probability)}</span>
                      <ChangeChip change={m.change24} />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* ---------- Filters + search ---------- */}
          <section className="space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider transition-all',
                      filter === f.key
                        ? 'border-violet-400/50 bg-gradient-to-r from-indigo-500/25 via-violet-500/25 to-cyan-500/25 text-foreground shadow-[0_0_16px_-4px_hsl(var(--primary)/0.7)]'
                        : 'border-white/10 bg-white/5 text-muted-foreground hover:border-white/25 hover:text-foreground',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full lg:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a company or question…"
                  className="h-9 border-white/10 bg-white/5 pl-9 backdrop-blur-xl focus-visible:ring-violet-500/40"
                />
              </div>
            </div>

            {/* ---------- Main list ---------- */}
            {visible.length === 0 ? (
              <FlowCard className="py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No live predictions match this view right now.
                </p>
              </FlowCard>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {visible.map((row) => {
                  const KindIcon = KIND_META[row.kind].icon;
                  return (
                    <FlowCard
                      key={row.market_ticker}
                      interactive
                      onClick={() => openDetail(row)}
                      className="group p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold tracking-tight">
                              {row.company}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider text-muted-foreground">
                              <KindIcon className="h-2.5 w-2.5" />
                              {KIND_META[row.kind].label}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
                            {row.question}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-3xl font-black leading-none text-violet-300">
                            {pct(row.probability)}
                          </div>
                          <div className="mt-1.5">
                            <ChangeChip change={row.change24} />
                          </div>
                        </div>
                      </div>
                      <div className="mt-3">
                        <ProbabilityBar value={row.probability} />
                      </div>
                      <GeniusLine row={row} />
                      <div className="mt-3 flex items-center gap-4 text-[11px] font-mono uppercase tracking-wider text-muted-foreground/80">
                        <span className="inline-flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" /> {fmtVolume(row.volume)} vol
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" /> {fmtClose(row.closeTime)}
                        </span>
                      </div>
                    </FlowCard>
                  );
                })}
              </div>
            )}
          </section>

          {/* ---------- Only on Genius: our own coverage ---------- */}
          {(board.genius_coverage?.length ?? 0) > 0 && (
            <section className="space-y-3">
              <div className="space-y-1">
                <FlowSectionTitle>// Only on Genius</FlowSectionTitle>
                <p className="text-sm text-muted-foreground">
                  Coverage Kalshi doesn't have — our questions on the global
                  startup ecosystem, scored against outcomes.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {board.genius_coverage.map((item) => (
                  <FlowCard key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider text-cyan-200">
                          <Sparkles className="h-2.5 w-2.5" />
                          {item.category}
                        </span>
                        <p className="mt-2 text-[15px] font-semibold leading-snug">
                          {item.question}
                        </p>
                      </div>
                      {item.genius && (
                        <div className="shrink-0 text-4xl font-black leading-none text-cyan-300">
                          {pct(item.genius.probability)}
                        </div>
                      )}
                    </div>
                    {item.genius ? (
                      <p className="mt-2 text-[13px] italic leading-relaxed text-muted-foreground">
                        “{item.genius.reason}”
                      </p>
                    ) : (
                      <p className="mt-2 text-[13px] text-muted-foreground/70">
                        Estimate pending
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-muted-foreground/80">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" /> Resolves by {fmtClose(item.resolves_by)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Landmark className="h-3 w-3" /> Checked against {item.resolution_source}
                      </span>
                    </div>
                  </FlowCard>
                ))}
              </div>
            </section>
          )}

          <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground/60">
            Kalshi % = market-implied probability from Kalshi public data. Genius % =
            Startup Factory Hub's own AI estimate, published so its accuracy can be
            measured over time. Neither is investment advice. No trading is offered here.
          </p>
        </>
      )}

      {/* ---------- Detail sheet ---------- */}
      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto border-white/10 bg-background/95 backdrop-blur-xl sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader className="text-left">
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-violet-200">
                    {KIND_META[selected.kind].label}
                  </span>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                    {selected.company}
                  </span>
                </div>
                <SheetTitle className="text-lg leading-snug">
                  {detail?.event.title || selected.question}
                </SheetTitle>
                {detail?.event.sub_title && (
                  <p className="text-sm text-muted-foreground">{detail.event.sub_title}</p>
                )}
              </SheetHeader>

              {detailLoading && (
                <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading live detail…
                </div>
              )}

              {!detailLoading && detail && (
                <div className="space-y-6 pt-4">
                  {detail.history.length >= 2 && (
                    <section className="space-y-2">
                      <FlowSectionTitle>Probability · last 90 days</FlowSectionTitle>
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                        <Sparkline history={detail.history} />
                      </div>
                    </section>
                  )}

                  <section className="space-y-2">
                    <FlowSectionTitle>Outcomes</FlowSectionTitle>
                    <div className="space-y-2">
                      {detail.markets.map((m) => (
                        <div
                          key={m.market_ticker}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{m.company}</div>
                            <div className="mt-0.5 flex items-center gap-3 text-[11px] font-mono uppercase tracking-wider text-muted-foreground/80">
                              <span>{fmtVolume(m.volume)} vol</span>
                              <span>Closes {fmtClose(m.closeTime)}</span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <ChangeChip change={m.change24} />
                            <span className="text-xl font-black text-violet-200">{pct(m.probability)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {detailGenius && (
                    <section className="space-y-2">
                      <FlowSectionTitle>Genius forecast</FlowSectionTitle>
                      <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/[0.06] px-4 py-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-4xl font-black leading-none text-cyan-300">
                            {pct(detailGenius.probability)}
                          </span>
                          <span className="text-[11px] font-mono">
                            <GeniusDelta genius={detailGenius.probability} kalshi={detailKalshi} />
                          </span>
                        </div>
                        <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">
                          “{detailGenius.reason}”
                        </p>
                        <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/60">
                          Genius forecast · {fmtTime(detailGenius.generated_at)}
                        </p>
                      </div>
                    </section>
                  )}

                  {detail.rules_primary && (
                    <section className="space-y-2">
                      <FlowSectionTitle>How this resolves</FlowSectionTitle>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {detail.rules_primary}
                      </p>
                    </section>
                  )}

                  {detail.event.settlement_sources.length > 0 && (
                    <section className="space-y-2">
                      <FlowSectionTitle>Settlement sources</FlowSectionTitle>
                      <div className="flex flex-wrap gap-1.5">
                        {detail.event.settlement_sources.map((s) => (
                          <a
                            key={`${s.name}-${s.url}`}
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-muted-foreground transition-all hover:border-cyan-400/40 hover:text-foreground"
                          >
                            <Landmark className="h-3 w-3" />
                            {s.name}
                          </a>
                        ))}
                      </div>
                    </section>
                  )}

                  <a
                    href={`https://kalshi.com/markets/${selected.series_ticker.toLowerCase()}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 transition-colors hover:text-cyan-200"
                  >
                    View on Kalshi <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {!detailLoading && !detail && (
                <p className="py-10 text-sm text-muted-foreground">
                  Live detail is unavailable for this prediction right now.
                </p>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

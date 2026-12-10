import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CalendarClock,
  Check,
  Coins,
  Cpu,
  HandCoins,
  HeartPulse,
  Landmark,
  LineChart as LineChartIcon,
  Loader2,
  MapPin,
  Merge,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Sprout,
  Tags,
  Users,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { FlowCard, FlowSectionTitle } from './FlowPanel';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Types — mirror the genius-predictions edge function responses and the
// prediction_votes / prediction_vote_stats tables (migration
// 20261210000000_genius_predictions.sql)
// ---------------------------------------------------------------------------

interface GeniusForecast {
  probability: number;
  reason: string;
  generated_at: string;
}

interface QuestionItem {
  id: string;
  question: string;
  category: string;
  region: string;
  resolves_by: string;
  resolution_source: string;
  genius: GeniusForecast | null;
}

interface BoardData {
  updated_at: string;
  featured: QuestionItem | null;
  questions: QuestionItem[];
}

interface VoteStat {
  votes: number; // vote rows on the question
  forecasters: number; // distinct members who voted
  totalStaked: number; // Global Credits staked across all votes
  weighted: number; // stake-weighted community probability, 0..100
}

interface MyVote {
  probability: number;
  stake: number; // Global Credits this member has staked on the question
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const pct = (p: number) => `${Math.round(p * 100)}%`;

function fmtDate(iso: string | null): string {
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
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const REGION_ORDER = ['Global', 'USA', 'LATAM', 'Europe', 'UK', 'Asia', 'Emirates'];

const CATEGORY_ICONS: Record<string, typeof Rocket> = {
  'Fundraising climate': HandCoins,
  'IPO window': Rocket,
  'AI startups': Cpu,
  'Venture firms': Landmark,
  Exits: Merge,
  Unicorns: Sparkles,
  Ecosystem: Sprout,
  'Seed stage': Sprout,
  Fintech: Coins,
  Healthtech: HeartPulse,
};

function categoryIcon(category: string): typeof Rocket {
  return CATEGORY_ICONS[category] ?? Sparkles;
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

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

function CategoryChip({ category }: { category: string }) {
  const Icon = categoryIcon(category);
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-200">
      <Icon className="h-3 w-3" />
      {category}
    </span>
  );
}

function RegionChip({ region }: { region: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
      <MapPin className="h-3 w-3" />
      {region}
    </span>
  );
}

function fmtCredits(n: number): string {
  return String(Number(n.toFixed(2)));
}

function CommunityLine({ stat }: { stat?: VoteStat }) {
  if (!stat || stat.forecasters === 0) return null;
  return (
    <p className="inline-flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground/90">
      <Users className="h-3 w-3 text-cyan-300/80" />
      Community {Math.round(stat.weighted)}% · {stat.forecasters}{' '}
      {stat.forecasters === 1 ? 'forecaster' : 'forecasters'}
      {stat.totalStaked > 0 && (
        <>
          {' '}· <Coins className="h-3 w-3 text-cyan-300/80" />{' '}
          {fmtCredits(stat.totalStaked)} staked
        </>
      )}
    </p>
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
// Voting — "Your call": a 0–100 slider, an optional Global Credit stake,
// and one submit. EVERY vote write goes through the genius-predictions
// function's stake view (the auditable path): the function verifies the
// caller, charges any added stake via ai_credits_consume, records the vote
// and refunds the charge if the vote cannot be recorded. Stakes only ever
// increase — there is no withdrawal — and credits live and are spent only
// inside the platform.
// ---------------------------------------------------------------------------

interface VoteControlProps {
  questionId: string;
  userId: string | null;
  myVote: number | null;
  myStake: number;
  balance: number | null;
  stat?: VoteStat;
  onSaved: (
    questionId: string,
    probability: number,
    stakeTotal: number,
    newBalance: number | null,
    stat: VoteStat | null,
  ) => void;
}

function VoteControl({
  questionId,
  userId,
  myVote,
  myStake,
  balance,
  stat,
  onSaved,
}: VoteControlProps) {
  const [draft, setDraft] = useState<number>(myVote ?? 50);
  const [stakeDraft, setStakeDraft] = useState<string>('0');
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Preload / resync the slider when the member's stored vote arrives.
  useEffect(() => {
    if (myVote !== null) setDraft(myVote);
  }, [myVote]);

  const additional = (() => {
    const n = parseInt(stakeDraft, 10);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  })();

  const nothingToSubmit =
    myVote !== null && myVote === draft && additional === 0;

  const save = async () => {
    if (!userId || saving || nothingToSubmit) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        'genius-predictions',
        {
          body: {
            view: 'stake',
            question_id: questionId,
            probability: draft,
            stake: additional,
          },
        },
      );
      if (fnError) {
        // Surface the function's own honest message when it sent one
        // (e.g. not enough credits, stake cap reached).
        let msg = 'Your vote could not be saved — please try again.';
        try {
          const ctx = (fnError as any)?.context;
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.json();
            if (parsed && typeof parsed.error === 'string') msg = parsed.error;
          }
        } catch {
          // Keep the generic message.
        }
        setErrorMsg(msg);
        return;
      }
      if (!data || data.error || !data.vote) {
        setErrorMsg(
          typeof data?.error === 'string'
            ? data.error
            : 'Your vote could not be saved — please try again.',
        );
        return;
      }
      const statRow = data.stats;
      const nextStat: VoteStat | null = statRow
        ? {
            votes: Number(statRow.vote_count) || 0,
            forecasters: Number(statRow.forecaster_count) || 0,
            totalStaked: Number(statRow.total_staked) || 0,
            weighted: parseFloat(statRow.weighted_probability) || 0,
          }
        : null;
      onSaved(
        questionId,
        Number(data.vote.probability),
        Number(data.vote.stake_credits) || 0,
        typeof data.balance === 'number' ? data.balance : null,
        nextStat,
      );
      setStakeDraft('0');
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } catch {
      setErrorMsg('Your vote could not be saved — please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="mt-3 space-y-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
          Your call
        </span>
        <span className="text-sm font-bold text-cyan-200">{draft}%</span>
      </div>
      {userId ? (
        <>
          <Slider
            value={[draft]}
            min={0}
            max={100}
            step={1}
            onValueChange={(v) => setDraft(v[0] ?? 50)}
            className="[&_[data-radix-slider-range]]:bg-cyan-400 [&_[data-radix-slider-thumb]]:border-cyan-300"
            aria-label="Your probability estimate"
          />
          <div className="space-y-1.5 text-[11px] text-muted-foreground/85">
            <div className="flex items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <Coins className="h-3.5 w-3.5 text-cyan-300/80" />
                Add stake
              </span>
              <Input
                type="number"
                min={0}
                step={1}
                value={stakeDraft}
                onChange={(e) => setStakeDraft(e.target.value)}
                className="h-8 w-full min-w-0 flex-1 border-white/10 bg-white/5 px-2 text-right text-xs focus-visible:ring-cyan-500/40 sm:h-7 sm:w-20 sm:flex-none"
                aria-label="Additional credits to stake"
              />
              <span className="shrink-0">credits</span>
            </div>
            {(balance !== null || myStake > 0) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {balance !== null && <span>Balance {fmtCredits(balance)}</span>}
                {myStake > 0 && (
                  <span className="text-cyan-200/90">
                    You have {fmtCredits(myStake)} staked here
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CommunityLine stat={stat} />
            <Button
              size="sm"
              onClick={save}
              disabled={saving || nothingToSubmit}
              className="h-7 shrink-0 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-3 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : savedFlash ? (
                <Check className="mr-1.5 h-3.5 w-3.5" />
              ) : null}
              {savedFlash
                ? 'Saved'
                : additional > 0
                  ? `Stake ${additional} & ${myVote !== null ? 'update' : 'vote'}`
                  : myVote !== null
                    ? 'Update vote'
                    : 'Vote'}
            </Button>
          </div>
          <p className="text-[10px] leading-relaxed text-muted-foreground/60">
            Stakes only increase — they stay on your call until the question
            resolves. Credits are spent only inside Startup Factory Hub. They
            are never exchanged for money.
          </p>
          {errorMsg && <p className="text-[11px] text-rose-300">{errorMsg}</p>}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CommunityLine stat={stat} />
          <span className="text-[11px] text-muted-foreground/70">
            Sign in to cast your call
          </span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

export default function PredictiveBoard() {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<QuestionItem | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [myVotes, setMyVotes] = useState<Record<string, MyVote>>({});
  const [balance, setBalance] = useState<number | null>(null);
  const [stats, setStats] = useState<Record<string, VoteStat>>({});
  const inFlight = useRef(false);

  const loadBoard = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const { data, error: fnError } = await supabase.functions.invoke('genius-predictions', {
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

  // Community stats — best effort: if the votes migration has not been
  // applied yet the query errors and the board simply shows no crowd line.
  const loadStats = useCallback(async () => {
    try {
      const db = supabase as any;
      const { data, error: statsError } = await db
        .from('prediction_vote_stats')
        .select('question_id, vote_count, forecaster_count, total_staked, weighted_probability');
      if (statsError || !data) return;
      const map: Record<string, VoteStat> = {};
      for (const row of data as any[]) {
        map[row.question_id] = {
          votes: Number(row.vote_count) || 0,
          forecasters: Number(row.forecaster_count) || 0,
          totalStaked: Number(row.total_staked) || 0,
          weighted: parseFloat(row.weighted_probability) || 0,
        };
      }
      setStats(map);
    } catch {
      // No stats yet — community lines stay hidden.
    }
  }, []);

  // Signed-in member + their own votes (RLS returns only their rows).
  useEffect(() => {
    (async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id ?? null;
        setUserId(uid);
        if (uid) {
          const db = supabase as any;
          const { data, error: votesError } = await db
            .from('prediction_votes')
            .select('question_id, probability, stake_credits')
            .eq('user_id', uid);
          if (!votesError && data) {
            const map: Record<string, MyVote> = {};
            for (const row of data as any[]) {
              map[row.question_id] = {
                probability: Number(row.probability),
                stake: Number(row.stake_credits) || 0,
              };
            }
            setMyVotes(map);
          }
          const { data: creditRow } = await db
            .from('user_ai_credits')
            .select('balance')
            .eq('user_id', uid)
            .maybeSingle();
          if (creditRow) setBalance(Number(creditRow.balance));
        }
      } catch {
        // Voting stays read-only until sign-in/votes are available.
      }
      loadStats();
    })();
  }, [loadStats]);

  const handleSaved = useCallback(
    (
      questionId: string,
      probability: number,
      stakeTotal: number,
      newBalance: number | null,
      stat: VoteStat | null,
    ) => {
      setMyVotes((prev) => ({
        ...prev,
        [questionId]: { probability, stake: stakeTotal },
      }));
      if (newBalance !== null) setBalance(newBalance);
      if (stat) {
        setStats((prev) => ({ ...prev, [questionId]: stat }));
      } else {
        loadStats();
      }
    },
    [loadStats],
  );

  const categories = useMemo(() => {
    if (!board) return [];
    const seen: string[] = [];
    for (const q of board.questions) {
      if (!seen.includes(q.category)) seen.push(q.category);
    }
    return seen;
  }, [board]);

  const regions = useMemo(() => {
    if (!board) return [];
    const present = new Set(board.questions.map((q) => q.region));
    return REGION_ORDER.filter((r) => present.has(r));
  }, [board]);

  const nextResolution = useMemo(() => {
    if (!board || board.questions.length === 0) return null;
    return [...board.questions]
      .map((q) => q.resolves_by)
      .sort((a, b) => a.localeCompare(b))[0];
  }, [board]);

  const visible = useMemo(() => {
    if (!board) return [];
    const q = query.trim().toLowerCase();
    return board.questions.filter((item) => {
      if (regionFilter !== 'all' && item.region !== regionFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q)
      );
    });
  }, [board, regionFilter, categoryFilter, query]);

  const featured = board?.featured ?? null;
  const selectedStat = selected ? stats[selected.id] : undefined;

  const chipClass = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider transition-all',
      active
        ? 'border-cyan-400/50 bg-gradient-to-r from-indigo-500/25 via-violet-500/25 to-cyan-500/25 text-foreground shadow-[0_0_16px_-4px_hsl(var(--primary)/0.7)]'
        : 'border-white/10 bg-white/5 text-muted-foreground hover:border-white/25 hover:text-foreground',
    );

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      {/* ---------- Header ---------- */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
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
          Startup Factory Hub's own predictions on the global startup ecosystem —
          the coverage the big markets don't make.
        </p>
        {board && (
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground/80">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-cyan-300" />
              {board.questions.length} questions tracked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-violet-300" />
              {regions.length} regions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Tags className="h-3.5 w-3.5 text-cyan-300" />
              {categories.length} categories
            </span>
            {nextResolution && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-violet-300" />
                Next resolution {fmtDate(nextResolution)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ---------- Loading ---------- */}
      {loading && !board && (
        <div className="space-y-4">
          <Shimmer className="h-44" />
          <div className="flex max-w-full gap-2 overflow-hidden">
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
          {/* ---------- Featured question ---------- */}
          {featured && (
            <section className="space-y-2">
              <FlowSectionTitle>// Resolving soonest</FlowSectionTitle>
              <FlowCard
                interactive
                onClick={() => setSelected(featured)}
                className="relative overflow-hidden p-5 sm:p-6"
              >
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-500/20 blur-3xl" />
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryChip category={featured.category} />
                      <RegionChip region={featured.region} />
                    </div>
                    <h3 className="break-words text-lg font-semibold leading-snug sm:text-xl">
                      {featured.question}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" /> Resolves by {fmtDate(featured.resolves_by)}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1 [overflow-wrap:anywhere]">
                        <Landmark className="h-3.5 w-3.5 shrink-0" /> Checked against {featured.resolution_source}
                      </span>
                    </div>
                    {featured.genius && (
                      <p className="max-w-xl break-words text-sm italic leading-relaxed text-muted-foreground">
                        “{featured.genius.reason}”
                      </p>
                    )}
                  </div>
                  <div className="max-w-full shrink-0 text-left sm:text-right">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300 sm:justify-end">
                      <Sparkles className="h-3.5 w-3.5" /> Genius · our AI
                    </div>
                    {featured.genius ? (
                      <>
                        <div className="mt-1 text-5xl font-black leading-none tracking-tight text-cyan-300 sm:text-6xl">
                          {pct(featured.genius.probability)}
                        </div>
                        <div className="mt-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/60">
                          Genius forecast · {fmtTime(featured.genius.generated_at)}
                        </div>
                      </>
                    ) : (
                      <div className="mt-2 text-lg font-semibold text-muted-foreground">
                        Estimate pending
                      </div>
                    )}
                  </div>
                </div>
                {featured.genius && (
                  <div className="relative mt-4">
                    <ProbabilityBar value={featured.genius.probability} />
                  </div>
                )}
                <div className="relative">
                  <VoteControl
                    questionId={featured.id}
                    userId={userId}
                    myVote={myVotes[featured.id]?.probability ?? null}
                    myStake={myVotes[featured.id]?.stake ?? 0}
                    balance={balance}
                    stat={stats[featured.id]}
                    onSaved={handleSaved}
                  />
                </div>
              </FlowCard>
            </section>
          )}

          {/* ---------- Filters + search ---------- */}
          <section className="space-y-3">
            {/* Region row */}
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground/70">
                <MapPin className="h-3 w-3" /> Region
              </span>
              {['all', ...regions].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegionFilter(r)}
                  className={chipClass(regionFilter === r)}
                >
                  {r === 'all' ? 'All regions' : r}
                </button>
              ))}
            </div>
            {/* Category row + search */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 max-w-full flex-wrap gap-1.5">
                {['all', ...categories].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(c)}
                    className={chipClass(categoryFilter === c)}
                  >
                    {c === 'all' ? 'All questions' : c}
                  </button>
                ))}
              </div>
              <div className="relative w-full lg:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a question…"
                  className="h-9 border-white/10 bg-white/5 pl-9 backdrop-blur-xl focus-visible:ring-cyan-500/40"
                />
              </div>
            </div>

            {/* ---------- Question grid ---------- */}
            {visible.length === 0 ? (
              <FlowCard className="py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No questions match this view right now.
                </p>
              </FlowCard>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {visible.map((item) => (
                  <FlowCard
                    key={item.id}
                    interactive
                    onClick={() => setSelected(item)}
                    className="group min-w-0 max-w-full p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryChip category={item.category} />
                          <RegionChip region={item.region} />
                        </div>
                        <p className="mt-2 break-words text-[15px] font-semibold leading-snug">
                          {item.question}
                        </p>
                      </div>
                      {item.genius ? (
                        <div className="shrink-0 text-4xl font-black leading-none text-cyan-300">
                          {pct(item.genius.probability)}
                        </div>
                      ) : (
                        <div className="shrink-0 pt-1 text-xs font-medium text-muted-foreground/70">
                          Estimate pending
                        </div>
                      )}
                    </div>
                    {item.genius && (
                      <>
                        <p className="mt-2 break-words text-[13px] italic leading-relaxed text-muted-foreground">
                          “{item.genius.reason}”
                        </p>
                        <div className="mt-3">
                          <ProbabilityBar value={item.genius.probability} />
                        </div>
                      </>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-muted-foreground/80">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3 shrink-0" /> Resolves by {fmtDate(item.resolves_by)}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1 [overflow-wrap:anywhere]">
                        <Landmark className="h-3 w-3 shrink-0" /> {item.resolution_source}
                      </span>
                    </div>
                    <VoteControl
                      questionId={item.id}
                      userId={userId}
                      myVote={myVotes[item.id]?.probability ?? null}
                      myStake={myVotes[item.id]?.stake ?? 0}
                      balance={balance}
                      stat={stats[item.id]}
                      onSaved={handleSaved}
                    />
                  </FlowCard>
                ))}
              </div>
            )}
          </section>

          <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground/60">
            Genius % = Startup Factory Hub's own AI estimate, published so its
            accuracy can be measured over time. Community % = the
            stake-weighted average of member votes — every vote weighs 1 plus
            the Global Credits staked on it. This is analysis, not investment
            advice. No trading is offered here.
          </p>
        </>
      )}

      {/* ---------- Detail sheet ---------- */}
      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto border-white/10 bg-background/95 backdrop-blur-xl sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader className="text-left">
                <div className="flex flex-wrap items-center gap-1.5 pr-6">
                  <CategoryChip category={selected.category} />
                  <RegionChip region={selected.region} />
                </div>
                <SheetTitle className="break-words text-lg leading-snug">
                  {selected.question}
                </SheetTitle>
              </SheetHeader>

              <div className="space-y-6 pt-4">
                <section className="space-y-2">
                  <FlowSectionTitle>Genius forecast</FlowSectionTitle>
                  <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/[0.06] px-4 py-3">
                    {selected.genius ? (
                      <>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-5xl font-black leading-none text-cyan-300">
                            {pct(selected.genius.probability)}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300">
                            <Sparkles className="h-3.5 w-3.5" /> Genius · our AI
                          </span>
                        </div>
                        <p className="mt-2 break-words text-sm italic leading-relaxed text-muted-foreground">
                          “{selected.genius.reason}”
                        </p>
                        <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/60">
                          Genius forecast · {fmtTime(selected.genius.generated_at)}
                        </p>
                        <div className="mt-3">
                          <ProbabilityBar value={selected.genius.probability} />
                        </div>
                      </>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Estimate pending
                      </p>
                    )}
                    {selectedStat && selectedStat.forecasters > 0 && (
                      <div className="mt-3 border-t border-white/10 pt-3">
                        <CommunityLine stat={selectedStat} />
                      </div>
                    )}
                  </div>
                </section>

                <section className="space-y-2">
                  <FlowSectionTitle>How this resolves</FlowSectionTitle>
                  <div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                    <p className="flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 shrink-0 text-cyan-300/80" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        Resolves by {fmtDate(selected.resolves_by)}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 shrink-0 text-cyan-300/80" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        Checked against {selected.resolution_source}
                      </span>
                    </p>
                  </div>
                </section>

                <section className="space-y-2">
                  <FlowSectionTitle>Methodology</FlowSectionTitle>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Genius estimates each question from base rates and current
                    evidence. When the resolution date passes, the outcome is
                    checked against the named public source and the forecast is
                    scored — right or wrong, it stays on the record.
                  </p>
                </section>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

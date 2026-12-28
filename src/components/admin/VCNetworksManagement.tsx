import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Network, CheckCircle, Clock, Target, Layers, MapPin, DollarSign, Send, HandCoins, FileCheck, ScanSearch, RefreshCw, FileText, Check } from 'lucide-react';
import { VC_NETWORKS, type VCNetwork } from '@/config/vc-networks';
import { supabase } from '@/integrations/supabase/client';
import { matchCompanies, stageLabel, type MatchableCompany, type NetworkMatch } from '@/lib/vc-match';
import { openDeckUrl } from '@/lib/deckUrl';

// VC Networks — the venture scout networks Startup Factory Hub belongs to,
// each with its mandate and criteria. The criteria fields (sectors, stages,
// geography) are the same ones the upcoming auto-match uses when a startup
// completes its profile. Data lives in src/config/vc-networks.ts.

function CriteriaRow({ icon: Icon, label, children }: { icon: any; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="h-4 w-4 mt-0.5 shrink-0 text-primary/80" />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
        <div className="text-sm mt-0.5">{children}</div>
      </div>
    </div>
  );
}

function NetworkCard({ network }: { network: VCNetwork }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              {network.name}
              <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30" variant="outline">
                <CheckCircle className="h-3 w-3 mr-1" /> Active
              </Badge>
            </CardTitle>
            <CardDescription>
              {network.legalName ? `${network.legalName} · ` : ''}{network.role} · since {network.since}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground mb-1">Mandate</p>
          <p className="text-sm leading-relaxed">{network.mandate}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <CriteriaRow icon={Target} label="Sectors">
            <span className="flex flex-wrap gap-1.5">
              {network.sectors.map((s) => (
                <Badge key={s} variant="secondary">{s}</Badge>
              ))}
            </span>
          </CriteriaRow>
          <CriteriaRow icon={Layers} label="Stages">
            <span className="flex flex-wrap gap-1.5">
              {network.stages.map((s) => (
                <Badge key={s} variant="secondary">{s}</Badge>
              ))}
            </span>
          </CriteriaRow>
          <CriteriaRow icon={MapPin} label="Geography">
            {network.geography}
          </CriteriaRow>
          <CriteriaRow icon={DollarSign} label="Check size">
            {network.checkSize}
          </CriteriaRow>
          <CriteriaRow icon={Send} label="How to submit">
            {network.submission}
          </CriteriaRow>
          <CriteriaRow icon={HandCoins} label="Scout terms">
            {network.scoutTerms}
          </CriteriaRow>
        </div>
        <div className="flex gap-2 pt-1 border-t border-border/50">
          <FileCheck className="h-3.5 w-3.5 mt-0.5 shrink-0 text-muted-foreground" />
          <p className="text-xs text-muted-foreground leading-relaxed">{network.evidence}</p>
        </div>
      </CardContent>
    </Card>
  );
}

interface StoredMatchRow {
  company_id: string;
  network_id: string;
  fit: string;
  reasons: string[];
}

interface AnalysisRow {
  status: string;
  signals: {
    revenue_usd?: number | null;
    arr_usd?: number | null;
    growth_pct?: number | null;
    valuation_usd?: number | null;
    hq_location?: string | null;
    geography?: string | null;
    sector_keywords?: string[] | null;
    business_model?: string | null;
  };
}

const fmtMoney = (v: number) =>
  v >= 1_000_000_000 ? `$${(v / 1_000_000_000).toFixed(1)}B` : v >= 1_000_000 ? `$${Math.round(v / 1_000_000)}M` : `$${Math.round(v / 1_000)}K`;

interface DisplayMatch extends NetworkMatch {
  deckAnalyzed?: boolean;
}

function StartupMatches() {
  const [companies, setCompanies] = useState<MatchableCompany[]>([]);
  const [storedMatches, setStoredMatches] = useState<StoredMatchRow[]>([]);
  const [analysisByCompany, setAnalysisByCompany] = useState<Map<string, AnalysisRow>>(new Map());
  const [marks, setMarks] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [scannedAt, setScannedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const markKey = (companyId: string, networkId: string) => `${companyId}:${networkId}`;

  const toggleMark = async (companyId: string, networkId: string) => {
    const key = markKey(companyId, networkId);
    const has = marks.has(key);
    const next = new Set(marks);
    if (has) next.delete(key); else next.add(key);
    setMarks(next);
    try {
      const db = supabase as any;
      const { error: markError } = has
        ? await db.from('vc_match_marks').delete().eq('company_id', companyId).eq('network_id', networkId)
        : await db.from('vc_match_marks').insert({ company_id: companyId, network_id: networkId });
      if (markError) throw markError;
    } catch {
      setMarks(marks);
      setError('Could not save the “Introduced” mark — please try again in a moment.');
    }
  };

  const scan = async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('companies')
      .select('id, name, description, industry, stage, location, funding_amount, pitch_deck_url, looking_for, created_at')
      .order('created_at', { ascending: false });
    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }
    setCompanies((data ?? []) as MatchableCompany[]);

    // Stored deck-analysis results (analyze-startup edge function). Optional:
    // if the tables aren't deployed yet, the live profile scan works alone.
    try {
      const db = supabase as any;
      const [{ data: matchRows }, { data: analysisRows }, { data: markRows }] = await Promise.all([
        db.from('vc_network_matches').select('company_id, network_id, fit, reasons'),
        db.from('company_deck_analysis').select('company_id, status, signals'),
        db.from('vc_match_marks').select('company_id, network_id'),
      ]);
      setMarks(new Set<string>((markRows ?? []).map((r: any) => markKey(r.company_id, r.network_id))));
      setStoredMatches(
        (matchRows ?? []).map((r: any) => ({
          company_id: r.company_id,
          network_id: r.network_id,
          fit: r.fit,
          reasons: Array.isArray(r.reasons) ? r.reasons.filter((x: unknown) => typeof x === 'string') : [],
        })),
      );
      setAnalysisByCompany(
        new Map<string, AnalysisRow>(
          (analysisRows ?? []).map((r: any) => [r.company_id, { status: r.status, signals: r.signals ?? {} }]),
        ),
      );
    } catch {
      setStoredMatches([]);
      setAnalysisByCompany(new Map());
      setMarks(new Set());
    }

    setScannedAt(new Date());
    setLoading(false);
  };

  useEffect(() => {
    scan();
  }, []);

  const results = useMemo(() => {
    // Feed the deck-analysis signals into the live scan: revenue clears
    // revenue-bar funds (7BC $100M+), the deck HQ drives the location
    // filter, and deck sector keywords join the keyword haystack.
    const enriched = companies.map((c) => {
      const a = analysisByCompany.get(c.id);
      const s = a?.signals;
      if (!s) return c;
      return {
        ...c,
        revenue: s.revenue_usd ?? s.arr_usd ?? null,
        valuation: s.valuation_usd ?? null,
        hqLocation: s.hq_location ?? s.geography ?? null,
        extraText: [...(s.sector_keywords ?? []), s.business_model ?? ""].join(" "),
      };
    });
    const companyById = new Map(enriched.map((c) => [c.id, c]));
    return matchCompanies(enriched).map(({ network, matches }) => {
      const byCompany = new Map<string, DisplayMatch>();
      for (const m of matches) byCompany.set(m.company.id, { ...m });
      // A stored deck-based match replaces the profile-scan match for the
      // same company + network (and adds pairs the profile scan can't see).
      for (const sm of storedMatches) {
        if (sm.network_id !== network.id) continue;
        const company = companyById.get(sm.company_id);
        if (!company) continue;
        byCompany.set(sm.company_id, {
          company,
          fit: sm.fit === 'strong' ? 'strong' : 'possible',
          reasons: sm.reasons,
          deckAnalyzed: true,
        });
      }
      // Newest registrations first.
      const merged = [...byCompany.values()].sort((a, b) =>
        a.company.created_at < b.company.created_at ? 1 : a.company.created_at > b.company.created_at ? -1 : 0,
      );
      return { network, matches: merged };
    });
  }, [companies, storedMatches, analysisByCompany]);
  const totalMatches = results.reduce((sum, r) => sum + r.matches.length, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ScanSearch className="h-4 w-4 text-primary" />
              Startup matches — automatic scan
            </CardTitle>
            <CardDescription>
              Every registered startup is scanned against each fund's criteria — industry, stage,
              location, and the numbers read from its deck (revenue, ARR, growth, valuation) — and
              listed under every fund it fits, newest first. Funds filter by location: Flashpoint
              only takes startups based in Europe or Israel; LevelUp, Proof VC and Laconia take
              United States startups. Swipe each fund's row sideways to browse its startups, and
              mark a startup “Introduced” once you have sent the intro to that fund.
              {scannedAt && <> Last scan: {scannedAt.toLocaleString()} · {companies.length} startups scanned · {totalMatches} matches.</>}
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={scan} disabled={loading} className="gap-1.5 shrink-0">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Scanning…' : 'Rescan'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <p className="text-sm text-destructive">Scan failed: {error}</p>}
        {!loading && !error && results.map(({ network, matches }) => (
          <div key={network.id}>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium text-sm">{network.name}</p>
              <Badge variant="outline" className={matches.length > 0 ? 'bg-primary/15 text-primary border-primary/30' : ''}>
                {matches.length} {matches.length === 1 ? 'match' : 'matches'}
              </Badge>
            </div>
            {matches.length === 0 ? (
              <p className="text-xs text-muted-foreground mt-1.5">No registered startup fits this fund's criteria yet.</p>
            ) : (
              <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 pt-2 -mx-1 px-1">
                {matches.map(({ company, fit, reasons, deckAnalyzed }) => {
                  const introduced = marks.has(markKey(company.id, network.id));
                  const money: string[] = [];
                  if (company.revenue != null) money.push(`Revenue ${fmtMoney(company.revenue)}`);
                  if (company.valuation != null) money.push(`Valuation ${fmtMoney(company.valuation)}`);
                  return (
                    <div
                      key={company.id}
                      className="snap-start shrink-0 w-[272px] max-w-[84vw] rounded-xl border border-border/60 bg-card p-3.5 flex flex-col gap-2"
                    >
                      <p className="text-sm font-semibold leading-snug break-words">{company.name}</p>
                      <div className="flex gap-1.5 flex-wrap">
                        <Badge
                          variant="outline"
                          className={fit === 'strong'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border-amber-500/30'}
                        >
                          {fit === 'strong' ? 'Strong fit' : 'Possible fit'}
                        </Badge>
                        {deckAnalyzed && (
                          <Badge variant="outline" className="bg-muted-foreground/15 text-muted-foreground border-muted-foreground/30">
                            Deck analyzed
                          </Badge>
                        )}
                        {introduced && (
                          <Badge variant="outline" className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                            <Check className="h-3 w-3 mr-1" /> Introduced
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {stageLabel(company.stage)}{company.industry ? ` · ${company.industry}` : ''}{company.location ? ` · ${company.location}` : ''}
                      </p>
                      {money.length > 0 && (
                        <p className="text-xs font-medium text-foreground/80">{money.join(' · ')}</p>
                      )}
                      <p className="text-xs text-muted-foreground leading-relaxed">{reasons.join(' · ')}</p>
                      <div className="mt-auto pt-1 flex gap-2 flex-wrap">
                        {company.pitch_deck_url && (
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openDeckUrl(company.pitch_deck_url!)}>
                            <FileText className="h-3.5 w-3.5" /> Deck
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={introduced ? 'default' : 'outline'}
                          className="gap-1.5"
                          onClick={() => toggleMark(company.id, network.id)}
                        >
                          {introduced ? <><Check className="h-3.5 w-3.5" /> Introduced</> : <><Send className="h-3.5 w-3.5" /> Mark introduced</>}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function VCNetworksManagement() {
  const active = VC_NETWORKS.filter((n) => n.status === 'active');
  const pending = VC_NETWORKS.filter((n) => n.status === 'pending');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5 text-primary" />
            VC Networks
          </CardTitle>
          <CardDescription>
            The venture scout networks Startup Factory Hub belongs to and the deal-referral channels we
            submit to, with each fund's mandate and criteria. When a startup registers, the scan below
            categorizes it under every fund it fits — then we make the intros.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30" variant="outline">
              {active.length} active networks
            </Badge>
            <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30" variant="outline">
              {pending.length} applications awaiting reply
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {active.map((n) => (
          <NetworkCard key={n.id} network={n} />
        ))}
      </div>

      <StartupMatches />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-400" />
            Applied — awaiting reply
          </CardTitle>
          <CardDescription>
            Scout applications filed in October 2026. A full search of info@startupfactoryhub.com and the
            SFH Gmail on Dec 8, 2026 found no reply from any of these firms yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border/50">
            {pending.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="font-medium text-sm">{n.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {n.sectors.join(' · ')} — {n.stages.join(', ')} · {n.geography}
                  </p>
                  <p className="text-xs text-muted-foreground">{n.submission}</p>
                </div>
                <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 shrink-0" variant="outline">
                  Awaiting reply
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

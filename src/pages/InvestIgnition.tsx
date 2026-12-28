import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { BadgeCheck, Building2, ExternalLink, FileText, Globe, Lightbulb, Loader2, Lock, Rocket, TrendingUp, User } from 'lucide-react';
import UserProfileDialog from '@/components/UserProfileDialog';

interface ShowcaseRow {
  source: 'company' | 'pre_profile';
  company_id: string | null;
  user_id: string | null;
  name: string;
  founder_name: string | null;
  industry: string | null;
  stage: string | null;
  website: string | null;
  pitch_deck_url: string | null;
  description: string | null;
  logo_url: string | null;
  revenue_note: string | null;
  revenue_rank: number | null;
  cohort_name: string | null;
  category: 'revenue_generating' | 'traction' | 'idea';
}

const CATEGORIES = [
  { key: 'revenue_generating', title: 'Revenue Generating', blurb: 'Verified revenue, taken from each company\u2019s own pitch deck.' },
  { key: 'traction', title: 'Traction', blurb: 'Paying customers already — revenue amount not yet verified from a deck figure.' },
  { key: 'idea', title: 'Idea', blurb: 'Idea-stage applicants in the cohorts — earliest entry point.' },
] as const;

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
}

export default function InvestIgnition() {
  const { user, loading: authLoading } = useAuth();
  const { roles, loading: roleLoading } = useUserRole();
  const isInvestor = !!user && (roles.includes('investor') || roles.includes('admin'));

  const [rows, setRows] = useState<ShowcaseRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShowcaseRow | null>(null);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isInvestor) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await (supabase as any).rpc('get_invest_showcase');
      if (cancelled) return;
      if (error) {
        setError('The showcase could not be loaded right now. Please try again in a moment.');
        setRows([]);
      } else {
        setRows((data || []) as ShowcaseRow[]);
      }
    })();
    return () => { cancelled = true; };
  }, [isInvestor]);

  const cohorts = useMemo(() => {
    if (!rows) return [];
    return Array.from(new Set(rows.map((r) => r.cohort_name).filter(Boolean))) as string[];
  }, [rows]);

  const openRow = (row: ShowcaseRow) => {
    if (row.source === 'company' && row.user_id) {
      setProfileUserId(row.user_id);
    } else {
      setSelected(row);
    }
  };

  if (authLoading || (user && roleLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isInvestor) {
    return (
      <div className="min-h-screen bg-background px-4 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Ignition — Investor Access</h1>
          <p className="mt-4 text-muted-foreground">
            This page is reserved for registered Startup Factory Hub investors. It shows the
            Ignition and cohort companies that are already generating revenue — verified from
            their own pitch decks — with their full profiles.
          </p>
          {!user ? (
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/auth">Log in to the platform</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/investor-plan">View the Investor Plan</Link>
              </Button>
            </div>
          ) : (
            <div className="mt-8">
              <p className="text-sm text-muted-foreground">
                Your account does not have investor access yet. Subscribe to the Investor Plan
                to unlock this page — or, if you are joining as an Ignition program investor,
                you will be asked to sign the Ignition investor agreement.
              </p>
              <Button asChild size="lg" className="mt-5">
                <Link to="/investor-plan">Subscribe — Investor Plan</Link>
              </Button>
            </div>
          )}
          <p className="mt-10 text-xs text-muted-foreground">
            Startup Factory Hub · Orlando, Florida · startupfactoryhub.com
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3">
          <Rocket className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Invest in Ignition</h1>
        </div>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          The cohort companies in three groups — already generating revenue, with paying
          traction, and at idea stage. Revenue figures are taken from each company's own pitch
          deck and verified by our team. As more companies earn the Revenue Generating check
          on their profile, they move up here automatically.
        </p>

        {rows === null ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <p className="py-16 text-center text-muted-foreground">{error}</p>
        ) : rows.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            No companies are listed yet. Check back soon.
          </p>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const n = rows.filter((r) => r.category === cat.key).length;
                if (n === 0) return null;
                return (
                  <Badge key={cat.key} variant="secondary" className="text-sm">
                    {n} {cat.title}
                  </Badge>
                );
              })}
              {cohorts.map((c) => (
                <Badge key={c} variant="outline" className="text-sm">{c}</Badge>
              ))}
            </div>

            {CATEGORIES.map((cat) => {
              const group = rows.filter((r) => r.category === cat.key);
              if (group.length === 0) return null;
              return (
                <section key={cat.key} className="mt-10">
                  <h2 className="flex items-center gap-2 text-xl font-bold">
                    {cat.key === 'revenue_generating' && <BadgeCheck className="h-5 w-5 text-emerald-500" />}
                    {cat.key === 'traction' && <TrendingUp className="h-5 w-5 text-amber-500" />}
                    {cat.key === 'idea' && <Lightbulb className="h-5 w-5 text-sky-500" />}
                    {cat.title}
                    <span className="text-sm font-normal text-muted-foreground">({group.length})</span>
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{cat.blurb}</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {group.map((row, i) => (
                      <Card
                        key={`${row.source}-${row.company_id || row.name}-${i}`}
                        className="cursor-pointer transition-shadow hover:shadow-lg"
                        onClick={() => openRow(row)}
                      >
                        <CardContent className="p-5">
                          <div className="flex items-start gap-3">
                            {row.logo_url ? (
                              <img src={row.logo_url} alt={row.name} className="h-12 w-12 rounded-lg object-contain" />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-base font-bold text-primary">
                                {initials(row.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="truncate font-semibold">{row.name}</h3>
                                {row.category === 'revenue_generating' && <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" />}
                                {row.category === 'traction' && <TrendingUp className="h-4 w-4 shrink-0 text-amber-500" />}
                                {row.category === 'idea' && <Lightbulb className="h-4 w-4 shrink-0 text-sky-500" />}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {[row.industry, row.stage, row.cohort_name].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                          </div>
                          {row.revenue_note && row.category === 'revenue_generating' && (
                            <p className="mt-3 rounded-md bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                              {row.revenue_note}
                            </p>
                          )}
                          {row.revenue_note && row.category === 'traction' && (
                            <p className="mt-3 rounded-md bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-700 dark:text-amber-300">
                              {row.revenue_note}
                            </p>
                          )}
                          {row.description && (
                            <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{row.description}</p>
                          )}
                          <p className="mt-4 text-sm font-medium text-primary">View full profile →</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>

      {/* Claimed companies open the platform's own full profile */}
      <UserProfileDialog
        userId={profileUserId}
        open={!!profileUserId}
        onOpenChange={(open) => { if (!open) setProfileUserId(null); }}
      />

      {/* Applicants who have not claimed yet: profile from their application data */}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <VisuallyHidden>
            <DialogTitle>{selected?.name || 'Company profile'}</DialogTitle>
          </VisuallyHidden>
          {selected && (
            <div className="space-y-5">
              <div className="flex items-start gap-4">
                {selected.logo_url ? (
                  <img src={selected.logo_url} alt={selected.name} className="h-16 w-16 rounded-xl object-contain" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary">
                    {initials(selected.name)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold">{selected.name}</h2>
                    {selected.category === 'revenue_generating' && (
                      <Badge className="bg-emerald-600 text-white">
                        <BadgeCheck className="mr-1 h-3.5 w-3.5" /> Revenue Generating
                      </Badge>
                    )}
                    {selected.category === 'traction' && (
                      <Badge className="bg-amber-600 text-white">
                        <TrendingUp className="mr-1 h-3.5 w-3.5" /> Traction
                      </Badge>
                    )}
                    {selected.category === 'idea' && (
                      <Badge className="bg-sky-600 text-white">
                        <Lightbulb className="mr-1 h-3.5 w-3.5" /> Idea Stage
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[selected.industry, selected.stage, selected.cohort_name].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>

              {selected.revenue_note && (
                <div className={`rounded-lg px-4 py-3 ${selected.category === 'traction' ? 'bg-amber-500/10' : 'bg-emerald-500/10'}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wide ${selected.category === 'traction' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {selected.category === 'traction' ? 'Traction — as stated in their deck' : 'Revenue — as stated in their deck'}
                  </p>
                  <p className="mt-1 font-medium">{selected.revenue_note}</p>
                </div>
              )}

              <div className="grid gap-3 text-sm sm:grid-cols-2">
                {selected.founder_name && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <User className="h-4 w-4" /> Founder: <span className="text-foreground">{selected.founder_name}</span>
                  </p>
                )}
                {selected.cohort_name && (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Building2 className="h-4 w-4" /> Cohort: <span className="text-foreground">{selected.cohort_name}</span>
                  </p>
                )}
              </div>

              {selected.description && (
                <div>
                  <h3 className="mb-1 font-semibold">About</h3>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">{selected.description}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                {selected.website && (
                  <Button asChild variant="outline">
                    <a href={selected.website} target="_blank" rel="noreferrer">
                      <Globe className="mr-2 h-4 w-4" /> Website
                    </a>
                  </Button>
                )}
                {selected.pitch_deck_url && (
                  <Button asChild>
                    <a href={selected.pitch_deck_url} target="_blank" rel="noreferrer">
                      <FileText className="mr-2 h-4 w-4" /> Pitch deck
                    </a>
                  </Button>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ExternalLink className="h-3.5 w-3.5" />
                This founder has been invited to claim their full platform profile — it will appear here in full once claimed.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

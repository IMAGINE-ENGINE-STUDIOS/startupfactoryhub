import SitePage, { SiteLoading, SiteMessage } from '@/components/site/SitePage';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { BadgeCheck, CalendarClock, FileText, FileCheck2, Globe, Lightbulb, Loader2, MapPin, PenLine, Printer, TrendingUp } from 'lucide-react';
import ProfileHead from '@/components/site/ProfileHead';
import SignaturePad from '@/components/sign/SignaturePad';
import InvestorBookPitchDialog from '@/components/InvestorBookPitchDialog';
import {
  buildAgreementHtml,
  formatAgreementDate,
  type InvestorProfileData,
} from '@/lib/investorAgreement';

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
  location: string | null;
}

interface InvestorAgreementRow {
  id: string;
  user_id: string;
  investor_legal_name: string | null;
  entity_form: string | null;
  org_state: string | null;
  principal_address: string | null;
  signer_name: string | null;
  signer_title: string | null;
  notices_email: string | null;
  signature_image: string | null;
  signed_contract_html: string | null;
  status: 'profile' | 'signed';
  profile_completed_at: string | null;
  signed_at: string | null;
}

const CATEGORIES = [
  { key: 'revenue_generating', title: 'Revenue Generating', blurb: 'Verified revenue, taken from each company’s own pitch deck.' },
  { key: 'traction', title: 'Traction', blurb: 'Paying customers already — revenue amount not yet verified from a deck figure.' },
  { key: 'idea', title: 'Idea', blurb: 'Idea-stage applicants in the cohorts — earliest entry point.' },
] as const;

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
}

/** Card website line: display is the bare host (protocol and trailing
 *  slashes stripped); the href gains https:// when the stored value has
 *  no scheme, so the link always leaves the platform. */
function websiteLink(website: string | null): { href: string; label: string } | null {
  if (!website) return null;
  const raw = website.trim();
  if (!raw) return null;
  const label = raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!label) return null;
  const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return { href, label };
}

function profileComplete(row: InvestorAgreementRow | null): row is InvestorAgreementRow {
  if (!row) return false;
  return !!(
    row.investor_legal_name?.trim() &&
    row.entity_form?.trim() &&
    row.org_state?.trim() &&
    row.principal_address?.trim() &&
    row.signer_name?.trim() &&
    row.signer_title?.trim() &&
    row.notices_email?.trim()
  );
}

function rowToProfile(row: InvestorAgreementRow): InvestorProfileData {
  return {
    investor_legal_name: row.investor_legal_name || '',
    entity_form: row.entity_form || '',
    org_state: row.org_state || '',
    principal_address: row.principal_address || '',
    signer_name: row.signer_name || '',
    signer_title: row.signer_title || '',
    notices_email: row.notices_email || '',
  };
}

/** Ignition program branding band — treatment taken from src/pages/Ignition.tsx
 *  (deep-navy gradient, teal→cyan→indigo hairline, emerald gradient wordmark,
 *  SFH emblem). Present on every state of this page. */

export default function InvestIgnition() {
  const { user, loading: authLoading } = useAuth();
  const { roles, loading: roleLoading } = useUserRole();
  const isInvestor = !!user && (roles.includes('investor') || roles.includes('admin'));

  const [rows, setRows] = useState<ShowcaseRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [bookTarget, setBookTarget] = useState<ShowcaseRow | null>(null);

  // ---- Investor gate state (profile + signed agreement) ----
  const [agreement, setAgreement] = useState<InvestorAgreementRow | null>(null);
  const [agreementLoading, setAgreementLoading] = useState(false);
  const isSigned = agreement?.status === 'signed';
  const [viewAgreementOpen, setViewAgreementOpen] = useState(false);

  useEffect(() => {
    if (!isInvestor || !user) return;
    let cancelled = false;
    setAgreementLoading(true);
    (async () => {
      const { data } = await (supabase as any)
        .from('investor_agreements')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      if (cancelled) return;
      setAgreement((data as InvestorAgreementRow) || null);
      setAgreementLoading(false);
    })();
    return () => { cancelled = true; };
  }, [isInvestor, user]);

  // Company data loads ONLY after the agreement is signed — no exceptions.
  useEffect(() => {
    if (!isInvestor || !isSigned) return;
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
  }, [isInvestor, isSigned]);

  const cohorts = useMemo(() => {
    if (!rows) return [];
    return Array.from(new Set(rows.map((r) => r.cohort_name).filter(Boolean))) as string[];
  }, [rows]);

  const openRow = (row: ShowcaseRow) => {
    if (row.source === 'company' && row.user_id) {
      navigate(`/u/${row.user_id}`);
    } else {
      navigate(`/invest-ignition?company=${encodeURIComponent(row.name)}`, { state: { fromList: true } });
    }
  };

  if (authLoading || (user && roleLoading) || (isInvestor && agreementLoading)) {
    return (
      <SitePage>
        <SiteLoading />
      </SitePage>
    );
  }

  if (!isInvestor) {
    return (
      <SitePage>
        <SiteMessage
          shape="quantum"
          title="Ignition, for investors"
          actions={
            !user ? (
              <>
                <Link to="/auth" className="site-btn">Sign in</Link>
                <Link to="/investor-plan" className="site-link">View the Investor Plan</Link>
              </>
            ) : (
              <Link to="/investor-plan" className="site-btn">Subscribe to the Investor Plan</Link>
            )
          }
        >
          <p>
            Reserved for registered Startup Factory Hub investors. Inside are the Ignition and cohort companies that
            already generate revenue, verified from their own pitch decks, with their full profiles.
          </p>
          {user && (
            <p className="mt-4 text-base">
              Your account does not have investor access yet. Subscribe to the Investor Plan to unlock this page. If
              you are joining as an Ignition program investor, you will be asked to sign the investor agreement.
            </p>
          )}
        </SiteMessage>
      </SitePage>
    );
  }

  // ---- Pre-entry gate: profile (Step 1) then contract signing (Step 2) ----
  if (!isSigned) {
    return (
      <SitePage>
        <div className="container mx-auto px-4 py-10 sm:px-6">
          {!profileComplete(agreement) ? (
            <InvestorProfileStep
              userId={user!.id}
              accountEmail={user!.email || ''}
              existing={agreement}
              onSaved={(row) => setAgreement(row)}
            />
          ) : (
            <InvestorContractStep
              userId={user!.id}
              agreement={agreement}
              onSigned={(row) => setAgreement(row)}
            />
          )}
        </div>
      </SitePage>
    );
  }

  const companyName = params.get('company');
  if (companyName) {
    if (rows === null) return <SitePage><SiteLoading /></SitePage>;
    const company = rows.find((r) => r.source === 'pre_profile' && r.name === companyName);
    if (company) return <ApplicantProfile company={company} />;
    return (
      <SitePage>
        <SiteMessage
          shape="network"
          title={error ? "This profile can't be loaded" : "This profile isn't here"}
          actions={<Button asChild><Link to="/invest-ignition">See all companies</Link></Button>}
        >
          {error || 'The founder may have claimed it since, so look for the company in the list.'}
        </SiteMessage>
      </SitePage>
    );
  }

  const signedDate = agreement?.signed_at
    ? new Date(agreement.signed_at).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'America/New_York',
      })
    : null;

  const printSignedAgreement = () => {
    if (!agreement?.signed_contract_html) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(
      `<!DOCTYPE html><html><head><title>Accelerator Venture Consulting Agreement — Investor Version (signed)</title></head><body style="margin:0;">${agreement.signed_contract_html}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <SitePage>
      <div className="container mx-auto px-4 py-10 sm:px-6">
        <h1 className="site-title">Invest in Ignition</h1>
        <p className="mt-5 max-w-3xl leading-relaxed text-foreground/80">
          The cohort companies in three groups — already generating revenue, with paying
          traction, and at idea stage. Revenue figures are taken from each company's own pitch
          deck and verified by our team. As more companies earn the Revenue Generating check
          on their profile, they move up here automatically.
        </p>

        {signedDate && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <FileCheck2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
              Agreement signed on {signedDate}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              onClick={() => setViewAgreementOpen(true)}
            >
              View signed agreement
            </Button>
          </div>
        )}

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
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {group.map((row, i) => (
                      <Card
                        key={`${row.source}-${row.company_id || row.name}-${i}`}
                        className="cursor-pointer transition-shadow hover:shadow-lg"
                        onClick={() => openRow(row)}
                      >
                        <CardContent className="p-5">
                          <div className="flex items-start gap-3">
                            {row.logo_url ? (
                              <img src={row.logo_url} alt={row.name} className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain ring-1 ring-border" />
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
                              <div className="mt-1 flex h-4 items-center gap-1 text-xs text-muted-foreground">
                                {row.location ? (
                                  <>
                                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{row.location}</span>
                                  </>
                                ) : null}
                              </div>
                              <div className="mt-1 flex h-4 items-center gap-1 text-xs text-muted-foreground">
                                {websiteLink(row.website) ? (
                                  <a
                                    href={websiteLink(row.website)!.href}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex min-w-0 items-center gap-1 hover:text-primary hover:underline"
                                  >
                                    <Globe className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{websiteLink(row.website)!.label}</span>
                                  </a>
                                ) : null}
                              </div>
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
                          {row.source === 'company' && row.user_id && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-3 w-full"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBookTarget(row);
                              }}
                            >
                              <CalendarClock className="mr-2 h-4 w-4" />
                              Book a pitch call
                            </Button>
                          )}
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

      {/* Pitch-call booking — the platform's own InvestorBookPitchDialog
          (the same component StartupBrowser uses): creates ONE pitch_meetings
          record that surfaces in both parties' Meetings and in the platform
          Calendar, and notifies the startup. Only rendered inside the signed
          portal, for claimed companies. */}
      {bookTarget?.user_id && bookTarget.company_id && (
        <InvestorBookPitchDialog
          open={!!bookTarget}
          onOpenChange={(open) => { if (!open) setBookTarget(null); }}
          startupId={bookTarget.user_id}
          startupName={bookTarget.founder_name || bookTarget.name}
          companyId={bookTarget.company_id}
          companyName={bookTarget.name}
        />
      )}

      {/* Stored signed agreement */}
      <Dialog open={viewAgreementOpen} onOpenChange={setViewAgreementOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto">
          <div className="flex items-center justify-between gap-3 pr-8">
            <DialogTitle>Signed agreement</DialogTitle>
            <Button size="sm" variant="outline" onClick={printSignedAgreement}>
              <Printer className="mr-2 h-4 w-4" />
              Print / Save as PDF
            </Button>
          </div>
          {agreement?.signed_contract_html ? (
            <div
              className="overflow-x-auto rounded-md"
              dangerouslySetInnerHTML={{ __html: agreement.signed_contract_html }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">The signed agreement could not be loaded.</p>
          )}
        </DialogContent>
      </Dialog>
    </SitePage>
  );
}

/** STEP 1 — investor profile form. All fields required; saves the
 *  investor_agreements row (status stays 'profile') and advances to Step 2. */
function InvestorProfileStep({
  userId,
  accountEmail,
  existing,
  onSaved,
}: {
  userId: string;
  accountEmail: string;
  existing: InvestorAgreementRow | null;
  onSaved: (row: InvestorAgreementRow) => void;
}) {
  const [legalName, setLegalName] = useState(existing?.investor_legal_name || '');
  const [entityForm, setEntityForm] = useState(existing?.entity_form || '');
  const [orgState, setOrgState] = useState(existing?.org_state || '');
  const [address, setAddress] = useState(existing?.principal_address || '');
  const [signerName, setSignerName] = useState(existing?.signer_name || '');
  const [signerTitle, setSignerTitle] = useState(existing?.signer_title || '');
  const [noticesEmail, setNoticesEmail] = useState(existing?.notices_email || accountEmail);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const save = async () => {
    const fields = {
      investor_legal_name: legalName.trim(),
      entity_form: entityForm.trim(),
      org_state: orgState.trim(),
      principal_address: address.trim(),
      signer_name: signerName.trim(),
      signer_title: signerTitle.trim(),
      notices_email: noticesEmail.trim(),
    };
    if (Object.values(fields).some((v) => !v)) {
      setFormError('Please complete every field — all of them appear in the agreement.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.notices_email)) {
      setFormError('The notices email does not look like a valid email address.');
      return;
    }
    setFormError(null);
    setSaving(true);
    const { data, error } = await (supabase as any)
      .from('investor_agreements')
      .upsert(
        {
          user_id: userId,
          ...fields,
          status: existing?.status === 'signed' ? 'signed' : 'profile',
          profile_completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )
      .select('*')
      .single();
    setSaving(false);
    if (error || !data) {
      setFormError('Your profile could not be saved right now. Please try again in a moment.');
      return;
    }
    onSaved(data as InvestorAgreementRow);
  };

  return (
    <div className="w-full">
      <p className="text-sm text-muted-foreground">
        Step 1 of 2
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Your investor profile</h1>
      <p className="mt-3 text-muted-foreground">
        Before the Ignition company profiles open, we complete your investor profile and the
        Ignition investor agreement. These details are written into the agreement exactly as
        you enter them here.
      </p>

      <div className="mt-8 grid w-full gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="inv-legal-name">Investor Legal Name</Label>
          <Input
            id="inv-legal-name"
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            placeholder="e.g. Example Ventures, LLC"
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="inv-entity-form">Form of entity</Label>
          <Input
            id="inv-entity-form"
            value={entityForm}
            onChange={(e) => setEntityForm(e.target.value)}
            placeholder="e.g. a Delaware limited liability company"
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="inv-org-state">State of organization</Label>
          <Input
            id="inv-org-state"
            value={orgState}
            onChange={(e) => setOrgState(e.target.value)}
            placeholder="e.g. Delaware"
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="inv-notices-email">Notices email</Label>
          <Input
            id="inv-notices-email"
            type="email"
            value={noticesEmail}
            onChange={(e) => setNoticesEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full"
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="inv-address">Principal place of business (full address)</Label>
          <Textarea
            id="inv-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street address, city, state, ZIP"
            rows={3}
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="inv-signer-name">Signer name</Label>
          <Input
            id="inv-signer-name"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder="Full name of the person signing"
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="inv-signer-title">Signer title</Label>
          <Input
            id="inv-signer-title"
            value={signerTitle}
            onChange={(e) => setSignerTitle(e.target.value)}
            placeholder="e.g. Managing Partner"
            className="w-full"
          />
        </div>
      </div>

      {formError && <p className="mt-4 text-sm font-medium text-destructive">{formError}</p>}

      <Button size="lg" className="mt-8 w-full sm:w-auto" onClick={save} disabled={saving}>
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Save and continue to the agreement
      </Button>
    </div>
  );
}

/** STEP 2 — the full populated agreement, drawn signature, sign action. */
function InvestorContractStep({
  userId,
  agreement,
  onSigned,
}: {
  userId: string;
  agreement: InvestorAgreementRow;
  onSigned: (row: InvestorAgreementRow) => void;
}) {
  const profile = rowToProfile(agreement);
  const todayStr = formatAgreementDate();
  const [signature, setSignature] = useState<string | null>(null);
  const [signName, setSignName] = useState(profile.signer_name);
  const [signTitle, setSignTitle] = useState(profile.signer_title);
  const [signing, setSigning] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);

  // Subscription choices (§2.1 / §9 of the agreement): picked here, before
  // signing, and written into the signed contract — the preview below shows
  // them exactly as they will be recorded.
  // Cohort 1 is the only cohort open for signing for now (founder decision
  // 2027-01-02, "For now only cohort 1"): the selector defaults to it and
  // Cohort 2 renders disabled below. cohortNum is derived defensively —
  // only the exact '1' state yields a cohort — so no other value can ever
  // reach the agreement builder from this step, and signing stays blocked
  // (canSign requires cohortNum) if one somehow did.
  const [cohort, setCohort] = useState('1');
  const [amount, setAmount] = useState('');
  const cohortNum: 1 | undefined = cohort === '1' ? 1 : undefined;
  const amountNum = Number(amount.replace(/[$,\s]/g, ''));
  const amountValid =
    Number.isFinite(amountNum) &&
    Number.isInteger(amountNum) &&
    amountNum >= 25000 &&
    amountNum <= 250000;
  const amountError =
    amount.trim() !== '' && !amountValid
      ? 'Enter a whole-dollar amount between $25,000 and $250,000 — the range set in Section 2.2 of the agreement.'
      : null;

  const previewHtml = useMemo(
    () =>
      buildAgreementHtml(profile, {
        signerName: signName,
        signerTitle: signTitle,
        dateStr: todayStr,
        cohort: cohortNum,
        subscriptionAmount:
          Number.isFinite(amountNum) && amountNum > 0 ? amountNum : undefined,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agreement.id, signName, signTitle, cohort, amount],
  );

  const canSign =
    !!signature &&
    !!signName.trim() &&
    !!signTitle.trim() &&
    cohortNum !== undefined &&
    amountValid &&
    !signing;

  const sign = async () => {
    if (!canSign || !signature) return;
    setSignError(null);
    setSigning(true);
    const signedHtml = buildAgreementHtml(profile, {
      signatureImage: signature,
      signerName: signName.trim(),
      signerTitle: signTitle.trim(),
      dateStr: todayStr,
      cohort: cohortNum,
      subscriptionAmount: amountNum,
    });
    const now = new Date().toISOString();
    const { data, error } = await (supabase as any)
      .from('investor_agreements')
      .upsert(
        {
          user_id: userId,
          signer_name: signName.trim(),
          signer_title: signTitle.trim(),
          signature_image: signature,
          signed_contract_html: signedHtml,
          status: 'signed',
          signed_at: now,
          updated_at: now,
        },
        { onConflict: 'user_id' },
      )
      .select('*')
      .single();
    setSigning(false);
    if (error || !data) {
      setSignError('Signing could not be completed right now. Please try again in a moment.');
      return;
    }
    onSigned(data as InvestorAgreementRow);
  };

  return (
    <div className="w-full">
      <p className="text-sm text-muted-foreground">
        Step 2 of 2
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Review and sign the agreement</h1>
      <p className="mt-3 text-muted-foreground">
        This is the complete Ignition Cohort SPV Participation Agreement — Investor Version, with
        your profile details filled in. Choose your cohort and subscription amount, read the
        agreement in full, then sign below. The Ignition company profiles open as soon as your
        signature is recorded.
      </p>

      <div className="mt-8 w-full rounded-lg ring-1 ring-border">
        <div className="grid w-full gap-5 p-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="inv-cohort">Cohort</Label>
            <Select value={cohort} onValueChange={setCohort}>
              <SelectTrigger id="inv-cohort" className="w-full">
                <SelectValue placeholder="Select your cohort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Cohort 1 (Mar 1 – Jun 2027)</SelectItem>
                <SelectItem value="2" disabled>
                  Cohort 2 (Oct – Dec 2027) — not open yet
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Recorded in Sections 2.1 and 9 of the agreement, with the cohort’s dates.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="inv-amount">Subscription amount (USD)</Label>
            <Input
              id="inv-amount"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 75,000"
              className="w-full"
            />
            {amountError ? (
              <p className="text-sm font-medium text-destructive">{amountError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Between $25,000 and $250,000. Per Section 2.2 of the agreement, the minimum for
                investors in Latin America is $50,000.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 max-h-[70vh] w-full overflow-y-auto rounded-lg shadow-lg ring-1 ring-border">
        <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
      </div>

      <div className="mt-8 grid w-full gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <PenLine className="h-4 w-4" /> Draw your signature
          </Label>
          <div className="rounded-lg bg-white p-2 ring-1 ring-border">
            <SignaturePad onChange={setSignature} height={180} />
          </div>
          <p className="text-xs text-muted-foreground">
            Use the Draw tab and tap Done, or use the Type tab. Your signature is placed on the
            Investor “By:” line of the agreement.
          </p>
        </div>
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="sign-name">Name</Label>
            <Input
              id="sign-name"
              value={signName}
              onChange={(e) => setSignName(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sign-title">Title</Label>
            <Input
              id="sign-title"
              value={signTitle}
              onChange={(e) => setSignTitle(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label>Date</Label>
            <p className="rounded-md border border-input bg-muted/40 px-3 py-2 text-sm">{todayStr}</p>
          </div>
          {signError && <p className="text-sm font-medium text-destructive">{signError}</p>}
          <Button size="lg" className="w-full" onClick={sign} disabled={!canSign}>
            {signing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PenLine className="mr-2 h-4 w-4" />}
            Sign agreement
          </Button>
          <p className="text-xs text-muted-foreground">
            Signing records your signature, name, title and today’s date on the agreement and
            opens the Ignition investor portal.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Public profile of a company whose founder has not claimed it yet, drawn from its application. */
function ApplicantProfile({ company }: { company: ShowcaseRow }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const type = useNavigationType();
  // The list and this profile share one address path, so the site's own scroll to the top skips it.
  useEffect(() => { if (type !== 'POP') window.scrollTo(0, 0); }, [type]);
  const facts = [
    ['Founder', company.founder_name],
    ['Industry', company.industry],
    ['Stage', company.stage?.replace(/_/g, ' ')],
    ['Cohort', company.cohort_name],
  ].filter(([, value]) => value);
  const deck = websiteLink(company.pitch_deck_url)?.href;

  return (
    <SitePage>
      <ProfileHead
        name={company.name}
        image={company.logo_url}
        kind={CATEGORIES.find((c) => c.key === company.category)?.title || 'Startup'}
        location={company.location}
        website={websiteLink(company.website)?.href}
        onBack={() => (state?.fromList ? navigate(-1) : navigate('/invest-ignition'))}
        actions={deck && (
          <Button asChild size="sm">
            <a href={deck} target="_blank" rel="noreferrer"><FileText className="mr-1 h-4 w-4" />Pitch deck</a>
          </Button>
        )}
      />
      <div className="container mx-auto space-y-6 px-4 pb-16 pt-6 sm:px-6">
        {company.revenue_note && (
          <div className="tech-card border-0 p-5">
            <h2 className="text-lg font-semibold">{company.category === 'traction' ? 'Traction' : 'Revenue'}, as stated in their deck</h2>
            <p className="mt-2 leading-7 text-foreground/80">{company.revenue_note}</p>
          </div>
        )}
        <div className="tech-card border-0 p-5">
          <h2 className="text-lg font-semibold">About</h2>
          <p className="mt-2 whitespace-pre-line leading-7 text-foreground/80">{company.description || 'No description yet.'}</p>
          {facts.length > 0 && (
            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-sm font-medium first-letter:uppercase">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          This founder has been invited to claim their profile. It will show their full page once they do.
        </p>
      </div>
    </SitePage>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { FileCheck2, FileText, Loader2 } from 'lucide-react';
import SignedAgreementDialog from '@/components/SignedAgreementDialog';

interface OwnAgreement {
  investor_legal_name: string | null;
  signer_name: string | null;
  signer_title: string | null;
  signed_contract_html: string | null;
  status: 'profile' | 'signed';
  signed_at: string | null;
}

/**
 * "Ignition Agreement" section of the investor's own profile/dashboard.
 * Reads the investor's OWN investor_agreements row (owner-only RLS) — the
 * same single record the /invest-ignition gate wrote at signing and the
 * Admin Dashboard lists. No copy is made.
 */
export default function IgnitionAgreementSection() {
  const { user } = useAuth();
  const [agreement, setAgreement] = useState<OwnAgreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewOpen, setViewOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any)
        .from('investor_agreements')
        .select('investor_legal_name, signer_name, signer_title, signed_contract_html, status, signed_at')
        .eq('user_id', user.id)
        .maybeSingle();
      if (cancelled) return;
      setAgreement((data as OwnAgreement) || null);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!agreement || agreement.status !== 'signed') {
    return (
      <div className="tech-card border-0 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
          <div>
            <p className="font-semibold">Ignition investor agreement — not signed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The Ignition company profiles open once you complete your investor profile and
              sign the Accelerator Venture Consulting Agreement — Investor Version.
            </p>
            <Button asChild className="mt-4">
              <Link to="/invest-ignition">Go to the Ignition Invest Portal</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const signedWhen = agreement.signed_at
    ? new Date(agreement.signed_at).toLocaleString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'America/New_York',
      })
    : null;

  return (
    <div className="tech-card border-0 rounded-xl p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <FileCheck2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold">Ignition investor agreement — signed</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {agreement.investor_legal_name}
              {agreement.signer_name ? ` · Signed by ${agreement.signer_name}` : ''}
              {agreement.signer_title ? `, ${agreement.signer_title}` : ''}
              {signedWhen ? ` · ${signedWhen} ET` : ''}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Accelerator Venture Consulting Agreement — Investor Version, with Decahedron
              Ventures, LLC. This is the same signed record held in your Ignition portal.
            </p>
          </div>
        </div>
        <Button className="shrink-0" onClick={() => setViewOpen(true)}>
          <FileText className="mr-2 h-4 w-4" />
          View / download my signed contract
        </Button>
      </div>

      <SignedAgreementDialog
        open={viewOpen}
        onOpenChange={setViewOpen}
        html={agreement.signed_contract_html}
        title="My signed Ignition agreement"
      />
    </div>
  );
}

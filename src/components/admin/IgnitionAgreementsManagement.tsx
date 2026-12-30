import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { FileText, Loader2 } from 'lucide-react';
import SignedAgreementDialog from '@/components/SignedAgreementDialog';

interface SignedAgreementRow {
  id: string;
  user_id: string;
  investor_legal_name: string | null;
  signer_name: string | null;
  signer_title: string | null;
  notices_email: string | null;
  signed_contract_html: string | null;
  signed_at: string | null;
}

/**
 * Admin Dashboard — Ignition Agreements: every investor who signed the
 * Accelerator Venture Consulting Agreement (Investor Version) at the
 * /invest-ignition gate. Reads investor_agreements under the admin SELECT
 * policy — the same single row the investor signed; no copies.
 */
export default function IgnitionAgreementsManagement() {
  const [rows, setRows] = useState<SignedAgreementRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<SignedAgreementRow | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await (supabase as any)
        .from('investor_agreements')
        .select('id, user_id, investor_legal_name, signer_name, signer_title, notices_email, signed_contract_html, signed_at')
        .eq('status', 'signed')
        .order('signed_at', { ascending: false });
      if (cancelled) return;
      if (error) {
        setError('The signed agreements could not be loaded right now.');
        setRows([]);
      } else {
        setRows((data || []) as SignedAgreementRow[]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const formatSignedAt = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'America/New_York',
        })
      : '—';

  return (
    <div className="p-4 lg:p-6">
      <h2 className="text-xl font-bold">Ignition Agreements</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Investors who signed the Accelerator Venture Consulting Agreement — Investor Version at
        the Ignition Invest Portal gate.
      </p>

      {rows === null ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <p className="py-10 text-center text-muted-foreground">{error}</p>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          No investor has signed the Ignition agreement yet.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="px-4 py-3 font-semibold">Investor legal name</th>
                <th className="px-4 py-3 font-semibold">Signer</th>
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Date signed</th>
                <th className="px-4 py-3 font-semibold">Contract</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-medium">{row.investor_legal_name || '—'}</td>
                  <td className="px-4 py-3">{row.signer_name || '—'}</td>
                  <td className="px-4 py-3">{row.signer_title || '—'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatSignedAt(row.signed_at)}</td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="outline" onClick={() => setViewing(row)}>
                      <FileText className="mr-2 h-4 w-4" />
                      Open / download
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SignedAgreementDialog
        open={!!viewing}
        onOpenChange={(open) => { if (!open) setViewing(null); }}
        html={viewing?.signed_contract_html || null}
        title={viewing ? `Signed agreement — ${viewing.investor_legal_name || 'Investor'}` : 'Signed agreement'}
      />
    </div>
  );
}

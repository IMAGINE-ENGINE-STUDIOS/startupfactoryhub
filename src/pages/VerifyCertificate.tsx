import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Award, Download, Loader2, ShieldCheck, XCircle } from 'lucide-react';

// Public certificate page — founder order 2026-12-16.
// Anyone with the certificate ID can verify it here, no login required.
// The same page is the member's certificate: "Download PDF" prints it
// (the browser's Save-as-PDF), with print CSS isolating the certificate.

interface CertificateData {
  member_name: string;
  course_title: string;
  source_name: string;
  issued_at: string;
  total_hours: number;
  xp_earned: number;
  lessons_completed: number;
}

export default function VerifyCertificate() {
  const { certificateId } = useParams<{ certificateId: string }>();
  const [cert, setCert] = useState<CertificateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!certificateId) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const { data, error } = await supabase.rpc('verify_certificate', {
        p_certificate_id: certificateId,
      });
      if (cancelled) return;
      if (error || !data || data.length === 0) {
        setNotFound(true);
      } else {
        setCert(data[0] as CertificateData);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [certificateId]);

  const issuedDate = cert
    ? new Date(cert.issued_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10 print:bg-white print:py-0">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #sfh-certificate, #sfh-certificate * { visibility: visible; }
          #sfh-certificate { position: absolute; inset: 0; margin: 0; box-shadow: none !important; }
        }
      `}</style>

      {loading && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" /> Verifying certificate…
        </div>
      )}

      {!loading && notFound && (
        <div className="max-w-md text-center space-y-3">
          <XCircle className="w-10 h-10 text-destructive mx-auto" />
          <h1 className="text-xl font-bold">Certificate not found</h1>
          <p className="text-sm text-muted-foreground">
            No Startup Factory Hub certificate matches the ID{' '}
            <span className="font-mono">{certificateId}</span>. Check the ID and try again.
          </p>
        </div>
      )}

      {!loading && cert && (
        <div className="w-full max-w-3xl space-y-4">
          <div
            id="sfh-certificate"
            className="relative overflow-hidden rounded-2xl border-2 border-primary/40 bg-card shadow-2xl print:border-primary"
          >
            <div className="absolute -top-24 -right-16 w-80 h-80 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-28 -left-16 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative px-6 py-10 sm:px-12 text-center space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-[0.3em] uppercase text-primary">
                  Startup Factory Hub
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  Certificate of Completion
                </h1>
              </div>

              <Award className="w-12 h-12 text-amber-500 mx-auto" />

              <p className="text-sm text-muted-foreground">This certifies that</p>
              <p className="text-2xl sm:text-3xl font-bold">{cert.member_name}</p>

              <p className="text-sm text-muted-foreground max-w-xl mx-auto">
                has completed all {cert.lessons_completed} lessons of
              </p>
              <p className="text-xl sm:text-2xl font-semibold">{cert.course_title}</p>
              <p className="text-sm text-muted-foreground">Course content by {cert.source_name}</p>

              <div className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm pt-2">
                <span>
                  <span className="text-muted-foreground">Completed:</span>{' '}
                  <span className="font-medium">{issuedDate}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">Course hours:</span>{' '}
                  <span className="font-medium">{Number(cert.total_hours).toFixed(1)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">XP earned:</span>{' '}
                  <span className="font-medium">{cert.xp_earned} XP</span>
                </span>
              </div>

              <div className="pt-4 border-t border-border/60 space-y-2">
                <p className="text-xs text-muted-foreground max-w-xl mx-auto">
                  Issued by Startup Factory Hub for completing this course on the Startup Factory
                  Hub platform. This certificate is issued by Startup Factory Hub only —{' '}
                  {cert.source_name} did not issue it.
                </p>
                <p className="text-xs">
                  <ShieldCheck className="w-3.5 h-3.5 inline-block mr-1 text-emerald-500" />
                  Certificate ID: <span className="font-mono font-medium">{certificateId}</span> ·
                  Verify at startupfactoryhub.com/verify-certificate/{certificateId}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-center print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

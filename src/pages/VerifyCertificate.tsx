import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import CertificateDesign from '@/components/CertificateDesign';
import { Download, Loader2, ShieldCheck, XCircle } from 'lucide-react';

// Public certificate page — founder order 2026-12-16.
// Renders the member's issued certificate in the platform's own certificate
// design (the /certifications design), filled with the real completion data.
// Anyone with the certificate ID can verify it here, no login required.
// "Download PDF" prints the certificate sheet (browser Save-as-PDF),
// A4 landscape, exactly as designed.

interface CertificateData {
  member_name: string;
  course_title: string;
  source_name: string;
  issued_at: string;
  total_hours: number;
  xp_earned: number;
  lessons_completed: number;
}

const SHEET_W = 1123; // 297mm at 96dpi
const SHEET_H = 794; // 210mm at 96dpi

function formatHours(h: number): string {
  const n = Number(h);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export default function VerifyCertificate() {
  const { certificateId } = useParams<{ certificateId: string }>();
  const [cert, setCert] = useState<CertificateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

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

  useEffect(() => {
    const update = () => {
      const w = wrapRef.current?.clientWidth ?? SHEET_W;
      setScale(Math.min(1, w / SHEET_W));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [cert]);

  const issuedDateEn = cert
    ? new Date(cert.issued_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';
  const issuedDateEs = cert
    ? new Date(cert.issued_at).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center px-4 py-8 print:bg-black print:p-0">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 0; }
          html, body { background: #000 !important; }
          body * { visibility: hidden; }
          #sfh-cert-print-area, #sfh-cert-print-area * { visibility: visible; }
          #sfh-cert-print-area {
            position: absolute; inset: 0; margin: 0;
            width: 297mm !important; height: 210mm !important;
          }
          #sfh-cert-scale { transform: none !important; width: 297mm !important; height: 210mm !important; }
          .cert-sheet { box-shadow: none !important; width: 297mm !important; height: 210mm !important; }
        }
      `}</style>

      {loading && (
        <div className="flex items-center gap-2 text-slate-300 py-24">
          <Loader2 className="w-5 h-5 animate-spin" /> Verifying certificate…
        </div>
      )}

      {!loading && notFound && (
        <div className="max-w-md text-center space-y-3 py-24 text-white">
          <XCircle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold">Certificate not found</h1>
          <p className="text-sm text-slate-400">
            No Startup Factory Hub certificate matches the ID{' '}
            <span className="font-mono">{certificateId}</span>. Check the ID and try again.
          </p>
        </div>
      )}

      {!loading && cert && (
        <div className="w-full max-w-[1200px] space-y-5">
          <div className="flex items-center justify-center gap-2 text-emerald-400 print:hidden">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-sm font-medium tracking-wide">
              Verified — issued by Startup Factory Hub
            </span>
          </div>

          <div ref={wrapRef} className="w-full">
            <div
              id="sfh-cert-print-area"
              className="mx-auto"
              style={{ width: SHEET_W * scale, height: SHEET_H * scale }}
            >
              <div
                id="sfh-cert-scale"
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                  width: SHEET_W,
                  height: SHEET_H,
                }}
              >
                <CertificateDesign
                  name={cert.member_name}
                  program={cert.course_title}
                  hours={formatHours(cert.total_hours)}
                  code={certificateId ?? ''}
                  date={issuedDateEs}
                  sourceName={cert.source_name}
                />
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-2xl text-center space-y-3 print:hidden">
            <p className="text-xs text-slate-400 leading-relaxed">
              This certificate was issued by Startup Factory Hub to {cert.member_name} for completing
              all {cert.lessons_completed} lessons of “{cert.course_title}” on the Startup Factory
              Hub platform on {issuedDateEn} ({formatHours(cert.total_hours)} course hours,{' '}
              {cert.xp_earned} XP). The course content is by {cert.source_name}; the certificate
              itself is issued by Startup Factory Hub only.
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition-colors"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
